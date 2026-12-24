import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import type { LessonProgress, LogbookEntry } from "@/lib/db";
import { STAGE_STATE_TH, type StageState, stageState } from "@/lib/mastery";

export interface TrackLink {
  id: string;
  titleTh: string;
  workbenchMode: "code-and-memory" | "code-and-circuit" | "hybrid";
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
  /** This track's Dexie ledger rows by moduleId. */
  progress: ReadonlyMap<string, LessonProgress>;
  ledger: { cardsUnlocked: number; cardsTotal: number; seals: number };
  /** The Lab Logbook across every track, newest first. */
  log: LogbookEntry[];
}

const MODE_LABEL = {
  "code-and-memory": "คอนโซลและหน่วยความจำ",
  "code-and-circuit": "บอร์ด ESP32 จำลอง",
  hybrid: "คอนโซลและบอร์ด ESP32 จำลอง",
};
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

/** What a stage's node and label look like; an accent ring is a Defense seal, as on the home rail. */
const STATE_STYLE: Record<StageState, { dot: string; label: string }> = {
  new: { dot: "border border-hairline-strong bg-surface", label: "text-ink-muted" },
  started: { dot: "border border-ink-muted bg-surface", label: "text-ink-secondary" },
  passed: { dot: "bg-pass", label: "text-pass" },
  sealed: { dot: "bg-pass ring-2 ring-accent", label: "text-link" },
};

/** Where a result comes from: E1 a real board, E2 real software, E3 a simulation. */
export function EvidenceTag({ tier }: { tier: "E1" | "E2" | "E3" }) {
  return (
    <span className="shrink-0 rounded-[4px] border border-hairline-strong px-1 font-mono text-xs leading-4 text-ink-secondary">
      <span className="sr-only">หลักฐาน </span>
      {tier}
    </span>
  );
}

const LOG_SHOWN = 5;
const logTime = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function LogEntries({ entries }: { entries: LogbookEntry[] }) {
  return (
    <ol className="grid divide-y divide-hairline">
      {entries.map((entry) => (
        <li key={entry.id} className="grid gap-1 py-2 text-sm leading-5">
          <p className="flex items-start justify-between gap-2">
            <span className="min-w-0 break-words">{entry.titleTh}</span>
            {entry.evidenceTier && <EvidenceTag tier={entry.evidenceTier} />}
          </p>
          <p className="min-w-0 text-xs leading-5 break-words text-ink-muted">
            <time dateTime={new Date(entry.at).toISOString()} className="tabular-nums">
              {logTime.format(entry.at)}
            </time>
            {entry.detailTh && ` · ${entry.detailTh}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Track switch, the mastery map, the Mastery Ledger (DESIGN_SYSTEM.md §3.3) and the Lab Logbook. */
export function LessonNav(props: LessonNavProps) {
  const { lang, trackId, moduleId } = props;
  const ledgerId = useId();
  const logId = useId();
  const passed = props.lessons.filter((lesson) => props.progress.get(lesson.moduleId)?.checksPassedAt).length;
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
            const state = stageState(props.progress.get(lesson.moduleId));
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
                      className={`relative size-2 rounded-full ${current && state !== "sealed" ? "bg-accent" : STATE_STYLE[state].dot}`}
                    />
                  </span>
                  <span className="shrink-0 font-mono text-xs leading-5 text-ink-muted">S{lesson.stageNumber}</span>
                  <span className="grid min-w-0 flex-1">
                    <span className="line-clamp-2">{bare(lesson.titleTh)}</span>
                    <span data-state={state} className={`text-xs leading-5 ${STATE_STYLE[state].label}`}>
                      {STAGE_STATE_TH[state]}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="grid gap-3 px-2" aria-labelledby={ledgerId}>
        <h2 id={ledgerId} className="text-xs text-ink-muted">
          บัญชีความชำนาญ
        </h2>
        <Meter label="ด่านที่ผ่านชุดตรวจ (จำลอง E3)" value={passed} total={props.lessons.length} />
        <Meter label="การ์ดที่ปลดล็อก" value={props.ledger.cardsUnlocked} total={props.ledger.cardsTotal} />
        <p className="flex justify-between text-xs">
          <span className="text-ink-secondary">ตรา Professor Defense</span>
          <span className="font-mono tabular-nums">{props.ledger.seals}</span>
        </p>
      </section>

      <section className="grid gap-1 px-2" aria-labelledby={logId}>
        <h2 id={logId} className="text-xs text-ink-muted">
          สมุดบันทึกแล็บ
        </h2>
        {props.log.length === 0 && (
          <p className="text-sm leading-6 text-ink-secondary">
            ยังไม่มีบันทึก ทำภารกิจย่อยข้อแรกเสร็จเมื่อไร รายการแรกก็จะขึ้นตรงนี้
          </p>
        )}
        <LogEntries entries={props.log.slice(0, LOG_SHOWN)} />
        {props.log.length > LOG_SHOWN && (
          <details className="group border-t border-hairline">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-[8px] text-sm text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent md:min-h-9 [&::-webkit-details-marker]:hidden">
              ก่อนหน้านี้อีก {props.log.length - LOG_SHOWN} รายการ
              <ChevronDownIcon
                size={16}
                strokeWidth={1.5}
                aria-hidden
                className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <LogEntries entries={props.log.slice(LOG_SHOWN)} />
          </details>
        )}
      </section>
    </nav>
  );
}
