import { Dexie } from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AGAIN_MS, openLearnerStore, REVIEW_INTERVAL_MS } from "./db";

/** One private IndexedDB per test; reopening a store on the same factory is a page reload. */
function browser() {
  const indexedDB = new IDBFactory();
  const open = (onError?: (error: unknown) => void) =>
    openLearnerStore({ name: "test", indexedDB, IDBKeyRange, onError });
  return { indexedDB, open };
}

describe("Dexie learner store: persistence across reloads (FR-UI-002)", () => {
  it("keeps drafts, the ledger and unlocked cards after a reload", async () => {
    const { open } = browser();
    const first = open();
    await first.saveDraft("c-cpp/iot/stage-00", "void setup() {}", "");
    await first.updateLesson("c-cpp/iot/stage-00", { targetTier: 2, predictDone: true });
    await first.updateLesson("c-cpp/iot/stage-00", { checksPassedAt: 1000 });
    expect(await first.unlockCards(["CARD-A", "CARD-B"], 1000)).toEqual(["CARD-A", "CARD-B"]);
    first.close();

    const reloaded = open();
    expect(reloaded.status()).toBe("indexeddb");
    expect((await reloaded.loadDraft("c-cpp/iot/stage-00"))?.code).toBe("void setup() {}");
    expect(await reloaded.lessons()).toEqual([
      { key: "c-cpp/iot/stage-00", targetTier: 2, predictDone: true, checksPassedAt: 1000 },
    ]);
    expect((await reloaded.cards()).map((c) => c.id).sort()).toEqual(["CARD-A", "CARD-B"]);
    // Unlocking again never resets a card's review progress.
    expect(await reloaded.unlockCards(["CARD-A", "CARD-C"], 2000)).toEqual(["CARD-C"]);
    reloaded.close();
  });

  it("moves cards through Leitner boxes and back to box 1 on a miss", async () => {
    const store = browser().open();
    await store.unlockCards(["CARD-A"], 0);
    expect(await store.reviewCard("CARD-A", true, 0)).toMatchObject({ box: 2, dueAt: REVIEW_INTERVAL_MS[2] });
    expect(await store.reviewCard("CARD-A", true, 10)).toMatchObject({ box: 3, dueAt: 10 + (REVIEW_INTERVAL_MS[3] ?? 0) });
    expect(await store.reviewCard("CARD-A", false, 20)).toMatchObject({ box: 1, dueAt: 20 + AGAIN_MS });
    for (let i = 0; i < 9; i++) await store.reviewCard("CARD-A", true, 30);
    expect((await store.cards())[0]?.box).toBe(5);
    expect(await store.reviewCard("CARD-NOT-UNLOCKED", true)).toBeUndefined();
    store.close();
  });
});

describe("Dexie learner store: overlapping writes", () => {
  it("keeps every field when two lesson patches land at once after a reload", async () => {
    const { open } = browser();
    const key = "c-cpp/university-c/stage-00";
    const earlier = open();
    await earlier.updateLesson(key, { checksPassedAt: 1000 });
    earlier.close();
    // A fresh page: the mirror is empty, so only the transaction can merge onto the stored row.
    const store = open();
    await Promise.all([store.updateLesson(key, { targetTier: 2 }), store.updateLesson(key, { predictDone: true })]);
    store.close();
    expect(await open().lessons()).toEqual([{ key, checksPassedAt: 1000, targetTier: 2, predictDone: true }]);
  });

  it("counts two overlapping reviews and never resets a reviewed card on a repeat unlock", async () => {
    const { open } = browser();
    const store = open();
    await store.unlockCards(["CARD-A"], 0);
    await Promise.all([store.reviewCard("CARD-A", true, 0), store.reviewCard("CARD-A", true, 0)]);
    const [, again] = await Promise.all([store.reviewCard("CARD-A", true, 0), store.unlockCards(["CARD-A"], 0)]);
    expect(again).toEqual([]);
    store.close();
    expect((await open().cards())[0]).toMatchObject({ id: "CARD-A", box: 4 });
  });
});

