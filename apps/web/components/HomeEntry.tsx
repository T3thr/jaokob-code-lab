"use client";

import { ArrowRightIcon, CpuIcon, FlaskConicalIcon, SquareTerminalIcon } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useId, useState } from "react";
import { type LessonProgress, learnerStore } from "@/lib/db";
import { depthOf, lastVisited, resumeIndex } from "@/lib/mastery";
import { MASTERY_TIERS, type MasteryTier } from "./tiers";

export interface EntryTrack {
  /** "<lang>/<track>": the prefix of its lessons' ledger keys and of their /learn URLs. */
  key: string;
  titleTh: string;
  /** Drives the icon and the one-line promise; never shown as text. */
  mode: "code-and-memory" | "code-and-circuit" | "hybrid";
  stages: { moduleId: string; stageNumber: number; titleTh: string }[];
}

const MODE = {
  "code-and-memory": {
    Icon: SquareTerminalIcon,
    promiseTh: "เขียนโปรแกรมที่ถามตอบบนหน้าจอ แล้วเปิดดูว่าคอมพิวเตอร์จำค่าไว้ตรงไหน",
  },
  "code-and-circuit": {
    Icon: CpuIcon,
    promiseTh: "เขียนโค้ดสั่งหลอดไฟดวงเล็กบนบอร์ดจำลองให้ติดและดับ ไม่ต้องมีอุปกรณ์จริงก็เริ่มได้",
  },
  hybrid: {
    Icon: FlaskConicalIcon,
    promiseTh: "เริ่มจากโปรแกรมที่พิมพ์ข้อความบนหน้าจอ แล้วค่อยเขียนโค้ดสั่งอุปกรณ์บนบอร์ดจำลอง",
  },
};

/** Lesson titles are authored as "Stage N: ..."; the rail already carries the number. */
const bare = (title: string) => title.replace(/^Stage \d+:\s*/, "");

/** A rail node by what its stage has earned; `here` is where the learner starts or continues. */
function node(row: LessonProgress | undefined, here: boolean) {
  const fill = row?.checksPassedAt ? "bg-pass text-surface" : "";
  if (row?.defenseSealedAt) return `border-accent ring-1 ring-accent ${fill}`;
  if (fill) return `border-pass ${fill}`;
  return here
    ? "border-ink-muted bg-ink-muted text-surface group-has-[:checked]:border-accent group-has-[:checked]:bg-accent group-has-[:checked]:text-on-accent"
    : "border-ink-muted text-ink-muted";
}

const focusRing =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";

/**
 * Pick a track and a goal, then go straight into Stage 0, or back to where the ledger says the learner
 * left off. Native radios keep it keyboard-ready.
 */
