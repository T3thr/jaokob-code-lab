import { Dexie } from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AGAIN_MS, MAX_LOGBOOK, openLearnerStore, REVIEW_INTERVAL_MS } from "./db";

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

const KEY = "c-cpp/university-c/stage-00";
const passed = { kind: "checks-passed", lessonKey: KEY, titleTh: "ผ่านชุดตรวจ", evidenceTier: "E3" } as const;

/** An IndexedDB that refuses to open, as in some private modes. */
const refusing = {
  open: () => {
    throw new DOMException("IndexedDB is disabled", "InvalidStateError");
  },
} as unknown as IDBFactory;

describe("Dexie learner store: version 2 (FR-P25-GAM-001)", () => {
  it("upgrades a v1 database in place: drafts, lessons and cards stay as they were", async () => {
    const { indexedDB, open } = browser();
    const v1 = new Dexie("test", { indexedDB, IDBKeyRange });
    v1.version(1).stores({ drafts: "&key", lessons: "&key", cards: "&id, dueAt" });
    const draft = { key: KEY, code: "int main(void) { return 0; }", stdin: "5\n", updatedAt: 1 };
    const lesson = { key: KEY, targetTier: 2, checksPassedAt: 1000, defenseSealedAt: 2000, predictDone: true, parsonsDone: true, defenseDraft: "d" };
    const card = { id: "CARD-A", unlockedAt: 0, box: 3, dueAt: 5 };
    await v1.table("drafts").put(draft);
    await v1.table("lessons").put(lesson);
    await v1.table("cards").put(card);
    v1.close();

    const store = open();
    expect(await store.loadDraft(KEY)).toEqual(draft);
    expect(await store.lessons()).toEqual([lesson]);
    expect(await store.cards()).toEqual([card]);
    expect(await store.logbook()).toEqual([]);
    expect(await store.recordLog(passed, 3000)).toBe(true);
    await store.updateLesson(KEY, { milestones: ["memory-inspected"], lastVisitedAt: 3000 });
    expect(store.status()).toBe("indexeddb");
    store.close();

    const reloaded = open();
    expect(await reloaded.lessons()).toEqual([{ ...lesson, milestones: ["memory-inspected"], lastVisitedAt: 3000 }]);
    expect(await reloaded.logbook()).toEqual([{ ...passed, id: `checks-passed:${KEY}`, at: 3000 }]);
  });

  it("adds milestones up, also when two land at once after a reload", async () => {
    const { open } = browser();
    const earlier = open();
    await earlier.updateLesson(KEY, { milestones: ["warmup-done"] });
    earlier.close();
    const store = open();
    await Promise.all([
      store.updateLesson(KEY, { milestones: ["memory-inspected"] }),
      store.updateLesson(KEY, { milestones: ["checks-passed", "warmup-done"], checksPassedAt: 1 }),
    ]);
    await store.updateLesson(KEY, { lastVisitedAt: 9 });
    expect(await store.lessons()).toEqual([
      { key: KEY, milestones: ["warmup-done", "memory-inspected", "checks-passed"], checksPassedAt: 1, lastVisitedAt: 9 },
    ]);
  });

  it("logs an achievement once: overlapping calls, a later repeat and a reload add nothing", async () => {
    const { open } = browser();
    const store = open();
    expect(await Promise.all([1, 2, 3].map((at) => store.recordLog(passed, at)))).toEqual([true, false, false]);
    expect(await store.recordLog({ ...passed, kind: "defense-sealed" }, 4)).toBe(true);
    expect(await store.recordLog({ ...passed, lessonKey: "c-cpp/iot/stage-00" }, 5)).toBe(true);
    store.close();
    const reloaded = open();
    expect(await reloaded.recordLog(passed, 1e9)).toBe(false);
    expect((await reloaded.logbook()).map(({ at }) => at)).toEqual([5, 4, 1]);
    expect((await reloaded.logbook(2)).map(({ at }) => at)).toEqual([5, 4]);
  });

  it(`keeps the newest ${MAX_LOGBOOK} entries`, async () => {
    const { open } = browser();
    const store = open();
    for (let at = 0; at < MAX_LOGBOOK + 5; at++) await store.recordLog({ ...passed, lessonKey: `lesson-${at}` }, at);
    store.close();
    const log = await open().logbook(MAX_LOGBOOK * 2);
    expect(log).toHaveLength(MAX_LOGBOOK);
    expect([log[0]?.at, log.at(-1)?.at]).toEqual([MAX_LOGBOOK + 4, 5]);
  });

  it("ignores corrupt logbook rows, writes over them, and drops them first at the cap", async () => {
    const { indexedDB, open } = browser();
    const seeded = open();
    await seeded.recordLog({ ...passed, lessonKey: "good" }, 1);
    seeded.close();
    const raw = new Dexie("test", { indexedDB, IDBKeyRange });
    raw.version(2).stores({ drafts: "&key", lessons: "&key", cards: "&id, dueAt", logbook: "&id, at" });
    await raw.table("logbook").bulkPut([
      { id: `checks-passed:${KEY}`, kind: "checks-passed", at: "yesterday", titleTh: "x" },
      { id: "no-title", kind: "checks-passed", at: 7 },
      { id: "tier", kind: "checks-passed", at: 8, titleTh: "x", evidenceTier: "E9" },
      { id: "date", kind: "checks-passed", at: 1e20, titleTh: "x" },
    ]);
    raw.close();

    const store = open();
    expect((await store.logbook()).map(({ lessonKey }) => lessonKey)).toEqual(["good"]);
    expect(await store.recordLog(passed, 2)).toBe(true);
    expect((await store.logbook()).map(({ at }) => at)).toEqual([2, 1]);
    for (let at = 10; at < 10 + MAX_LOGBOOK - 2; at++) await store.recordLog({ ...passed, lessonKey: `l-${at}` }, at);
    // 200 readable entries fit once the three unreadable rows left are gone.
    const log = await store.logbook();
    expect(log).toHaveLength(MAX_LOGBOOK);
    expect(log.at(-1)?.lessonKey).toBe("good");
    expect(store.status()).toBe("indexeddb");
  });

  it("keeps milestones and a bounded, deduplicated logbook in memory when IndexedDB fails", async () => {
    const onError = vi.fn();
    const store = openLearnerStore({ name: "broken", indexedDB: refusing, IDBKeyRange, onError });
    expect(await store.recordLog(passed, 1)).toBe(true);
    expect(await Promise.all([store.recordLog(passed, 2), store.recordLog({ ...passed, lessonKey: "b" }, 3)])).toEqual([false, true]);
    await store.updateLesson(KEY, { milestones: ["warmup-done"] });
    await store.updateLesson(KEY, { milestones: ["memory-inspected"] });
    expect(store.status()).toBe("memory");
    expect(onError).toHaveBeenCalledTimes(1);
    expect((await store.logbook()).map(({ at }) => at)).toEqual([3, 1]);
    expect(await store.lessons()).toEqual([{ key: KEY, milestones: ["warmup-done", "memory-inspected"] }]);
    for (let at = 10; at < 10 + MAX_LOGBOOK; at++) await store.recordLog({ ...passed, lessonKey: `l-${at}` }, at);
    const log = await store.logbook();
    expect(log).toHaveLength(MAX_LOGBOOK);
    expect(log.at(-1)?.at).toBe(10);
  });

  it("tells listeners when cards are unlocked or reviewed, and only then", async () => {
    const store = browser().open();
    const listener = vi.fn();
    const off = store.onCardsChange(listener);
    await store.unlockCards(["CARD-A"], 0);
    expect(listener).toHaveBeenCalledTimes(1);
    await store.unlockCards(["CARD-A"], 0);
    await store.reviewCard("CARD-NOT-UNLOCKED", true, 0);
    expect(listener).toHaveBeenCalledTimes(1);
    await store.reviewCard("CARD-A", true, 0);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    await store.reviewCard("CARD-A", true, 0);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

const V1 = { drafts: "&key", lessons: "&key", cards: "&id, dueAt" };
const V2 = { ...V1, logbook: "&id, at" };
const V3 = { ...V2, tabDrafts: "&key", sandbox: "&id", codex: "&id, category, unlockedAt" };
const printf = { id: "fn-printf", category: "stdlib", firstLessonKey: KEY, firstSnippet: 'printf("hi");' };
const forLoop = { id: "kw-for", category: "keyword", firstLessonKey: KEY, firstSnippet: "for (;;) {}" };
const scratch = { mode: "arduino-esp32", compatMode: "nu-303203", code: "void loop() {}", stdin: "" } as const;

describe("Dexie learner store: version 3 (FR-P26-SCH-001)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [1, V1],
    [2, V2],
  ])("upgrades a v%i database in place, then uses the new stores", async (version, stores) => {
    const { indexedDB, open } = browser();
    const old = new Dexie("test", { indexedDB, IDBKeyRange });
    old.version(version).stores(stores);
    const draft = { key: KEY, code: "int main(void) { return 0; }", stdin: "5\n", updatedAt: 1 };
    const lesson = { key: KEY, targetTier: 2, checksPassedAt: 1000, milestones: ["warmup-done"] };
    const card = { id: "CARD-A", unlockedAt: 0, box: 3, dueAt: 5 };
    const log = { ...passed, id: `checks-passed:${KEY}`, at: 7 };
    await old.table("drafts").put(draft);
    await old.table("lessons").put(lesson);
    await old.table("cards").put(card);
    if (version === 2) await old.table("logbook").put(log);
    old.close();

    const store = open();
    expect(await store.codex()).toEqual([]);
    await store.saveTabDraft(`${KEY}#hello`, "tab", "1\n");
    await store.saveSandbox("main", scratch);
    expect(await store.recordCodexUnlocks([printf], 9)).toEqual(["fn-printf"]);
    expect(store.status()).toBe("indexeddb");
    store.close();

    const reloaded = open();
    expect(await reloaded.loadDraft(KEY)).toEqual(draft);
    expect(await reloaded.lessons()).toEqual([lesson]);
    expect(await reloaded.cards()).toEqual([card]);
    expect(await reloaded.logbook()).toEqual(version === 2 ? [log] : []);
    expect(await reloaded.loadTabDraft(`${KEY}#hello`)).toMatchObject({ code: "tab", stdin: "1\n" });
    expect(await reloaded.loadSandbox("main")).toMatchObject({ id: "main", ...scratch });
    expect(await reloaded.codex()).toEqual([{ ...printf, unlockedAt: 9, useCount: 1 }]);
    expect(reloaded.status()).toBe("indexeddb");
  });

  it("keeps lesson, tab and sandbox code apart under the same key", async () => {
    const store = browser().open();
    await store.saveDraft("k", "lesson", "");
    await store.saveTabDraft("k", "tab", "");
    await store.saveSandbox("k", { mode: "standard-c", code: "sandbox", stdin: "" });
    expect((await store.loadDraft("k"))?.code).toBe("lesson");
    expect((await store.loadTabDraft("k"))?.code).toBe("tab");
    expect((await store.loadSandbox("k"))?.code).toBe("sandbox");
    expect(await store.loadTabDraft("other")).toBeUndefined();
  });

  it("ignores corrupt rows, and the next write replaces them", async () => {
    const { indexedDB, open } = browser();
    const raw = new Dexie("test", { indexedDB, IDBKeyRange });
    raw.version(3).stores(V3);
    await raw.table("tabDrafts").put({ key: "t", code: 42 });
    await raw.table("sandbox").put({ id: "main", mode: "hybrid", code: "", stdin: "", updatedAt: 1 });
    await raw.table("codex").bulkPut([
      { ...printf, unlockedAt: 1e20, useCount: 1 },
      { ...forLoop, unlockedAt: 5, useCount: 0 },
      { id: "kw-if", category: "keyword", firstLessonKey: KEY, firstSnippet: "if", unlockedAt: 5, useCount: 4 },
    ]);
    raw.close();

    const store = open();
    expect(await store.loadTabDraft("t")).toBeUndefined();
    expect(await store.loadSandbox("main")).toBeUndefined();
    expect((await store.codex()).map(({ id }) => id)).toEqual(["kw-if"]);
    expect(await store.recordCodexUnlocks([printf], 10)).toEqual(["fn-printf"]);
    await store.saveSandbox("main", scratch);
    expect((await store.codex()).find(({ id }) => id === "fn-printf")).toEqual({ ...printf, unlockedAt: 10, useCount: 1 });
    expect((await store.loadSandbox("main"))?.mode).toBe("arduino-esp32");
    expect(store.status()).toBe("indexeddb");
  });

  it("recovers tab and sandbox code a reload cut off, then finishes the writes", async () => {
    const staged = tabStorage();
    const { open } = browser();
    const page = open();
    await page.saveTabDraft("k", "t1", "");
    await page.saveSandbox("main", { ...scratch, code: "s1" });
    expect(staged.size).toBe(0);
    page.close();
    await page.saveTabDraft("k", "t2", "7\n");
    await page.saveSandbox("main", { ...scratch, code: "s2" });
    expect(staged.size).toBe(2);

    const reloaded = open();
    expect(await reloaded.loadTabDraft("k")).toMatchObject({ code: "t2", stdin: "7\n" });
    expect(await reloaded.loadSandbox("main")).toMatchObject({ ...scratch, code: "s2" });
    expect(staged.size).toBe(0);
    reloaded.close();
    const later = open();
    expect((await later.loadTabDraft("k"))?.code).toBe("t2");
    expect((await later.loadSandbox("main"))?.code).toBe("s2");
  });

  it("drops a staged sandbox that is stale or unreadable", async () => {
    const staged = tabStorage();
    const store = browser().open();
    await store.saveSandbox("main", scratch);
    for (const row of [{ id: "main", ...scratch, code: "old", updatedAt: 0 }, { id: "main", code: 1 }]) {
      staged.set("jaokob-code-lab:staged:sandbox:main", JSON.stringify(row));
      expect((await store.loadSandbox("main"))?.code).toBe(scratch.code);
      expect(staged.size).toBe(0);
    }
  });

  it("counts every overlapping run once, and the first one keeps the unlock", async () => {
    const { open } = browser();
    const store = open();
    const later = { ...printf, firstLessonKey: "c-cpp/iot/stage-00", firstSnippet: 'printf("later");' };
    const fresh = await Promise.all([
      store.recordCodexUnlocks([printf, printf], 1),
      store.recordCodexUnlocks([later, forLoop], 2),
      store.recordCodexUnlocks([later], 3),
    ]);
    expect(fresh).toEqual([["fn-printf"], ["kw-for"], []]);
    store.close();
    const reloaded = open();
    expect(await reloaded.recordCodexUnlocks([later], 4)).toEqual([]);
    expect(await reloaded.codex()).toEqual([
      { ...printf, unlockedAt: 1, useCount: 4 },
      { ...forLoop, unlockedAt: 2, useCount: 1 },
    ]);
  });

  it("tells codex listeners about written rows only", async () => {
    const store = browser().open();
    const listener = vi.fn();
    const off = store.onCodexChange(listener);
    expect(await store.recordCodexUnlocks([])).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
    await store.recordCodexUnlocks([printf], 1);
    await store.recordCodexUnlocks([printf], 2);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    await store.recordCodexUnlocks([forLoop], 3);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("does all of it in memory when IndexedDB never opens", async () => {
    const onError = vi.fn();
    const store = openLearnerStore({ name: "broken", indexedDB: refusing, IDBKeyRange, onError });
    const listener = vi.fn();
    store.onCodexChange(listener);
    await store.saveTabDraft("k", "tab", "");
    await store.saveSandbox("main", scratch);
    expect(
      await Promise.all([store.recordCodexUnlocks([printf], 1), store.recordCodexUnlocks([printf, forLoop], 2)]),
    ).toEqual([["fn-printf"], ["kw-for"]]);
    expect(store.status()).toBe("memory");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(2);
    expect((await store.loadTabDraft("k"))?.code).toBe("tab");
    expect((await store.loadSandbox("main"))?.code).toBe(scratch.code);
    expect((await store.codex()).map(({ id, unlockedAt, useCount }) => [id, unlockedAt, useCount])).toEqual([
      ["fn-printf", 1, 2],
      ["kw-for", 2, 1],
    ]);
  });

  it("still knows what it read from IndexedDB when a later call fails", async () => {
    const { open } = browser();
    const earlier = open();
    await earlier.saveTabDraft("k", "tab", "");
    await earlier.saveSandbox("main", scratch);
    await earlier.recordCodexUnlocks([printf], 1);
    earlier.close();

    const store = open(vi.fn());
    await store.loadTabDraft("k");
    await store.loadSandbox("main");
    await store.codex();
    store.close();
    expect(await store.recordCodexUnlocks([printf], 2)).toEqual([]);
    expect(store.status()).toBe("memory");
    expect(await store.codex()).toEqual([{ ...printf, unlockedAt: 1, useCount: 2 }]);
    expect((await store.loadTabDraft("k"))?.code).toBe("tab");
    expect((await store.loadSandbox("main"))?.code).toBe(scratch.code);
  });
});