describe("Dexie learner store: corrupt rows and storage failures", () => {
  it("ignores rows that fail their schema instead of crashing the Studio", async () => {
    const { indexedDB, open } = browser();
    const raw = new Dexie("test", { indexedDB, IDBKeyRange });
    raw.version(1).stores({ drafts: "&key", lessons: "&key", cards: "&id, dueAt" });
    await raw.table("drafts").put({ key: "k", code: 42, stdin: null });
    await raw.table("lessons").bulkPut([{ key: "ok", targetTier: 3 }, { key: "bad", targetTier: 9 }]);
    await raw.table("cards").bulkPut([
      { id: "CARD-OK", unlockedAt: 0, box: 1, dueAt: 0 },
      { id: "CARD-BAD", unlockedAt: "yesterday", box: 99 },
    ]);
    raw.close();

    const store = open();
    expect(await store.loadDraft("k")).toBeUndefined();
    expect((await store.lessons()).map((l) => l.key)).toEqual(["ok"]);
    expect((await store.cards()).map((c) => c.id)).toEqual(["CARD-OK"]);
    // A corrupt ledger row is replaced by the next valid write.
    await store.updateLesson("bad", { targetTier: 1 });
    expect((await store.lessons()).find((l) => l.key === "bad")?.targetTier).toBe(1);
    store.close();
  });

  it("falls back to memory when IndexedDB is unavailable, keeping this session's work", async () => {
    const onError = vi.fn();
    const broken = {
      open: () => {
        throw new DOMException("IndexedDB is disabled", "InvalidStateError");
      },
    } as unknown as IDBFactory;
    const store = openLearnerStore({ name: "broken", indexedDB: broken, IDBKeyRange, onError });
    await store.saveDraft("k", "int main(void) { return 0; }", "5\n");
    await store.updateLesson("k", { parsonsDone: true });
    expect(await store.unlockCards(["CARD-A"], 0)).toEqual(["CARD-A"]);
    expect(store.status()).toBe("memory");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(await store.loadDraft("k")).toMatchObject({ code: "int main(void) { return 0; }", stdin: "5\n" });
    expect(await store.lessons()).toEqual([{ key: "k", parsonsDone: true }]);
    expect(await store.reviewCard("CARD-A", true, 0)).toMatchObject({ box: 2 });
  });

  it("switches to memory mid-session when a write fails, without losing the draft", async () => {
    const onError = vi.fn();
    const store = browser().open(onError);
    await store.saveDraft("k", "v1", "");
    store.close();
    await store.saveDraft("k", "v2", "");
    expect(onError).toHaveBeenCalled();
    expect(store.status()).toBe("memory");
    expect((await store.loadDraft("k"))?.code).toBe("v2");
  });
});

describe("Dexie learner store: default browser wiring", () => {
  it("uses the indexedDB Dexie found at load when no factory is passed, and reports one failure for parallel reads", async () => {
    // In a browser Dexie reads window.indexedDB at import; an explicit undefined option used to override it.
    const saved = { ...Dexie.dependencies };
    Object.assign(Dexie.dependencies, { indexedDB: new IDBFactory(), IDBKeyRange });
    const onError = vi.fn();
    try {
      const store = openLearnerStore({ name: "global", onError });
      await store.saveDraft("k", "v1", "");
      expect(store.status()).toBe("indexeddb");
      store.close();
      const reopened = openLearnerStore({ name: "global", onError });
      expect((await reopened.loadDraft("k"))?.code).toBe("v1");
      reopened.close();
      await Promise.all([reopened.lessons(), reopened.cards(), reopened.loadDraft("k")]);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(reopened.status()).toBe("memory");
    } finally {
      Object.assign(Dexie.dependencies, saved);
    }
  });
});

/** The tab's sessionStorage, which survives a reload of the same tab. */
function tabStorage() {
  const map = new Map<string, string>();
  const storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  vi.stubGlobal("sessionStorage", storage);
  return map;
}

describe("Dexie learner store: a reload that cuts off the IndexedDB write (W4-01)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("recovers the staged draft over the older stored one, then finishes the write", async () => {
    const staged = tabStorage();
    const { open } = browser();
    const page = open();
    await page.saveDraft("k", "v1", "");
    expect(staged.size).toBe(0); // committed, so nothing stays staged
    // The reload aborts the next write: IndexedDB never commits v2, only the synchronous stage did.
    page.close();
    await page.saveDraft("k", "v2", "5\n");
    expect(staged.size).toBe(1);

    const reloaded = open();
    expect(await reloaded.loadDraft("k")).toMatchObject({ code: "v2", stdin: "5\n" });
    expect(staged.size).toBe(0);
    reloaded.close();
    expect((await open().loadDraft("k"))?.code).toBe("v2");
  });

  it("ignores a staged draft older than the stored one (another tab saved later)", async () => {
    const staged = tabStorage();
    const { open } = browser();
    const store = open();
    await store.saveDraft("k", "newer from another tab", "");
    staged.set("jaokob-code-lab:staged:draft:k", JSON.stringify({ key: "k", code: "old", stdin: "", updatedAt: 0 }));
    expect((await store.loadDraft("k"))?.code).toBe("newer from another tab");
    expect(staged.size).toBe(0);
  });

  it("recovers a defense draft the reload cut off", async () => {
    const staged = tabStorage();
    const { open } = browser();
    const page = open();
    await page.updateLesson("k", { targetTier: 3, defenseDraft: "d1" });
    page.close();
    await page.updateLesson("k", { defenseDraft: "d2: printf ใช้ %d" });

    const reloaded = open();
    expect(await reloaded.lessons()).toEqual([{ key: "k", targetTier: 3, defenseDraft: "d2: printf ใช้ %d" }]);
    expect(staged.size).toBe(0);
    reloaded.close();
    expect((await open().lessons())[0]?.defenseDraft).toBe("d2: printf ใช้ %d");
  });
});
