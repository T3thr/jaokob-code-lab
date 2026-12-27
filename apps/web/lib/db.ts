// Local-first learner store (FR-UI-002): code drafts (per lesson, per tab and the free sandbox), the
// Mastery Ledger, unlocked cards, their spaced-repetition queue, the Lab Logbook and the Knowledge Codex
// in IndexedDB through Dexie 4.4.7. No account, no server copy.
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
  files: z.record(z.string(), z.string()).optional(),
  updatedAt: z.number(),
});
const SandboxSchema = z.object({
  id: z.string(),
  mode: z.enum(["standard-c", "arduino-esp32"]),
  compatMode: z.enum(["strict", "nu-303203"]).optional(),
  code: z.string(),
  stdin: z.string(),
  files: z.record(z.string(), z.string()).optional(),
  updatedAt: z.number(),
});
const LessonSchema = z.object({
  key: z.string(),
  targetTier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  /** When the learner picked targetTier; rows from before Wave 15B have only the tier. */
  targetTierAt: z.number().optional(),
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
/** Bounded to what Date can hold, so a corrupt row can never throw while its time is formatted. */
const TimeSchema = z.number().min(0).max(8.64e15);
const LogbookEntrySchema = z.object({
  id: z.string(),
  kind: z.string(),
  at: TimeSchema,
  lessonKey: z.string().optional(),
  titleTh: z.string(),
  detailTh: z.string().optional(),
  evidenceTier: z.enum(["E1", "E2", "E3"]).optional(),
});
const CodexEntrySchema = z.object({
  id: z.string(),
  category: z.string(),
  unlockedAt: TimeSchema,
  /** The lesson and code of the first clean run that used it; later runs never replace them. */
  firstLessonKey: z.string(),
  firstSnippet: z.string(),
  /** Clean runs that used it. */
  useCount: z.number().int().min(1),
});
export type Draft = z.infer<typeof DraftSchema>;
/** One Workbench tab's code; `key` names the lesson and the tab. */
export type TabDraft = Draft;
export type Sandbox = z.infer<typeof SandboxSchema>;
export type CodexEntry = z.infer<typeof CodexEntrySchema>;
/** What a clean run hands to recordCodexUnlocks(). */
export type CodexUnlock = Omit<CodexEntry, "unlockedAt" | "useCount">;
export type LessonProgress = z.infer<typeof LessonSchema>;
export type CardProgress = z.infer<typeof CardSchema>;
export type LogbookEntry = z.infer<typeof LogbookEntrySchema>;

type Db = Dexie & {
  drafts: Table<Draft, string>;
  lessons: Table<LessonProgress, string>;
  cards: Table<CardProgress, string>;
  logbook: Table<LogbookEntry, string>;
  tabDrafts: Table<TabDraft, string>;
  sandbox: Table<Sandbox, string>;
  codex: Table<CodexEntry, string>;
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
  saveDraft(key: string, code: string, stdin: string, files?: Record<string, string>): Promise<void>;
  loadTabDraft(key: string): Promise<TabDraft | undefined>;
  saveTabDraft(key: string, code: string, stdin: string, files?: Record<string, string>): Promise<void>;
  loadSandbox(id: string): Promise<Sandbox | undefined>;
  saveSandbox(id: string, sandbox: Omit<Sandbox, "id" | "updatedAt">): Promise<void>;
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
  codex(): Promise<CodexEntry[]>;
  /** Counts one run for each id and unlocks the ones never seen; returns the ids that were new. */
  recordCodexUnlocks(entries: readonly CodexUnlock[], now?: number): Promise<string[]>;
  /** Runs the listener after this tab writes codex rows; returns the unsubscribe. */
  onCodexChange(listener: () => void): () => void;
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
    tabDrafts: new Map<string, TabDraft>(),
    sandbox: new Map<string, Sandbox>(),
    codex: new Map<string, CodexEntry>(),
  };
  const cardListeners = new Set<() => void>();
  const codexListeners = new Set<() => void>();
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
    // v3 only adds stores too: every v1 and v2 row stays as it is.
    db.version(3).stores({ tabDrafts: "&key", sandbox: "&id", codex: "&id, category, unlockedAt" });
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

  /** Load and save of one code store, staged so a reload cannot lose the last write (W4-01). */
  function stagedStore<T extends { updatedAt: number }>(
    prefix: string,
    schema: z.ZodType<T>,
    mirror: Map<string, T>,
    table: (store: Db) => Table<T, string>,
  ) {
    const commit = (key: string, row: T, json: string | null) =>
      guard(
        (store) =>
          store
            .transaction("rw", table(store), () => table(store).put(row))
            .then(() => unstage(`${prefix}:${key}`, json)),
        () => undefined,
      );
    return {
      async load(key: string): Promise<T | undefined> {
        const stored = await guard(
          async (store) => valid(schema, [await table(store).get(key)])[0],
          () => mirror.get(key),
        );
        const recovered = valid(schema, [staged(`${prefix}:${key}`)])[0];
        // A staged row at least as new as the stored one is a write a reload cut off: finish it.
        if (!recovered || recovered.updatedAt < (stored?.updatedAt ?? 0)) {
          unstage(`${prefix}:${key}`, null);
          // Mirrored, so an IndexedDB failure later in the session still finds it.
          if (stored && stored.updatedAt >= (mirror.get(key)?.updatedAt ?? 0)) mirror.set(key, stored);
          return stored;
        }
        mirror.set(key, recovered);
        await commit(key, recovered, null);
        return recovered;
      },
      async save(key: string, row: T): Promise<void> {
        mirror.set(key, row);
        await commit(key, row, stage(`${prefix}:${key}`, row));
      },
    };
  }
  const drafts = stagedStore("draft", DraftSchema, memory.drafts, (store) => store.drafts);
  const tabDrafts = stagedStore("tab", DraftSchema, memory.tabDrafts, (store) => store.tabDrafts);
  const sandbox = stagedStore("sandbox", SandboxSchema, memory.sandbox, (store) => store.sandbox);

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
    loadDraft: drafts.load,
    saveDraft: (key, code, stdin, files) =>
      drafts.save(key, {
        key,
        code,
        stdin,
        ...(files && Object.keys(files).length > 0 && { files }),
        updatedAt: Date.now(),
      }),
    loadTabDraft: tabDrafts.load,
    saveTabDraft: (key, code, stdin, files) =>
      tabDrafts.save(key, {
        key,
        code,
        stdin,
        ...(files && Object.keys(files).length > 0 && { files }),
        updatedAt: Date.now(),
      }),
    loadSandbox: sandbox.load,
    saveSandbox: (id, row) => sandbox.save(id, { ...row, id, updatedAt: Date.now() }),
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
    async codex() {
      const rows = await guard(
        async (store) => valid(CodexEntrySchema, await store.codex.toArray()),
        () => [...memory.codex.values()],
      );
      // Rows of earlier sessions back the mirror; the ones this session wrote are already there.
      for (const row of rows) if (!memory.codex.has(row.id)) memory.codex.set(row.id, row);
      return rows;
    },
    async recordCodexUnlocks(entries, now = Date.now()) {
      // One run counts once per id, however often its code uses the symbol.
      const run = new Map<string, CodexUnlock>();
      for (const entry of entries) if (!run.has(entry.id)) run.set(entry.id, entry);
      if (run.size === 0) return [];
      const after = (owned: ReadonlyMap<string, CodexEntry>) =>
        [...run.values()].map((entry): CodexEntry => {
          const row = owned.get(entry.id);
          return row ? { ...row, useCount: row.useCount + 1 } : { ...entry, unlockedAt: now, useCount: 1 };
        });
      const mirror = (rows: CodexEntry[]) => {
        for (const row of rows) memory.codex.set(row.id, row);
        return rows;
      };
      const rows = await guard(
        async (store) => {
          const written = await store.transaction("rw", store.codex, async () => {
            const owned = valid(CodexEntrySchema, await store.codex.bulkGet([...run.keys()]));
            const next = after(new Map(owned.map((row) => [row.id, row])));
            await store.codex.bulkPut(next);
            return next;
          });
          return mirror(written);
        },
        // Read and written in one go, so overlapping calls cannot both see a stale mirror.
        () => mirror(after(memory.codex)),
      );
      for (const listener of codexListeners) listener();
      return rows.filter((row) => row.useCount === 1).map((row) => row.id);
    },
    onCodexChange(listener) {
      codexListeners.add(listener);
      return () => void codexListeners.delete(listener);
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
