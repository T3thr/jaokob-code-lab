// Local-first learner store (FR-UI-002): code drafts, the Mastery Ledger, unlocked cards, their
// spaced-repetition queue and the Lab Logbook in IndexedDB through Dexie 4.4.7. No account, no server copy.
import { Dexie, type Table } from "dexie";
import { z } from "zod";

export const DB_NAME = "jaokob-code-lab";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Leitner boxes 1–5: the wait before a card is due again once it lands in that box. */
export const REVIEW_INTERVAL_MS = [0, DAY_MS, 3 * DAY_MS, 7 * DAY_MS, 16 * DAY_MS, 35 * DAY_MS];
/** "Review again" brings a card back the same session. */
export const AGAIN_MS = 10 * 60 * 1000;
/** The Lab Logbook keeps its newest entries only. */
export const MAX_LOGBOOK = 200;

const DraftSchema = z.object({
  key: z.string(),
  code: z.string(),
  stdin: z.string(),
  updatedAt: z.number(),
});
const LessonSchema = z.object({
  key: z.string(),
  targetTier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  checksPassedAt: z.number().optional(),
  defenseSealedAt: z.number().optional(),
  predictDone: z.boolean().optional(),
  parsonsDone: z.boolean().optional(),
  defenseDraft: z.string().optional(),
  /** What the learner has done in the lesson, e.g. "memory-inspected"; only ever grows. */
  milestones: z.array(z.string()).optional(),
  lastVisitedAt: z.number().optional(),
});
const CardSchema = z.object({
  id: z.string(),
  unlockedAt: z.number(),
  box: z.number().int().min(1).max(5),
  dueAt: z.number(),
});
const LogbookEntrySchema = z.object({
  id: z.string(),
  kind: z.string(),
  /** Bounded to what Date can hold, so a corrupt row can never throw while its time is formatted. */
  at: z.number().min(0).max(8.64e15),
  lessonKey: z.string().optional(),
  titleTh: z.string(),
  detailTh: z.string().optional(),
  evidenceTier: z.enum(["E1", "E2", "E3"]).optional(),
});
export type Draft = z.infer<typeof DraftSchema>;
export type LessonProgress = z.infer<typeof LessonSchema>;
export type CardProgress = z.infer<typeof CardSchema>;
export type LogbookEntry = z.infer<typeof LogbookEntrySchema>;

type Db = Dexie & {
  drafts: Table<Draft, string>;
  lessons: Table<LessonProgress, string>;
  cards: Table<CardProgress, string>;
  logbook: Table<LogbookEntry, string>;
};

/** Rows that fail their schema (an older build, a hand edit, a broken write) read as absent. */
const valid = <T>(schema: z.ZodType<T>, rows: unknown[]) =>
  rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });

const newestFirst = (entries: LogbookEntry[]) => entries.sort((a, b) => b.at - a.at);

/** The patch over the stored row; milestones add up instead of replacing each other. */
function merge(row: LessonProgress | undefined, patch: Omit<LessonProgress, "key">, key: string): LessonProgress {
  const milestones = [...new Set([...(row?.milestones ?? []), ...(patch.milestones ?? [])])];
  return { ...row, ...patch, ...(milestones.length > 0 && { milestones }), key };
}

/**
 * A tab's last requested writes, kept synchronously in sessionStorage until IndexedDB commits them:
 * pagehide starts the IndexedDB write, but a reload can abort it before it commits.
 */
const STAGE = "jaokob-code-lab:staged:";
function stage(name: string, value: unknown): string | null {
  try {
    const json = JSON.stringify(value);
    sessionStorage.setItem(STAGE + name, json);
    return json;
  } catch {
    return null; // no sessionStorage (private mode, SSR): IndexedDB alone, as before
  }
}
function staged(name: string): unknown {
  try {
    const json = sessionStorage.getItem(STAGE + name);
    return json === null ? undefined : JSON.parse(json);
  } catch {
    return undefined;
  }
}
/** Names staged under a prefix, e.g. every lesson key with a pending defense draft. */
function stagedNames(prefix: string): string[] {
  try {
    const names: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const name = sessionStorage.key(i);
      if (name?.startsWith(STAGE + prefix)) names.push(name.slice(STAGE.length + prefix.length));
    }
    return names;
  } catch {
    return [];
  }
}
/** Drops the staged copy once IndexedDB holds it, unless a newer write has replaced it since. */
function unstage(name: string, json: string | null) {
  try {
    if (json === null || sessionStorage.getItem(STAGE + name) === json) sessionStorage.removeItem(STAGE + name);
  } catch {}
}

