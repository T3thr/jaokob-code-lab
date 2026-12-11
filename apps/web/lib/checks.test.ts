import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inlineCppRunner } from "@cp/code-runner";
import { describe, expect, it } from "vitest";
import { checkRequest, judge, profileOf, runChecks, serialLines } from "./checks";
import { LANGUAGES_ROOT, lessonParams, loadLesson } from "./curriculum";

const lessons = lessonParams().map((p) => loadLesson(p.lang, p.track, p.lesson));
const solutionOf = (bundle: (typeof lessons)[number]) =>
  readFileSync(
    join(
      LANGUAGES_ROOT,
      bundle.mdxPath.replace("lesson.mdx", profileOf(bundle.lesson) === "standard-c" ? "solution.c" : "solution.ino"),
    ),
    "utf8",
  );

describe("lesson checks shared by the Studio worker and the BFF (E3)", () => {
  it.each(lessons.map((b) => [b.lesson.id, b] as const))(
    "%s: the solution passes every check and the starter does not",
    async (_, bundle) => {
      const solved = await runChecks(inlineCppRunner, bundle.lesson, solutionOf(bundle));
      expect(solved.outcomes.filter((o) => !o.passed).map((o) => o.id)).toEqual([]);
      const starter = await runChecks(inlineCppRunner, bundle.lesson, bundle.starterCode);
      expect(starter.outcomes.some((o) => !o.passed)).toBe(true);
    },
  );

  it("feeds stdin on standard-c and the id's bench scenario on arduino-esp32", () => {
    const c = lessons.find((b) => b.lesson.workbenchMode === "code-and-memory");
    const iot = lessons.find((b) => b.lesson.id === "iot-stage-02-operators-and-bitwise");
    const [cCheck] = c?.lesson.layers.guidedLab.deterministicChecks ?? [];
    const held = iot?.lesson.layers.guidedLab.deterministicChecks.find((k) => k.id.includes("btn1-held"));
    if (!cCheck || !held) throw new Error("fixture lessons missing");
    expect(checkRequest("standard-c", cCheck, "x")).toMatchObject({ stdin: (cCheck as { stdin: string }).stdin });
    expect(checkRequest("arduino-esp32", held, "x").hardwareInputs).toEqual({
      maxLoopIterations: 2,
      pinLevels: { 4: "LOW" },
    });
  });

  it("fails on any diagnostic even when the output matches, and on a missing \\r\\n line", () => {
    const check = { id: "x", descriptionTh: "x", allowedEvidenceTiers: ["E3" as const], stdin: "", expectedStdout: "hi\n" };
    const ok = { diagnostics: [], steps: [], memorySnapshots: [], stdinBufferSnapshots: [], stdout: "hi\n", stdinRemaining: "", pinCommands: [], pinTelemetry: [], terminatedByGuard: null };
    expect(judge(check, ok).passed).toBe(true);
    expect(judge(check, { ...ok, stdout: "hi" }).passed).toBe(false);
    const timedOut = judge(check, {
      ...ok,
      diagnostics: [{ severity: "error", code: "timeout", message: "stopped", line: 0, column: 0 }],
      terminatedByGuard: "timeout",
    });
    expect(timedOut.passed).toBe(false);
    expect(timedOut.actual).toContain("stopped");
    expect(serialLines("a\r\nb\r\n")).toEqual(["a", "b"]);
    expect(serialLines("a\r\nb")).toEqual(["a", "b"]);
  });
});
