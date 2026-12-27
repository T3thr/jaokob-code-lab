// Server state and guards shared by /api/ai/tutor and /api/ai/defense (DR-W4-002).
import { inlineCppRunner } from "@cp/code-runner";
import { type CircuitAlert, simulateBench } from "@cp/circuit-sim";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { type ZodType, z } from "zod";
import { compatOf, runChecks } from "./checks";
import { CurriculumError, type LessonBundle } from "./curriculum";
import { LEARNER_COOKIE, verifyLearner } from "./learner-session";

/** A turn carries at most 20 000 chars of code plus a 4 000-char message; 64 KB covers JSON escaping. */
export const MAX_BODY_BYTES = 64 * 1024;
/** BFF requests per learner per window: each one reruns the lesson checks on the server. */
export const BFF_LIMIT = { max: 30, windowMs: 10 * 60 * 1000 };
export const MAX_LEARNERS = 5_000;
const MAX_PROGRESS = 20_000;

export const jsonError = (status: number, error: string, extra: object = {}) =>
  NextResponse.json({ error, ...extra }, { status });

/** The learner of the verified cp_learner cookie, never a body field. */
export const learnerOf = (request: NextRequest) =>
  verifyLearner(request.cookies.get(LEARNER_COOKIE)?.value);

export class BadRequest extends Error {
  readonly status: 400 | 413;

  constructor(status: 400 | 413, message: string) {
    super(message);
    this.status = status;
  }
}

/** Reads a size-capped JSON body and parses it with a strict schema; throws BadRequest. */
export async function readBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new BadRequest(413, "body too large");
  const text = await readCapped(request);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BadRequest(400, "body is not valid JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new BadRequest(400, z.prettifyError(parsed.error));
  return parsed.data;
}

/** The body as text, cancelling the stream at the first chunk past the cap (chunked bodies send no length). */
async function readCapped(request: Request): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new BadRequest(413, "body too large");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** 400/413 for a bad body, 400/404 for a bad lesson path; anything else is a server bug. */
export function errorResponse(error: unknown) {
  if (error instanceof BadRequest || error instanceof CurriculumError)
    return jsonError(error.status, error.message);
  throw error;
}

// shortcut: per-process maps, move limiter and progress to a shared store (KV) with an IP-level quota when the BFF runs on more than one instance
const windows = new Map<string, number[]>();

/**
 * Sliding-window quota per learner; a negative age counts as expired (monotonic clock). The map
 * never holds more than MAX_LEARNERS: expired windows go first, then the least recently active.
 */
export function allowRequest(learnerId: string, now = performance.now()): boolean {
  const live = (stamps: number[]) =>
    stamps.filter((t) => now - t >= 0 && now - t < BFF_LIMIT.windowMs);
  const recent = live(windows.get(learnerId) ?? []);
  if (recent.length >= BFF_LIMIT.max) return false;
  windows.delete(learnerId);
  if (windows.size >= MAX_LEARNERS) {
    for (const [id, stamps] of windows) if (!live(stamps).length) windows.delete(id);
    if (windows.size >= MAX_LEARNERS) windows.delete(windows.keys().next().value as string);
  }
  windows.set(learnerId, [...recent, now]);
  return true;
}

/** Test hook: how many learner windows the quota holds. */
export const quotaSize = () => windows.size;

export interface LessonProgress {
  unlockedHintTier: 0 | 1 | 2 | 3;
  previousCode?: string;
  attemptCount: number;
}

/** Server-tracked progress per (learnerId, lessonId), least recently used evicted first. */
const progress = new Map<string, LessonProgress>();

export function readProgress(learnerId: string, lessonId: string): LessonProgress {
  return progress.get(`${learnerId}\n${lessonId}`) ?? { unlockedHintTier: 0, attemptCount: 0 };
}

function writeProgress(learnerId: string, lessonId: string, next: LessonProgress) {
  const key = `${learnerId}\n${lessonId}`;
  progress.delete(key);
  progress.set(key, next);
  if (progress.size > MAX_PROGRESS) progress.delete(progress.keys().next().value as string);
}

/**
 * Commits a finished turn against the record as it stands now, not as the turn read it, in one
 * synchronous step: the tier only rises and each new attempt counts once, in whatever order
 * overlapping turns finish.
 */
export function commitProgress(
  learnerId: string,
  lessonId: string,
  turn: { grantedTier: LessonProgress["unlockedHintTier"]; activeCode: string },
): LessonProgress {
  const now = readProgress(learnerId, lessonId);
  const attempted = turn.activeCode.trim() !== "" && turn.activeCode !== now.previousCode;
  const next: LessonProgress = {
    unlockedHintTier: Math.max(now.unlockedHintTier, turn.grantedTier) as LessonProgress["unlockedHintTier"],
    previousCode: turn.activeCode,
    attemptCount: now.attemptCount + (attempted ? 1 : 0),
  };
  writeProgress(learnerId, lessonId, next);
  return next;
}

/** The learner may open one tier past the highest one the server has granted, never more. */
export const grantTier = (current: LessonProgress["unlockedHintTier"], requested: number) =>
  Math.max(current, Math.min(requested, current + 1, 3)) as LessonProgress["unlockedHintTier"];

/**
 * Reruns every lesson check on the submitted code, whatever depth the learner reads at, with the
 * inline tracer (bounded by its step and loop guards) and, on a circuit lesson, replays every run's
 * pins and peripherals on its bench tier.
 */
export async function trustedChecks(
  bundle: LessonBundle,
  code: string,
  files?: Record<string, string>,
) {
  const { outcomes, results } = await runChecks(
    inlineCppRunner,
    bundle.lesson,
    code,
    undefined,
    compatOf(bundle.lesson),
    files ?? bundle.lesson.layers.guidedLab.files,
  );
  const alerts = new Map<string, CircuitAlert>();
  if (bundle.lesson.workbenchMode === "code-and-circuit") {
    const tier = bundle.lesson.layers.guidedLab.benchTier;
    for (const { pinCommands, hardwareEvents } of results)
      for (const alert of simulateBench(pinCommands, { tier, hardwareEvents }).alerts)
        alerts.set(`${alert.code}:${alert.gpio}:${alert.partId ?? ""}`, alert);
  }
  return {
    checksPassed: outcomes.length > 0 && outcomes.every((outcome) => outcome.passed),
    alerts: [...alerts.values()],
  };
}

/** Test hook: forget every quota and progress record. */
export function resetBffState() {
  windows.clear();
  progress.clear();
}
