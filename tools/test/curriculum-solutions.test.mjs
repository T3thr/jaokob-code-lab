// Executable curriculum (DR-W3-003): every lesson.yaml deterministicChecks case runs against the real
// @cp/code-runner tracer, and every IoT pin trace plus circuits/*.diagram.json runs on the real @cp/circuit-sim bench.
// Relative source imports keep tools/package.json and pnpm-lock.yaml untouched.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { CircuitDiagramSchema } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  BENCH_TIER1,
  BENCH_TIER2,
  BENCH_TIER2_ANALOG,
  createEsp32Hal,
  exportBenchDiagram,
  simulateBench,
  solveCircuit,
} from "../../packages/circuit-sim/src/index.ts";
import { runCpp } from "../../packages/code-runner/src/index.ts";
import { REPO_ROOT } from "../lib/docs.mjs";
import { benchScenario } from "../verify/verify-schema.mjs";

const LANG_DIR = join(REPO_ROOT, "content/languages/c-cpp");
const read = (rel) => readFileSync(join(LANG_DIR, rel), "utf8");
const readYaml = (rel) => parse(read(rel));
const CODE_EXT = { "standard-c": "c", "arduino-esp32": "ino" };

/** Syllabus §4.5 currents: I = (3.3 V − 2.0 V) ÷ R, rounded like the bench UI. */
const LED_MA = { 220: 5.91, 330: 3.94 };
/** LAB 6 status LED (hardware map §2): LED + 220 Ω to GND on GPIO 2, next to LED1 and BTN1. */
const STATUS_LED = {
  id: "led-status",
  resistorId: "r-status",
  label: "STATUS",
  gpio: 2,
  ohms: 220,
  color: "yellow",
};
const TIER2_CIRCUIT = "tier2-actuators-lcd.diagram.json";
const TIER1_CIRCUITS = {
  "tier1-led-btn.diagram.json": [BENCH_TIER1.leds[0], STATUS_LED],
  "tier1-4led-shift.diagram.json": BENCH_TIER1.leds.slice(1),
};

const lessons = readYaml("language.yaml").trackIds.flatMap((trackId) => {
  const track = readYaml(`tracks/${trackId}/track.yaml`);
  return track.moduleIds.map((moduleId) => {
    const dir = `tracks/${trackId}/modules/${moduleId}`;
    const lesson = readYaml(`${dir}/lesson.yaml`);
    const lab = lesson.layers.guidedLab;
    return {
      name: `${trackId}/${moduleId}`,
      profile: track.executionProfile,
      warmup: lesson.primmWarmup,
      lab,
      solution: read(`${dir}/solution.${CODE_EXT[track.executionProfile]}`),
      starter: read(`${dir}/${lab.starterCodePath}`),
    };
  });
});
const iotLessons = lessons.filter((lesson) => lesson.profile === "arduino-esp32");
const cLessons = lessons.filter((lesson) => lesson.profile === "standard-c");

