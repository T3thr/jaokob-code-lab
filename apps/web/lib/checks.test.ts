import { readFileSync } from "node:fs";
import { join } from "node:path";
import { emptyResult, inlineCppRunner } from "@cp/code-runner";
import { describe, expect, it } from "vitest";
import { checkRequest, compatOf, judge, profileOf, runChecks, serialLines } from "./checks";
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
      const compat = compatOf(bundle.lesson);
      const lab = bundle.lesson.layers.guidedLab;
      const solved = await runChecks(
        inlineCppRunner,
        bundle.lesson,
        solutionOf(bundle),
        undefined,
        compat,
        lab.solutionFiles ?? lab.files,
      );
      expect(solved.outcomes.filter((o) => !o.passed).map((o) => o.id)).toEqual([]);
      const starter = await runChecks(
        inlineCppRunner,
        bundle.lesson,
        bundle.starterCode,
        undefined,
        compat,
        lab.files,
      );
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
    expect(checkRequest("arduino-esp32", { ...held, serialInput: "12" }, "x").hardwareInputs).toMatchObject({
      pinLevels: { 4: "LOW" },
      serialInput: "12",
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

  describe("NU 303203 Compat", () => {
    const check = { id: "x", descriptionTh: "x", allowedEvidenceTiers: ["E3" as const], stdin: "", expectedStdout: "hi\n" };
    const manual = '#include <stdio.h>\n#include "conio.h"\nmain() {\n  printf("hi\\n");\n}\n';
    const lesson = {
      workbenchMode: "code-and-memory" as const,
      layers: { guidedLab: { deterministicChecks: [check] } },
    };
    const finding = (severity: "error" | "warning", code: string) => ({ severity, code, message: code, line: 1, column: 1 });
    const result = (...diagnostics: ReturnType<typeof finding>[]) => ({
      ...emptyResult({ executionProfile: "standard-c", sourceCode: "" }),
      stdout: "hi\n",
      diagnostics,
    });

    it("forgives only its own teaching warnings", () => {
      const compat = finding("warning", "nu-compat-conio");
      expect(judge(check, result(compat), "nu-303203")).toMatchObject({ passed: true, actual: "hi\n" });
      for (const blocking of [finding("error", "nu-compat-conio"), finding("warning", "uninitialized"), finding("error", "syntax")]) {
        const outcome = judge(check, result(compat, blocking), "nu-303203");
        expect(outcome.passed, `${blocking.severity} ${blocking.code}`).toBe(false);
        expect(outcome.actual).toContain(blocking.code);
      }
      for (const mode of [undefined, "strict"] as const) expect(judge(check, result(compat), mode).passed).toBe(false);
    });

    it("runs a lab-manual program through the checks, which strict mode still rejects", async () => {
      expect(checkRequest("standard-c", check, "x", "nu-303203").compatMode).toBe("nu-303203");
      expect(checkRequest("standard-c", check, "x")).not.toHaveProperty("compatMode");
      const compat = await runChecks(inlineCppRunner, lesson, manual, undefined, "nu-303203");
      expect(compat.results[0]?.diagnostics.length).toBeGreaterThan(0);
      expect(compat.outcomes[0]?.passed).toBe(true);
      expect((await runChecks(inlineCppRunner, lesson, manual)).outcomes[0]?.passed).toBe(false);
    });

    it("is the dialect of the nu-303203 track alone", () => {
      expect(["nu-303203", "university-c", "iot"].map((trackId) => compatOf({ trackId }))).toEqual(["nu-303203", undefined, undefined]);
    });
  });

  describe("Wave 22 multi-file and networkExpect checks", () => {
    it("forwards files, blynkInputs, and httpRequests in checkRequest and judges networkExpect rules", () => {
      const netCheck = {
        id: "ts-write-loops-1",
        descriptionTh: "ส่ง ThingSpeak",
        allowedEvidenceTiers: ["E3" as const],
        expectedSerialLines: ["OK"],
        expectedPinStates: {},
        blynkInputs: [{ kind: "virtual" as const, pin: 0, value: 1 }],
        httpRequests: [{ method: "GET" as const, path: "/on" }],
        networkExpect: [
          {
            protocol: "thingspeak" as const,
            action: "writeField",
            field: 1,
            status: 200,
            forbidWarning: "thingspeak-rate-limit",
          },
        ],
      };
      const req = checkRequest("arduino-esp32", netCheck, "void setup(){}", undefined, {
        "secrets.h": "#define X 1\n",
      });
      expect(req.files).toEqual({ "secrets.h": "#define X 1\n" });
      expect(req.hardwareInputs?.blynkInputs).toEqual([{ kind: "virtual", pin: 0, value: 1 }]);
      expect(req.hardwareInputs?.httpRequests).toEqual([{ method: "GET", path: "/on" }]);

      const base = { ...emptyResult(req), stdout: "OK\r\n" };
      expect(
        judge(netCheck, {
          ...base,
          networkEvents: [
            { atMs: 0, step: 1, protocol: "thingspeak", action: "writeField", target: "ch:1", field: 1, status: 200 },
          ],
        }).passed,
      ).toBe(true);
      expect(
        judge(netCheck, {
          ...base,
          networkEvents: [
            {
              atMs: 0,
              step: 1,
              protocol: "thingspeak",
              action: "writeField",
              target: "ch:1",
              field: 1,
              status: 200,
              warningCode: "thingspeak-rate-limit",
            },
          ],
        }).passed,
      ).toBe(false);
    });
  });
});