export function HomeEntry({ tracks }: { tracks: EntryTrack[] }) {
  // Null until the learner picks: the ledger, read after hydration, then sets the default.
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedTier, setPickedTier] = useState<MasteryTier | null>(null);
  const [ledger, setLedger] = useState<ReadonlyMap<string, LessonProgress>>(new Map());
  const helpId = useId();

  useEffect(() => {
    void learnerStore()
      .lessons()
      .then((rows) => setLedger(new Map(rows.map((row) => [row.key, row]))));
  }, []);

  const entries = tracks.map((t) => {
    const rows = t.stages.map((stage) => ledger.get(`${t.key}/${stage.moduleId}`));
    const resume = resumeIndex(rows);
    return { ...t, rows, resume, here: resume ?? 0, last: lastVisited(rows) };
  });
  const recent = lastVisited(entries.map((t) => (t.resume === null ? undefined : t.last)));
  const chosen =
    entries.find((t) => t.key === picked) ?? entries.find((t) => recent && t.last === recent) ?? entries[0];
  const next = chosen?.stages[chosen.here];
  // The link carries ?tier=, which overrides the saved goal, so it must start from that goal.
  const tier = pickedTier ?? depthOf(chosen?.rows ?? [], `${chosen?.key}/${next?.moduleId}`);
  const goal = MASTERY_TIERS.find((t) => t.tier === tier) ?? MASTERY_TIERS[0];
  return (
    <form className="grid gap-6 md:gap-4" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-base font-medium">อยากเริ่มจากทางไหน</legend>
        {/* Two a row: a third of this column cannot hold a stage rail. An odd last card takes the whole row. */}
        <div className="grid gap-3 md:grid-cols-2">
          {entries.map((t) => {
            const { Icon, promiseTh } = MODE[t.mode];
            const here = t.stages[t.here];
            const passed = t.rows.filter((row) => row?.checksPassedAt).length;
            const seals = t.rows.filter((row) => row?.defenseSealedAt).length;
            const compact = t.stages.length >= 10;
            return (
              <label
                key={t.key}
                className={`group grid cursor-pointer content-start gap-2 rounded-[12px] border border-hairline bg-surface p-4 transition-colors duration-150 hover:border-hairline-strong md:gap-1.5 md:py-3 has-[:checked]:border-accent md:last:odd:col-span-2 md:last:odd:grid-cols-[minmax(280px,auto)_minmax(0,1fr)] md:last:odd:gap-x-6 ${focusRing}`}
              >
                <input
                  type="radio"
                  name="track"
                  value={t.key}
                  data-mode={t.mode}
                  checked={chosen?.key === t.key}
                  onChange={() => setPicked(t.key)}
                  className="sr-only"
                />
                <span className="flex items-center gap-2 text-ink-secondary">
                  <Icon size={18} strokeWidth={1.5} aria-hidden />
                  <span className="sr-only">
                    {t.stages.length} ด่าน{seals > 0 && ` ได้ตรา Defense ${seals} ด่าน`}
                  </span>
                  {/* The stage rail: one node per stage on a hairline, its number inside so "○ 1" never reads as 01.
                      Green is passed, an accent ring is a Defense seal, and the filled neutral node is where you
                      start or continue. */}
                  <span className={`flex min-w-0 flex-1 items-center ${compact ? "gap-0" : "gap-0.5"}`} aria-hidden="true">
                    {t.stages.map((stage, i) => (
                      <Fragment key={stage.stageNumber}>
                        {i > 0 && <span className="h-px flex-1 bg-ink-muted/40" />}
                        <span
                          data-passed={Boolean(t.rows[i]?.checksPassedAt) || undefined}
                          data-sealed={Boolean(t.rows[i]?.defenseSealedAt) || undefined}
                          className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-xs tabular-nums ${node(t.rows[i], i === t.here)}`}
                        >
                          {stage.stageNumber}
                        </span>
                      </Fragment>
                    ))}
                  </span>
                </span>
                <span className="flex items-start justify-between gap-2 md:group-last:group-odd:order-2 md:group-last:group-odd:col-span-2">
                  <span className="min-w-0 text-base leading-6 font-medium">{t.titleTh}</span>
                  <span
                    aria-hidden="true"
                    className="mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-ink-muted group-has-[:checked]:border-accent"
                  >
                    <span className="size-2 rounded-full group-has-[:checked]:bg-accent" />
                  </span>
                </span>
                <span className="text-sm leading-6 text-ink-secondary md:group-last:group-odd:order-3 md:group-last:group-odd:col-span-2">
                  {promiseTh}
                </span>
                {/* Always two lines tall beside another card (one next to the rail in a full row), so the ledger arriving after hydration moves nothing. */}
                {here && (
                  <span className="line-clamp-2 text-xs leading-5 text-ink-muted md:min-h-10 md:group-last:group-odd:order-1 md:group-last:group-odd:line-clamp-1 md:group-last:group-odd:min-h-5">
                    {passed > 0 && (
                      <span className="text-ink-secondary tabular-nums">
                        ผ่านแล้ว {passed}/{t.stages.length} ด่าน
                      </span>
                    )}
                    {passed > 0 && passed < t.stages.length && " · "}
                    {passed < t.stages.length &&
                      `${t.resume === null ? "เริ่มที่" : "ต่อที่"} ${bare(here.titleTh)}`}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset
        className="grid gap-3 md:grid-cols-[auto_minmax(0,420px)] md:items-center md:gap-x-4 md:gap-y-1"
        aria-describedby={helpId}
      >
        {/* Floated, a legend is an ordinary grid item, so it can sit beside the switch. */}
        <legend className="mb-2 text-base font-medium md:float-left md:mb-0">ตั้งเป้าไว้ระดับไหน</legend>
        <div className="grid grid-cols-3 gap-1 rounded-[12px] border border-hairline bg-surface p-1 sm:max-w-[420px]">
          {MASTERY_TIERS.map((t) => (
            <label
              key={t.tier}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[8px] px-2 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:bg-raised has-[:checked]:text-ink-primary md:min-h-10 ${focusRing}`}
            >
              <input
                type="radio"
                name="tier"
                value={t.tier}
                checked={tier === t.tier}
                onChange={() => setPickedTier(t.tier)}
                className="sr-only"
              />
              {t.label}
            </label>
          ))}
        </div>
        <p id={helpId} className="text-sm leading-6 text-ink-secondary md:col-span-2">
          {goal.hintTh}
          <span className="block text-xs leading-5 text-ink-muted">
            เปลี่ยนระดับได้ทุกเมื่อในหน้าบทเรียน
          </span>
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        {chosen && next && (
          <Link
            href={`/learn/${chosen.key}/${next.moduleId}?tier=${tier}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-[8px] bg-ink-primary px-4 text-sm font-medium text-canvas transition-colors duration-150 hover:bg-ink-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98]"
          >
            {chosen.resume === null ? "เริ่มเรียน" : "เรียนต่อ"} Stage {next.stageNumber}
            <ArrowRightIcon size={16} strokeWidth={1.5} aria-hidden />
          </Link>
        )}
        <Link
          href="/cards"
          className="inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium text-link underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          ดูคลังการ์ดอ้างอิง
        </Link>
      </div>
    </form>
  );
}
