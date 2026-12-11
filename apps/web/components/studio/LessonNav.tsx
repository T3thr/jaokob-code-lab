import type { LexiconEntry } from "@cp/curriculum-schema";
import Link from "next/link";
import { useId } from "react";
import { LexiconTerm } from "./LexiconTerm";

export interface TrackLink {
  id: string;
  titleTh: string;
  workbenchMode: "code-and-memory" | "code-and-circuit";
  firstLesson: string;
}

export interface NavLesson {
  moduleId: string;
  stageNumber: number;
  titleTh: string;
}

export interface LessonNavProps {
  lang: string;
  trackId: string;
  moduleId: string;
  tracks: TrackLink[];
  lessons: NavLesson[];
  /** moduleIds whose checks passed (Dexie ledger). */
  passed: ReadonlySet<string>;
  ledger: { cardsUnlocked: number; cardsTotal: number; seals: number };
  /** Lexicon index: only where opening a popover from it cannot stack two dialogs. */
  lexicon?: LexiconEntry[];
}

const MODE_LABEL = { "code-and-memory": "คอนโซลและหน่วยความจำ", "code-and-circuit": "บอร์ด ESP32 จำลอง" };
// Lesson titles are authored as "Stage N: …"; the row already shows S0, S1 …
const bare = (title: string) => title.replace(/^Stage \d+:\s*/, "");

function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-ink-secondary">{label}</span>
        <span className="font-mono tabular-nums">
          {value}/{total}
        </span>
      </div>
      <div className="h-1.5 rounded-[4px] bg-raised">
        <div
          className="h-full rounded-[4px] bg-pass"
          style={{ width: `${total ? Math.round((value / total) * 100) : 0}%` }}
        />
      </div>
    </div>
  );
}

/** Track switch, the Stage 0–3 line, the lexicon index and the Mastery Ledger (DESIGN_SYSTEM.md §3.3). */
export function LessonNav(props: LessonNavProps) {
  const { lang, trackId, moduleId } = props;
  // The nav renders twice (desktop aside and the mobile dialog), so ids must be unique.
  const ledgerId = useId();
  const row =
    "flex min-h-11 items-start gap-2 rounded-[8px] px-2 py-2 text-sm leading-5 transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent md:min-h-9";
  return (
    <nav aria-label="บทเรียน" className="grid gap-6 p-4">
      <section className="grid gap-1">
        <h2 className="px-2 pb-2 text-xs text-ink-muted">สายการเรียน</h2>
        {props.tracks.map((track) => (
          <Link
            key={track.id}
            href={`/learn/${lang}/${track.id}/${track.firstLesson}`}
            aria-current={track.id === trackId ? "true" : undefined}
            className={`${row} flex-col gap-0 aria-[current=true]:bg-raised aria-[current=true]:shadow-[var(--elevation-active-row,none)]`}
          >
            <span className="line-clamp-2">{track.titleTh}</span>
            <span className="text-xs text-ink-muted">{MODE_LABEL[track.workbenchMode]}</span>
          </Link>
        ))}
      </section>

      <section className="grid gap-1">
        <h2 className="px-2 pb-2 text-xs text-ink-muted">ด่าน</h2>
        <ol className="grid gap-1">
          {props.lessons.map((lesson, i) => {
            const current = lesson.moduleId === moduleId;
            const done = props.passed.has(lesson.moduleId);
            return (
              <li key={lesson.moduleId} className="relative">
                {i < props.lessons.length - 1 && (
                  <span aria-hidden="true" className="absolute top-6 -bottom-4 left-4 w-px bg-hairline" />
                )}
                <Link
                  href={`/learn/${lang}/${trackId}/${lesson.moduleId}`}
                  aria-current={current ? "page" : undefined}
                  className={`${row} aria-[current=page]:bg-raised`}
                >
                  <span aria-hidden="true" className="inline-flex h-5 w-4 shrink-0 items-center justify-center">
                    <span
                      className={`relative size-2 rounded-full ${current ? "bg-accent" : done ? "bg-pass" : "border border-hairline-strong bg-surface"}`}
                    />
                  </span>
                  <span className="shrink-0 font-mono text-xs leading-5 text-ink-muted">S{lesson.stageNumber}</span>
                  <span className="line-clamp-2 min-w-0 flex-1">{bare(lesson.titleTh)}</span>
                  {done && <span className="sr-only">ผ่านแล้ว</span>}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {props.lexicon && (
        <section id="lexicon-index" className="grid gap-1">
          <h2 className="px-2 pb-2 text-xs text-ink-muted">ศัพท์ของบทนี้</h2>
          <ul className="flex flex-wrap gap-1 px-1">
            {props.lexicon.map((entry) => (
              <li key={entry.id}>
                <LexiconTerm entry={entry} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-3 px-2" aria-labelledby={ledgerId}>
        <h2 id={ledgerId} className="text-xs text-ink-muted">
          บัญชีความชำนาญ
        </h2>
        <Meter label="ด่านที่ผ่านชุดตรวจ (จำลอง E3)" value={props.passed.size} total={props.lessons.length} />
        <Meter label="การ์ดที่ปลดล็อก" value={props.ledger.cardsUnlocked} total={props.ledger.cardsTotal} />
        <p className="flex justify-between text-xs">
          <span className="text-ink-secondary">ตรา Professor Defense</span>
          <span className="font-mono tabular-nums">{props.ledger.seals}</span>
        </p>
      </section>
    </nav>
  );
}
