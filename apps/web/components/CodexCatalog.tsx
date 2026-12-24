"use client";

import type { SymbolCategory } from "@cp/code-runner";
import { ChevronDownIcon, LockIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CODEX, CODEX_CATEGORIES, type CodexItem, type CodexStatus, filterCodex } from "@/lib/codex";
import { type CodexEntry, learnerStore } from "@/lib/db";
import { SANDBOX_PARAM, seedSandbox } from "@/lib/sandbox";

const STATUSES: { id: CodexStatus; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "unlocked", label: "ปลดล็อกแล้ว" },
  { id: "locked", label: "ยังไม่ปลดล็อก" },
];
const chip =
  "inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:bg-raised aria-pressed:text-ink-primary md:min-h-10";
/** The fill of a row under the pointer reaches past its text; the text keeps the page's edge. */
const row = "-mx-2 px-2 grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 sm:grid-cols-[216px_minmax(0,1fr)_auto]";
const code = "font-mono text-sm [font-variant-ligatures:none]";

export interface CodexCatalogProps {
  /** Every lesson, in track order; `key` is the one Dexie rows carry. */
  lessons: readonly { key: string; titleTh: string }[];
}

/** The learner's reference book: every entry by category, the unlocked ones open to read and to try. */
export function CodexCatalog({ lessons }: CodexCatalogProps) {
  const router = useRouter();
  const [owned, setOwned] = useState<ReadonlyMap<string, CodexEntry> | null>(null);
  const [storage, setStorage] = useState<"indexeddb" | "memory">("indexeddb");
  const [category, setCategory] = useState<SymbolCategory | "all">("all");
  const [status, setStatus] = useState<CodexStatus>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const store = learnerStore();
    void store.codex().then((rows) => {
      // A row of an older catalog has no entry here and must not count towards the total.
      const known = new Set(CODEX.map(({ id }) => id));
      setOwned(new Map(rows.filter(({ id }) => known.has(id)).map((entry) => [entry.id, entry])));
      setStorage(store.status());
    });
  }, []);

  const shown = filterCodex(new Set(owned?.keys()), { category, status, query });
  const lessonOf = (key: string | undefined) => lessons.find((lesson) => lesson.key === key);

  async function tryOut(item: CodexItem) {
    const lesson = lessonOf(owned?.get(item.id)?.firstLessonKey) ?? lessons[0];
    if (!lesson) return;
    await seedSandbox(item);
    // On the client, so a Sandbox that lives in memory only is still there on the next page.
    router.push(`/learn/${lesson.key}?${SANDBOX_PARAM}`);
  }

  return (
    <div className="grid gap-6">
      <section aria-label="ความคืบหน้า" className="grid gap-2">
        <p className="text-sm font-medium tabular-nums">
          {owned ? `ปลดล็อกแล้ว ${owned.size}/${CODEX.length} รายการ` : "กำลังโหลดคลัง"}
        </p>
        <div
          role="progressbar"
          aria-label="รายการที่ปลดล็อกแล้ว"
          aria-valuemin={0}
          aria-valuemax={CODEX.length}
          aria-valuenow={owned?.size ?? 0}
          className="h-2 overflow-hidden rounded-[4px] bg-raised"
        >
          <div
            className="h-full origin-left bg-accent transition-transform duration-200 ease-workbench motion-reduce:transition-none"
            style={{ transform: `scaleX(${(owned?.size ?? 0) / CODEX.length})` }}
          />
        </div>
        {storage === "memory" && (
          <p role="status" className="text-sm leading-6 text-warn">
            เบราว์เซอร์นี้ไม่ให้บันทึกลงเครื่อง รายการที่ปลดล็อกจะหายเมื่อปิดแท็บ
          </p>
        )}
        {owned?.size === 0 && (
          <p className="text-sm leading-6 text-ink-secondary">
            ยังไม่มีรายการที่ปลดล็อก เปิดบทเรียนแล้วกดรันโค้ดให้ผ่านโดยไม่มี error สักรอบ สิ่งที่ใช้ในโค้ดจะเข้ามาที่นี่เอง
          </p>
        )}
      </section>

      <section aria-label="ค้นหาและกรอง" className="grid gap-2">
        <label htmlFor="codex-query" className="grid gap-2 text-sm font-medium">
          ค้นหา
          <input
            type="search"
            id="codex-query"
            name="codex-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            className="min-h-11 w-full max-w-[400px] rounded-[8px] border border-hairline-strong bg-surface px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-accent"
          />
        </label>
        <fieldset className="-ml-3 flex flex-wrap gap-1">
          <legend className="sr-only">หมวด</legend>
          {[{ id: "all" as const, label: "ทุกหมวด" }, ...CODEX_CATEGORIES].map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)} className={chip}>
              {label}
            </button>
          ))}
        </fieldset>
        <fieldset className="-ml-3 flex flex-wrap gap-1">
          <legend className="sr-only">สถานะ</legend>
          {STATUSES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)} className={chip}>
              {label}
            </button>
          ))}
        </fieldset>
        <p className="text-xs text-ink-muted tabular-nums" aria-live="polite">
          แสดง {shown.length} จาก {CODEX.length} รายการ
        </p>
      </section>

      {owned && shown.length === 0 && (
        <p className="text-sm leading-6 text-ink-secondary">ไม่มีรายการที่ตรงกับตัวกรองนี้ ลองเลือกทุกหมวดหรือลบคำค้นออก</p>
      )}
      {CODEX_CATEGORIES.map(({ id, label }) => {
        const items = shown.filter((item) => item.category === id);
        if (!items.length) return null;
        const all = CODEX.filter((item) => item.category === id);
        return (
          <section key={id} aria-labelledby={`codex-${id}`} className="grid gap-2">
            <h2 id={`codex-${id}`} className="flex items-baseline gap-3 text-lg font-medium">
              {label}
              <span className="font-mono text-xs font-normal text-ink-muted tabular-nums">
                {all.filter((item) => owned?.has(item.id)).length}/{all.length}
              </span>
            </h2>
            <ul className="divide-y divide-hairline border-y border-hairline">
              {items.map((item) => {
                const entry = owned?.get(item.id);
                return (
                  <li key={item.id} data-codex={item.id} data-unlocked={entry ? true : undefined}>
                    {entry ? (
                      <Unlocked item={item} entry={entry} lesson={lessonOf(entry.firstLessonKey)} onTry={() => void tryOut(item)} />
                    ) : (
                      <Locked item={item} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Locked({ item }: { item: CodexItem }) {
  return (
    <div className={`${row} text-ink-muted`}>
      <span className={code}>{item.title}</span>
      <span className="text-sm leading-6 max-sm:col-start-1">{item.meaningTh}</span>
      <span className="inline-flex size-6 items-center justify-center max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
        <LockIcon size={16} strokeWidth={1.5} aria-hidden />
        <span className="sr-only">ยังไม่ปลดล็อก</span>
      </span>
    </div>
  );
}

function Unlocked({
  item,
  entry,
  lesson,
  onTry,
}: {
  item: CodexItem;
  entry: CodexEntry;
  lesson: { key: string; titleTh: string } | undefined;
  onTry: () => void;
}) {
  const block = `${code} overflow-x-auto rounded-[8px] bg-deepest p-3 leading-6`;
  return (
    <details className="group">
      <summary
        className={`${row} cursor-pointer list-none rounded-[8px] transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden`}
      >
        <span className={`${code} font-medium`}>{item.title}</span>
        <span className="text-sm leading-6 text-ink-secondary max-sm:col-start-1">{item.meaningTh}</span>
        <span className="inline-flex size-6 items-center justify-center max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">
          <ChevronDownIcon
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className="text-ink-muted transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
          />
        </span>
      </summary>
      <div className="grid min-w-0 grid-cols-1 gap-4 pt-1 pb-6 sm:pl-[232px]">
        <p className="max-w-[60ch] text-base leading-7">{item.explainTh}</p>
        <pre className={block}>
          {item.syntax}
        </pre>
        <dl className="grid gap-3 text-sm leading-6">
          <div>
            <dt className="text-xs text-ink-muted">ปลดล็อกครั้งแรกใน</dt>
            <dd>
              {lesson ? (
                <Link
                  href={`/learn/${lesson.key}`}
                  className="inline-flex min-h-11 items-center rounded-[4px] text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent md:min-h-0"
                >
                  {lesson.titleTh}
                </Link>
              ) : (
                "บทเรียนที่ย้ายไปแล้ว"
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-ink-muted">โค้ดบรรทัดแรกของคุณที่ใช้</dt>
            <dd>
              <pre data-slot="first-snippet" className={block}>
                {entry.firstSnippet}
              </pre>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">ใช้ในรอบที่รันผ่าน</dt>
            <dd data-slot="use-count" className="tabular-nums">
              {entry.useCount} ครั้ง
            </dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={onTry}
          className="inline-flex min-h-11 items-center justify-self-start rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] md:min-h-10"
        >
          ลองใน Sandbox
        </button>
      </div>
    </details>
  );
}