const serialLines = (stdout) => {
  const lines = stdout.split("\r\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
};

/** Runs one check the way the Studio will: stdin for standard-c, the id's bench scenario for arduino-esp32. */
function execute(sourceCode, profile, check) {
  return profile === "standard-c"
    ? runCpp({ executionProfile: profile, sourceCode, stdin: check.stdin })
    : runCpp({ executionProfile: profile, sourceCode, hardwareInputs: benchScenario(check.id) });
}

/** What a check compares, as one object: a pass is a deep-equal with expectedOf(). */
function observe(result, profile, check) {
  if (profile === "standard-c") return { diagnostics: result.diagnostics, stdout: result.stdout };
  const pinStates = Object.fromEntries(
    Object.keys(check.expectedPinStates).map((pin) => [
      pin,
      result.pinTelemetry.find((p) => p.pin === Number(pin))?.state ?? "UNTOUCHED",
    ]),
  );
  return {
    diagnostics: result.diagnostics,
    serialLines: serialLines(result.stdout),
    pinStates,
  };
}

function expectedOf(profile, check) {
  return profile === "standard-c"
    ? { diagnostics: [], stdout: check.expectedStdout }
    : {
        diagnostics: [],
        serialLines: check.expectedSerialLines,
        pinStates: check.expectedPinStates,
      };
}

/** The bench a lesson runs on, as the Studio builds it: its tier plus the run's hardware events and ADC levels. */
const benchOptions = (lesson, check, result) => ({
  tier: lesson.lab.benchTier,
  hardwareEvents: result.hardwareEvents ?? [],
  analogLevels: benchScenario(check.id).analogLevels,
});

/** Replays a run's pin commands one at a time on the bench: peak mA per GPIO and every alert seen. */
function benchTrace(pinCommands, { hardwareEvents, ...options }) {
  const peakMa = {};
  const alerts = new Set();
  for (let i = 1; i <= pinCommands.length; i++) {
    // Only the events up to this command, so an early frame never shows a later PWM duty.
    const { step } = pinCommands[i - 1];
    const state = simulateBench(pinCommands.slice(0, i), {
      ...options,
      hardwareEvents:
        i === pinCommands.length ? hardwareEvents : hardwareEvents.filter((e) => e.step <= step),
    });
    for (const pin of state.snapshot.pins) {
      if (pin.currentMa) peakMa[pin.gpio] = Math.max(peakMa[pin.gpio] ?? 0, pin.currentMa);
    }
    for (const alert of state.alerts) alerts.add(`${alert.severity}:${alert.code}:${alert.gpio}`);
  }
  return { peakMa, alerts: [...alerts].sort() };
}

describe("curriculum solutions on @cp/code-runner (E3)", () => {
  it("discovers 14 dual-track lessons: 7 university-c (standard-c) and 7 iot (arduino-esp32)", () => {
    expect(lessons.map((lesson) => lesson.name)).toEqual([
      "university-c/stage-00-binary-ascii-stdio",
      "university-c/stage-01-types-memory-buffer",
      "university-c/stage-02-operators-branching",
      "university-c/stage-03-loops-and-modular-atm",
      "university-c/stage-04-arrays-strings-pointers",
      "university-c/stage-05-heap-recursion-files",
      "university-c/stage-06-linked-list-stack-queue",
      "iot/stage-00-silicon-and-binary",
      "iot/stage-01-types-and-memory",
      "iot/stage-02-operators-and-bitwise",
      "iot/stage-03-control-flow-and-millis",
      "iot/stage-04-struct-tables-callbacks",
      "iot/stage-05-isr-relay-motor",
      "iot/stage-06-adc1-pwm-lcd-serial",
    ]);
  });

  it.each(lessons.map((lesson) => [lesson.name, lesson]))(
    "%s: solution passes every deterministic check with 0 diagnostics",
    (_, lesson) => {
      expect(lesson.lab.deterministicChecks.length).toBeGreaterThan(0);
      for (const check of lesson.lab.deterministicChecks) {
        expect(check.allowedEvidenceTiers).toEqual(["E3"]);
        const result = execute(lesson.solution, lesson.profile, check);
        expect(result.terminatedByGuard, check.id).toBeNull();
        expect(observe(result, lesson.profile, check), check.id).toEqual(
          expectedOf(lesson.profile, check),
        );
      }
    },
  );

  it.each(lessons.map((lesson) => [lesson.name, lesson]))(
    "%s: starter fails at least one solution check",
    (_, lesson) => {
      const verdicts = lesson.lab.deterministicChecks.map((check) =>
        isDeepStrictEqual(
          observe(execute(lesson.starter, lesson.profile, check), lesson.profile, check),
          expectedOf(lesson.profile, check),
        ),
      );
      expect(verdicts).toContain(false);
    },
  );
});

describe("PRIMM warm-ups run on @cp/code-runner (E3)", () => {
  it.each(cLessons.map((lesson) => [lesson.name, lesson]))(
    "%s: the Predict snippet prints exactly its expectedAnswer",
    (_, lesson) => {
      const { code, expectedAnswer } = lesson.warmup.predict;
      const result = runCpp({ executionProfile: "standard-c", sourceCode: code, stdin: "" });
      expect(result.terminatedByGuard).toBeNull();
      expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
      // expectedAnswer is the screen as a learner writes it down: one trailing newline is not part of it.
      expect(result.stdout.replace(/\n$/, "")).toBe(expectedAnswer);
    },
  );

  // A Parsons answer that declares setup() is a whole sketch, so it must also bring its loop() (W3-15).
  const sketchParsons = iotLessons.filter((lesson) =>
    lesson.warmup.parsons?.solutionLines.some((line) => line.startsWith("void setup()")),
  );

  it("finds the whole-sketch Parsons puzzles of iot Stage 0 and Stage 1", () => {
    expect(sketchParsons.map((lesson) => lesson.name)).toEqual([
      "iot/stage-00-silicon-and-binary",
      "iot/stage-01-types-and-memory",
    ]);
  });

  it.each(sketchParsons.map((lesson) => [lesson.name, lesson]))(
    "%s: the assembled Parsons answer is a runnable sketch with 0 diagnostics",
    (_, lesson) => {
      const result = runCpp({
        executionProfile: "arduino-esp32",
        sourceCode: lesson.warmup.parsons.solutionLines.join("\n"),
        hardwareInputs: benchScenario("parsons-loops-1"),
      });
      expect(result.terminatedByGuard).toBeNull();
      expect(result.diagnostics).toEqual([]);
    },
  );
});

describe("IoT solution pin traces on the @cp/circuit-sim Virtual Bench", () => {
  it.each(iotLessons.map((lesson) => [lesson.name, lesson]))(
    "%s: every driven LED draws its syllabus current, with no danger alert",
    (_, lesson) => {
      const benchLeds = BENCH_TIER1.leds.filter((led) =>
        lesson.lab.requiredPins.includes(led.gpio),
      );
      // GPIO 2 is a strapping pin: driving it is a documented caution (lesson §8), never a danger.
      const expectedAlerts = lesson.lab.requiredPins.includes(2) ? ["caution:strapping-pin:2"] : [];
      for (const check of lesson.lab.deterministicChecks) {
        const result = execute(lesson.solution, lesson.profile, check);
        const { peakMa, alerts } = benchTrace(
          result.pinCommands,
          benchOptions(lesson, check, result),
        );
        expect(alerts, check.id).toEqual(expectedAlerts);
        for (const led of benchLeds) {
          expect(peakMa[led.gpio], `${check.id} GPIO ${led.gpio}`).toBe(LED_MA[led.ohms]);
        }
      }
    },
  );
});

describe("Bench Tier 2 actuators, sensors and LCD as the solutions leave them", () => {
  const lessonAt = (name) => iotLessons.find((lesson) => lesson.name === name);
  const tier2After = (lesson, check) => {
    const result = execute(lesson.solution, lesson.profile, check);
    return simulateBench(result.pinCommands, benchOptions(lesson, check, result)).tier2;
  };
  const checkOf = (lesson, prefix) =>
    lesson.lab.deterministicChecks.find((check) => check.id.startsWith(prefix));

  it("only iot Stage 5 and Stage 6 run on Bench Tier 2", () => {
    expect(iotLessons.filter((l) => l.lab.benchTier === 2).map((l) => l.name)).toEqual([
      "iot/stage-05-isr-relay-motor",
      "iot/stage-06-adc1-pwm-lcd-serial",
    ]);
  });

  it.each([
    ["runs-clockwise", true, "cw", 50],
    ["pauses-before-reversing", true, "ccw", 75],
    ["cycle-repeats", true, "cw", 50],
    ["button-stops-everything", false, "coast", 0],
    ["short-glitch-is-ignored", true, "cw", 50],
    ["stop-button-held-at-boot", false, "coast", 0],
  ])("Stage 5 %s: relay energized %s, motor %s at %i%%", (prefix, energized, direction, speed) => {
    const lesson = lessonAt("iot/stage-05-isr-relay-motor");
    const { relay, motor, interrupts } = tier2After(lesson, checkOf(lesson, prefix));
    expect(relay).toEqual({ gpio: BENCH_TIER2.relay.gpio, energized });
    expect(motor).toEqual({ direction, speedPercent: speed });
    expect(interrupts).toEqual([{ gpio: 4, handler: "onPress", mode: "FALLING" }]);
  });

  it("Stage 5: a second BTN1 press restarts the cycle the first one stopped", () => {
    const { solution, profile } = lessonAt("iot/stage-05-isr-relay-motor");
    const tap = (atMs) => [
      { atMs, pin: 4, level: "LOW" },
      { atMs: atMs + 200, pin: 4, level: "HIGH" },
    ];
    const result = runCpp({
      executionProfile: profile,
      sourceCode: solution,
      hardwareInputs: {
        maxLoopIterations: 250,
        loopTickMs: 10,
        pinEvents: [...tap(1000), ...tap(2000)],
      },
    });
    expect(result.diagnostics).toEqual([]);
    expect(serialLines(result.stdout)).toEqual([
      "t=0 START relay=ON",
      "t=0 CW",
      "t=1020 BUTTON STOP relay=OFF",
      "t=2020 START relay=ON",
      "t=2020 CW",
    ]);
  });

  it.each([
    ["mid-scale", "Light  50%", "Fan    50%", 50],
    ["bright-room-fan-off", "Light  91%", "Fan     0%", 0],
    ["dark-room-full-speed", "Light  10%", "Fan   100%", 100],
    ["every-500-ms", "Light  50%", "Fan    25%", 25],
  ])("Stage 6 %s: the LCD and the fan follow POT-1 and the LDR", (prefix, top, bottom, speed) => {
    const lesson = lessonAt("iot/stage-06-adc1-pwm-lcd-serial");
    const { lcds, motor, i2cAcks } = tier2After(lesson, checkOf(lesson, prefix));
    expect(lcds).toEqual([
      {
        address: 0x27,
        columns: 16,
        rows: 2,
        backlight: true,
        lines: [top.padEnd(16), bottom.padEnd(16)],
      },
    ]);
    expect(i2cAcks).toEqual([0x27]);
    expect(motor.speedPercent).toBe(speed);
    expect(motor.direction).toBe(speed === 0 ? "coast" : "cw");
  });
});

describe("tracks/iot/circuits/*.diagram.json", () => {
  const circuitsDir = join(LANG_DIR, "tracks/iot/circuits");
  const readDiagram = (file) =>
    CircuitDiagramSchema.parse(JSON.parse(readFileSync(join(circuitsDir, file), "utf8")));

  it("ships exactly the diagrams the IoT lessons reference, each on its own bench tier", () => {
    const files = [...Object.keys(TIER1_CIRCUITS), TIER2_CIRCUIT].sort();
    expect(readdirSync(circuitsDir).sort()).toEqual(files);
    const fileOf = (lesson) => lesson.lab.diagramPath.split("/").at(-1);
    expect([...new Set(iotLessons.map(fileOf))].sort()).toEqual(files);
    for (const lesson of iotLessons) {
      expect(fileOf(lesson) === TIER2_CIRCUIT, lesson.name).toBe(lesson.lab.benchTier === 2);
    }
  });

  it(`${TIER2_CIRCUIT}: matches the Tier 2 exporter, wires every Tier 2 pin and raises 0 safety alerts`, () => {
    const diagram = readDiagram(TIER2_CIRCUIT);
    expect(diagram).toEqual(exportBenchDiagram({ tier: 2 }));
    const wired = new Set(diagram.connections.flat());
    for (const gpio of [4, 16, 17, 18, 19, 21, 22, 34, 35]) {
      expect(wired.has(`esp:${gpio}`), `GPIO ${gpio}`).toBe(true);
    }
    expect(diagram.parts.find((part) => part.type === "cp-opto-relay")?.attrs).toMatchObject({
      flybackDiode: "1N4007",
      trigger: "low",
    });
    for (const buttonPressed of [false, true]) {
      const options = { tier: 2, analogLevels: BENCH_TIER2_ANALOG, diagram, buttonPressed };
      expect(simulateBench([], options).alerts).toEqual([]);
    }
  });

  it.each(Object.entries(TIER1_CIRCUITS))(
    "%s: matches the 1-click exporter, draws 5.91 / 3.94 mA and raises 0 safety alerts",
    (file, leds) => {
      const diagram = readDiagram(file);
      // Same data the simulator's own exporter produces for this subset of the bench (BTN1 on GPIO 4 included).
      expect(diagram).toEqual(exportBenchDiagram({ leds }));

      const drive = [
        ...leds.flatMap((led) => [
          { op: "pinMode", pin: led.gpio, mode: "OUTPUT", atMs: 0 },
          { op: "digitalWrite", pin: led.gpio, level: "HIGH", atMs: 0 },
        ]),
        { op: "pinMode", pin: BENCH_TIER1.button.gpio, mode: "INPUT_PULLUP", atMs: 0 },
      ];
      // The bench models GPIO 23/26/27/25/33 + BTN1; GPIO 2 (a strapping pin) is solved on the file below.
      const benchDrive = drive.filter((command) => command.pin !== STATUS_LED.gpio);
      for (const buttonPressed of [false, true]) {
        const bench = simulateBench(benchDrive, { buttonPressed });
        expect(bench.alerts).toEqual([]);
        for (const led of leds.filter((l) => l.gpio !== STATUS_LED.gpio)) {
          expect(bench.snapshot.pins.find((p) => p.gpio === led.gpio)?.currentMa).toBe(
            LED_MA[led.ohms],
          );
        }
        const button = bench.snapshot.pins.find((p) => p.gpio === BENCH_TIER1.button.gpio);
        expect(button).toMatchObject({ mode: "INPUT_PULLUP", volts: buttonPressed ? 0 : 3.3 });
      }

      // DC solve of the committed file itself, every LED driven HIGH, button idle and pressed.
      const hal = createEsp32Hal();
      const halAlerts = hal.applyCommands(drive).map((a) => `${a.severity}:${a.code}:${a.gpio}`);
      expect(halAlerts).toEqual(
        leds.some((led) => led.gpio === STATUS_LED.gpio) ? ["caution:strapping-pin:2"] : [],
      );
      for (const pressed of [new Set(), new Set([BENCH_TIER1.button.id])]) {
        const { branches, alerts } = solveCircuit(diagram, hal.pins(), pressed);
        expect(alerts).toEqual([]);
        expect(
          branches.map((b) => [b.gpio, b.resistanceOhms, Number(b.currentMa?.toFixed(2))]),
        ).toEqual(leds.map((led) => [led.gpio, led.ohms, LED_MA[led.ohms]]));
      }
    },
  );
});