export interface LearnerStore {
  /** "memory" once IndexedDB failed: the session keeps working, nothing survives a reload. */
  status(): "indexeddb" | "memory";
  loadDraft(key: string): Promise<Draft | undefined>;
  saveDraft(key: string, code: string, stdin: string): Promise<void>;
  lessons(): Promise<LessonProgress[]>;
  updateLesson(key: string, patch: Omit<LessonProgress, "key">): Promise<void>;
  /** Unlocks cards into box 1, due now; returns the ids that were new. */
  unlockCards(ids: readonly string[], now?: number): Promise<string[]>;
  cards(): Promise<CardProgress[]>;
  reviewCard(id: string, remembered: boolean, now?: number): Promise<CardProgress | undefined>;
  /** Runs the listener after this tab unlocks or reviews cards; returns the unsubscribe. */
  onCardsChange(listener: () => void): () => void;
  /** Logs a (kind, lessonKey) once: false when the logbook already holds it. */
  recordLog(entry: Omit<LogbookEntry, "id" | "at">, now?: number): Promise<boolean>;
  /** Newest first. */
  logbook(limit?: number): Promise<LogbookEntry[]>;
  close(): void;
}

export interface StoreOptions {
  name?: string;
  /** IndexedDB implementation, for tests (fake-indexeddb). */
  indexedDB?: IDBFactory;
  IDBKeyRange?: typeof IDBKeyRange;
  onError?: (error: unknown) => void;
}

/**
 * Every write lands in an in-memory mirror first, then IndexedDB. The first IndexedDB failure
 * (private mode, quota, a blocked upgrade) switches reads to the mirror instead of losing work.
 */
