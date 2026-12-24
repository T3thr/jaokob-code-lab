// Deterministic lesson checks (layers.guidedLab.deterministicChecks), shared by the Studio, which
// runs them in the Web Worker, and the BFF, which reruns them inline to derive a trusted checksPassed.
import type { CompatMode, DiagnosticItem, LanguageRunnerPort, RunRequest, RunResult } from "@cp/code-runner";
import { type LessonManifest, parseBenchScenario } from "@cp/curriculum-schema";

export type ExecutionProfile = "standard-c" | "arduino-esp32";

/** The track schema pairs each workbench mode with exactly one runner profile. */
export const profileOf = (lesson: Pick<CheckedLesson, "workbenchMode">): ExecutionProfile =>
  lesson.workbenchMode === "code-and-circuit" ? "arduino-esp32" : "standard-c";

/** The lab-manual track is written in the manual's dialect, so the Studio and the BFF both check it that way. */
export const compatOf = (lesson: Pick<LessonManifest, "trackId">): CompatMode | undefined =>
  lesson.trackId === "nu-303203" ? "nu-303203" : undefined;

export type Check = LessonManifest["layers"]["guidedLab"]["deterministicChecks"][number];
/** What running the checks needs from a lesson; the browser's copy has no hints. */
export interface CheckedLesson {
  workbenchMode: LessonManifest["workbenchMode"];
  layers: { guidedLab: { deterministicChecks: readonly Check[] } };
}

export interface CheckOutcome {
  id: string;
  descriptionTh: string;
  passed: boolean;
  /** What the check compares, as text for the Serial & Checks panel. */
  expected: string;
  actual: string;
}

/** The run a check describes: its stdin on standard-c, its bench scenario and Serial input on arduino-esp32. */
export function checkRequest(
  profile: ExecutionProfile,
  check: Check,
  sourceCode: string,
  compatMode?: CompatMode,
): RunRequest {
  const base = { executionProfile: profile, sourceCode, ...(compatMode && { compatMode }) };
  return "stdin" in check
    ? { ...base, stdin: check.stdin }
    : { ...base, hardwareInputs: { ...parseBenchScenario(check.id), serialInput: check.serialInput } };
}

/** Serial.println ends lines with \r\n; the trailing empty line is not a printed line. */
export function serialLines(stdout: string): string[] {
  const lines = stdout.split("\r\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

const diagnosticsText = (diagnostics: DiagnosticItem[]) =>
  diagnostics.map((d) => `${d.severity} ${d.line}:${d.column} ${d.message}`).join("\n");

/**
 * Pass needs 0 diagnostics and the exact stdout, or the exact Serial lines and pin states. NU 303203
 * Compat forgives only its own teaching warnings; every error and every other warning still fails.
 */
export function judge(check: Check, result: RunResult, compatMode?: CompatMode): CheckOutcome {
  const base = { id: check.id, descriptionTh: check.descriptionTh };
  const blocking = result.diagnostics.filter(
    (d) => !(compatMode === "nu-303203" && d.severity === "warning" && d.code.startsWith("nu-compat-")),
  );
  const errors = blocking.length ? `\n${diagnosticsText(blocking)}` : "";
  if ("stdin" in check) {
    return {
      ...base,
      passed: !blocking.length && result.stdout === check.expectedStdout,
      expected: check.expectedStdout,
      actual: `${result.stdout}${errors}`,
    };
  }
  const pins = Object.fromEntries(
    Object.keys(check.expectedPinStates).map((pin) => [
      pin,
      result.pinTelemetry.find((p) => p.pin === Number(pin))?.state ?? "UNTOUCHED",
    ]),
  );
  const lines = serialLines(result.stdout);
  const sameLines =
    lines.length === check.expectedSerialLines.length &&
    lines.every((line, i) => line === check.expectedSerialLines[i]);
  const samePins = Object.entries(check.expectedPinStates).every(([pin, s]) => pins[pin] === s);
  const show = (serial: string[], pinStates: Record<string, string>) =>
    `${serial.join("\n")}\npins ${JSON.stringify(pinStates)}`;
  return {
    ...base,
    passed: !blocking.length && sameLines && samePins,
    expected: show(check.expectedSerialLines, check.expectedPinStates),
    actual: `${show(lines, pins)}${errors}`,
  };
}

/** Runs every check of a lesson in order. */
export async function runChecks(
  runner: LanguageRunnerPort,
  lesson: CheckedLesson,
  sourceCode: string,
  signal?: AbortSignal,
  compatMode?: CompatMode,
): Promise<{ outcomes: CheckOutcome[]; results: RunResult[] }> {
  const profile = profileOf(lesson);
  const outcomes: CheckOutcome[] = [];
  const results: RunResult[] = [];
  for (const check of lesson.layers.guidedLab.deterministicChecks) {
    const result = await runner.run(checkRequest(profile, check, sourceCode, compatMode), signal);
    results.push(result);
    outcomes.push(judge(check, result, compatMode));
  }
  return { outcomes, results };
}
