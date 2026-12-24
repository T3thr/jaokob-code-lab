// What a learner has earned, read from the ledger row alone, so a v1 row counts the same as a new one.
import type { LessonProgress } from "./db";

export type Milestone = "warmup-done" | "memory-inspected" | "checks-passed" | "defense-sealed";

/** The four things to do in every lesson; the titles double as Lab Logbook entries. */
export const MILESTONES: Record<Milestone, { titleTh: string; hintTh: string; evidenceTier?: "E1" | "E2" | "E3" }> = {
  "warmup-done": {
    titleTh: "อุ่นเครื่องครบทุกข้อ",
    hintTh: "ทายผลลัพธ์ แล้วเรียงบรรทัดโค้ดให้ถูกลำดับ",
  },
  "memory-inspected": {
    titleTh: "ไล่ดูหน่วยความจำทีละขั้น",
    hintTh: "รันโค้ดก่อน แล้วกดถัดไปในแท็บหน่วยความจำ",
    evidenceTier: "E3",
  },
  "checks-passed": {
    titleTh: "ผ่านชุดตรวจครบทุกกรณี",
    hintTh: "โค้ดพร้อมแล้วก็กดตรวจชุดทดสอบ",
    evidenceTier: "E3",
  },
  // E2: a real model on a real server graded the explanation; no board was involved.
  "defense-sealed": {
    titleTh: "ได้ตรา Professor Defense",
    hintTh: "อธิบายกลับให้เจ้ากบฟังจนผ่านเกณฑ์",
    evidenceTier: "E2",
  },
};

/** The milestones a lesson's row proves; the warm-up has no Parsons puzzle in some lessons. */
export function achieved(row: LessonProgress | undefined, hasParsons: boolean): Set<Milestone> {
  const done = new Set<Milestone>();
  if (row?.predictDone && (row.parsonsDone || !hasParsons)) done.add("warmup-done");
  if (row?.milestones?.includes("memory-inspected")) done.add("memory-inspected");
  if (row?.checksPassedAt) done.add("checks-passed");
  if (row?.defenseSealedAt) done.add("defense-sealed");
  return done;
}

export type StageState = "new" | "started" | "passed" | "sealed";
export const STAGE_STATE_TH: Record<StageState, string> = {
  new: "ยังไม่เริ่ม",
  started: "เริ่มแล้ว",
  passed: "ผ่านชุดตรวจ E3",
  sealed: "ได้ตรา Defense",
};

/** Opening a lesson is not starting it: only work the learner did counts. */
export function stageState(row: LessonProgress | undefined): StageState {
  if (row?.defenseSealedAt) return "sealed";
  if (row?.checksPassedAt) return "passed";
  return row?.predictDone || row?.parsonsDone || row?.milestones?.length ? "started" : "new";
}

/** The most recently opened of these rows; undefined when none carries a visit (v1 rows). */
export const lastVisited = (rows: readonly (LessonProgress | undefined)[]) =>
  rows.reduce((last, row) => ((row?.lastVisitedAt ?? 0) > (last?.lastVisitedAt ?? 0) ? row : last), undefined);

/** The depth a lesson opens at: the one picked in it, else the latest one picked in any of these rows, else 1. */
export function depthOf(rows: readonly (LessonProgress | undefined)[], key: string): 1 | 2 | 3 {
  const picked = rows.flatMap((row) => (row?.targetTier ? [{ ...row, targetTier: row.targetTier }] : []));
  const at = (row: LessonProgress) => row.targetTierAt ?? row.lastVisitedAt ?? 0;
  const own = picked.find((row) => row.key === key);
  return (own ?? picked.sort((a, b) => at(b) - at(a))[0])?.targetTier ?? 1;
}

/**
 * Index of the stage to continue at, given each stage's row in order; null while nothing is started.
 * The last opened stage if it is not passed yet, else the next unpassed one after it.
 */
export function resumeIndex(rows: readonly (LessonProgress | undefined)[]): number | null {
  if (rows.every((row) => stageState(row) === "new")) return null;
  const visited = lastVisited(rows);
  const last = visited ? rows.indexOf(visited) : -1;
  const open = rows.flatMap((row, i) => (row?.checksPassedAt ? [] : [i]));
  return open.find((i) => i >= last) ?? open[0] ?? (last >= 0 ? last : rows.length - 1);
}