export function openLearnerStore(options: StoreOptions = {}): LearnerStore {
  const memory = {
    drafts: new Map<string, Draft>(),
    lessons: new Map<string, LessonProgress>(),
    cards: new Map<string, CardProgress>(),
    logbook: new Map<string, LogbookEntry>(),
  };
  const cardListeners = new Set<() => void>();
  let db: Db | null = null;
  try {
    // Pass only what was given: an explicit undefined would override Dexie's global indexedDB.
    db = new Dexie(options.name ?? DB_NAME, {
      ...(options.indexedDB && { indexedDB: options.indexedDB }),
      ...(options.IDBKeyRange && { IDBKeyRange: options.IDBKeyRange }),
    }) as Db;
    db.version(1).stores({ drafts: "&key", lessons: "&key", cards: "&id, dueAt" });
    // v2 only adds a store: v1 rows stay as they are, their new lesson fields simply absent.
    db.version(2).stores({ logbook: "&id, at" });
  } catch (error) {
    options.onError?.(error);
    db = null;
  }

  /** Runs op on IndexedDB; on failure reports once, drops to memory and returns fallback(). */
  async function guard<T>(op: (store: Db) => Promise<T>, fallback: () => T): Promise<T> {
    const store = db;
    if (!store) return fallback();
    try {
      return await op(store);
    } catch (error) {
      // Several reads can fail together; only the first one reports and closes.
      if (db === store) {
        options.onError?.(error);
        store.close();
        db = null;
      }
      return fallback();
    }
  }

  async function cards() {
    return guard(
      async (store) => valid(CardSchema, await store.cards.toArray()),
      () => [...memory.cards.values()],
    );
  }

  async function updateLesson(key: string, patch: Omit<LessonProgress, "key">) {
    memory.lessons.set(key, merge(memory.lessons.get(key), patch, key));
    const defense = patch.defenseDraft === undefined ? undefined : stage(`defense:${key}`, patch.defenseDraft);
    await guard(
      (store) =>
        store
          .transaction("rw", store.lessons, async () => {
            const stored = valid(LessonSchema, [await store.lessons.get(key)])[0];
            const row = merge(stored, patch, key);
            await store.lessons.put(row);
            // Fields from earlier sessions back the mirror; this session's patches stay on top.
            memory.lessons.set(key, merge(row, memory.lessons.get(key) ?? {}, key));
          })
          .then(() => {
            if (defense !== undefined) unstage(`defense:${key}`, defense);
          }),
      () => undefined,
    );
  }

  /** Adds to the bounded mirror; false when it is already there. */
  function mirrorLog(row: LogbookEntry): boolean {
    if (memory.logbook.has(row.id)) return false;
    memory.logbook.set(row.id, row);
    for (const old of newestFirst([...memory.logbook.values()]).slice(MAX_LOGBOOK)) memory.logbook.delete(old.id);
    return true;
  }

  return {
    status: () => (db ? "indexeddb" : "memory"),
    async loadDraft(key) {
      const stored = await guard(
        async (store) => valid(DraftSchema, [await store.drafts.get(key)])[0],
        () => memory.drafts.get(key),
      );
      const recovered = valid(DraftSchema, [staged(`draft:${key}`)])[0];
      // A staged draft at least as new as the stored one is a write a reload cut off: finish it.
      if (!recovered || recovered.updatedAt < (stored?.updatedAt ?? 0)) {
        unstage(`draft:${key}`, null);
        return stored;
      }
      memory.drafts.set(key, recovered);
      await guard(
        (store) =>
          store.transaction("rw", store.drafts, () => store.drafts.put(recovered)).then(() => unstage(`draft:${key}`, null)),
        () => undefined,
      );
      return recovered;
    },
    async saveDraft(key, code, stdin) {
      const row = { key, code, stdin, updatedAt: Date.now() };
      memory.drafts.set(key, row);
      const json = stage(`draft:${key}`, row);
      await guard(
        (store) =>
          store.transaction("rw", store.drafts, () => store.drafts.put(row)).then(() => unstage(`draft:${key}`, json)),
        () => undefined,
      );
    },
    async lessons() {
      const rows = await guard(
        async (store) => valid(LessonSchema, await store.lessons.toArray()),
        () => [...memory.lessons.values()],
      );
      // A defense draft a reload cut off is newer than its stored row: show it, then finish the write.
      for (const key of stagedNames("defense:")) {
        const text = staged(`defense:${key}`);
        if (typeof text !== "string") continue;
        const row = rows.find((r) => r.key === key);
        if (row) row.defenseDraft = text;
        else rows.push({ key, defenseDraft: text });
        await updateLesson(key, { defenseDraft: text });
      }
      return rows;
    },
    // Each read-modify-write below runs in one rw transaction, so overlapping calls queue instead
    // of merging into a stale copy; the memory mirror merges synchronously for the same reason.
    updateLesson,
    async unlockCards(ids, now = Date.now()) {
      const freshAmong = (owned: Set<string>) =>
        ids.filter((id) => !owned.has(id)).map((id) => ({ id, unlockedAt: now, box: 1, dueAt: now }));
      const fresh = await guard(
        (store) =>
          store.transaction("rw", store.cards, async () => {
            const owned = valid(CardSchema, await store.cards.bulkGet([...ids])).map((card) => card.id);
            const added = freshAmong(new Set(owned));
            await store.cards.bulkPut(added);
            return added;
          }),
        () => freshAmong(new Set(memory.cards.keys())),
      );
      for (const card of fresh) memory.cards.set(card.id, card);
      if (fresh.length) for (const listener of cardListeners) listener();
      return fresh.map((card) => card.id);
    },
    cards,
    async reviewCard(id, remembered, now = Date.now()) {
      const step = (card: CardProgress): CardProgress => {
        const box = remembered ? Math.min(5, card.box + 1) : 1;
        return { ...card, box, dueAt: now + (remembered ? (REVIEW_INTERVAL_MS[box] ?? DAY_MS) : AGAIN_MS) };
      };
      const next = await guard(
        (store) =>
          store.transaction("rw", store.cards, async () => {
            const card = valid(CardSchema, [await store.cards.get(id)])[0];
            if (!card) return undefined;
            const updated = step(card);
            await store.cards.put(updated);
            return updated;
          }),
        () => {
          const card = memory.cards.get(id);
          return card && step(card);
        },
      );
      if (next) {
        memory.cards.set(id, next);
        for (const listener of cardListeners) listener();
      }
      return next;
    },
    onCardsChange(listener) {
      cardListeners.add(listener);
      return () => void cardListeners.delete(listener);
    },
    async recordLog(entry, now = Date.now()) {
      // The id is the achievement itself, so a repeat, a reload or a second tab finds it taken.
      const row: LogbookEntry = { ...entry, id: `${entry.kind}:${entry.lessonKey ?? now}`, at: now };
      return guard(
        async (store) => {
          const added = await store.transaction("rw", store.logbook, async () => {
            if (valid(LogbookEntrySchema, [await store.logbook.get(row.id)]).length) return false;
            await store.logbook.put(row);
            const ids = await store.logbook.toCollection().primaryKeys();
            if (ids.length > MAX_LOGBOOK) {
              // Unreadable rows are the first to go, then the oldest.
              const kept = newestFirst(valid(LogbookEntrySchema, await store.logbook.toArray())).slice(0, MAX_LOGBOOK);
              const keep = new Set(kept.map(({ id }) => id));
              await store.logbook.bulkDelete(ids.filter((id) => !keep.has(id)));
            }
            return true;
          });
          if (added) mirrorLog(row);
          return added;
        },
        () => mirrorLog(row),
      );
    },
    async logbook(limit = MAX_LOGBOOK) {
      const rows = await guard(
        async (store) => valid(LogbookEntrySchema, await store.logbook.toArray()),
        () => [...memory.logbook.values()],
      );
      return newestFirst(rows).slice(0, limit);
    },
    close: () => db?.close(),
  };
}

let shared: LearnerStore | null = null;

/** The page's store; storage errors go to the console, the UI reads status() instead. */
export function learnerStore(): LearnerStore {
  shared ??= openLearnerStore({ onError: (error) => console.warn("learner store:", error) });
  return shared;
}
