// Executable curriculum (DR-W3-003): every lesson.yaml deterministicChecks case runs against the real
// @cp/code-runner tracer, and every circuit lesson's pin trace plus circuits/*.diagram.json runs on the real @cp/circuit-sim bench.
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
    // The lesson picks the runner, so a hybrid track can mix both.
    const profile = lesson.workbenchMode === "code-and-circuit" ? "arduino-esp32" : "standard-c";
    const compatMode = trackId === "nu-303203" ? "nu-303203" : undefined;
    const codeOf = (exercise, kind) =>
      exercise[`${kind}Code`] ?? read(`${dir}/${exercise[`${kind}CodePath`]}`);
    return {
      name: `${trackId}/${moduleId}`,
      trackId,
      profile,
      compatMode,
      exercises: (lesson.exercises ?? [])
        .filter((exercise) => exercise.deterministicChecks)
        .map((exercise) => ({
          name: `${trackId}/${moduleId}#${exercise.id}`,
          kind: exercise.kind,
          profile,
          // As the Workbench does it: a nu-lab exercise speaks the manual's dialect on every track.
          compatMode: exercise.kind === "nu-lab" ? "nu-303203" : compatMode,
          checks: exercise.deterministicChecks,
          lab,
          starter: codeOf(exercise, "starter"),
          solution: codeOf(exercise, "solution"),
        })),
      warmup: lesson.primmWarmup,
      lab,
      solution: read(`${dir}/solution.${CODE_EXT[profile]}`),
      starter: read(`${dir}/${lab.starterCodePath}`),
    };
  });
});
const circuitLessons = lessons.filter((lesson) => lesson.profile === "arduino-esp32");
const iotTrackLessons = circuitLessons.filter((lesson) => lesson.trackId === "iot");
const nuCircuitLessons = circuitLessons.filter((lesson) => lesson.trackId === "nu-303203");
const cLessons = lessons.filter((lesson) => lesson.profile === "standard-c");
const exercises = lessons.flatMap((lesson) => lesson.exercises);

const serialLines = (stdout) => {
  const lines = stdout.split("\r\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
};

/** The run a circuit check describes: its id's bench scenario plus the bytes waiting on the Serial port. */
const hardwareInputs = (check) => ({ ...benchScenario(check.id), serialInput: check.serialInput });

/** Runs one check the way the Studio will: stdin for standard-c, hardwareInputs() for arduino-esp32. */
function execute(sourceCode, profile, check, compatMode) {
  const request = { executionProfile: profile, sourceCode, compatMode };
  return profile === "standard-c"
    ? runCpp({ ...request, stdin: check.stdin })
    : runCpp({ ...request, hardwareInputs: hardwareInputs(check) });
}

/** What a check compares, as one object: a pass is a deep-equal with expectedOf(). */
function observe(result, profile, check, compatMode) {
  // Compat forgives its own teaching warnings and nothing else, as judge() does in apps/web/lib/checks.ts.
  const diagnostics = result.diagnostics.filter(
    (d) => !(compatMode && d.severity === "warning" && d.code.startsWith("nu-compat-")),
  );
  if (profile === "standard-c") return { diagnostics, stdout: result.stdout };
  const pinStates = Object.fromEntries(
    Object.keys(check.expectedPinStates).map((pin) => [
      pin,
      result.pinTelemetry.find((p) => p.pin === Number(pin))?.state ?? "UNTOUCHED",
    ]),
  );
  return {
    diagnostics,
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

/** Every check must pass, inside the step and loop guards. */
function expectSolved({ solution, profile, compatMode }, checks) {
  for (const check of checks) {
    expect(check.allowedEvidenceTiers).toEqual(["E3"]);
    const result = execute(solution, profile, check, compatMode);
    expect(result.terminatedByGuard, check.id).toBeNull();
    expect(observe(result, profile, check, compatMode), check.id).toEqual(
      expectedOf(profile, check),
    );
  }
}

/** One verdict per check of the untouched starter. */
const starterVerdicts = ({ starter, profile, compatMode }, checks) =>
  checks.map((check) =>
    isDeepStrictEqual(
      observe(execute(starter, profile, check, compatMode), profile, check, compatMode),
      expectedOf(profile, check),
    ),
  );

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
  it("discovers 23 lessons on 3 tracks: 7 university-c, 7 iot and 9 nu-303203", () => {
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
      "nu-303203/stage-00-c-foundations-ascii",
      "nu-303203/stage-01-lab01-stdio-atm",
      "nu-303203/stage-02-lab02-conditions-grade",
      "nu-303203/stage-03-lab03-loops-ascii-break",
      "nu-303203/stage-04-lab04-functions-modules",
      "nu-303203/stage-05-iot-mcu-ohm-pinmap",
      "nu-303203/stage-06-lab05-relay-serial",
      "nu-303203/stage-07-lab06-l298n-motor-pwm-lcd",
      "nu-303203/stage-08-lab07-ldr-adc-lux-lcd",
    ]);
  });

  it.each(lessons.map((lesson) => [lesson.name, lesson]))(
    "%s: solution passes every deterministic check with 0 diagnostics",
    (_, lesson) => {
      expect(lesson.lab.deterministicChecks.length).toBeGreaterThan(0);
      expectSolved(lesson, lesson.lab.deterministicChecks);
    },
  );

  it.each(lessons.map((lesson) => [lesson.name, lesson]))(
    "%s: starter fails at least one solution check",
    (_, lesson) => {
      expect(starterVerdicts(lesson, lesson.lab.deterministicChecks)).toContain(false);
    },
  );
});

describe("exercises[] on @cp/code-runner (E3)", () => {
  it("gives every lesson 4 to 8 runnable exercises (Contract v2, rule 2)", () => {
    expect(lessons).toHaveLength(9 + 7 + 7);
    for (const { name, exercises: own } of lessons) {
      expect(own.length, name).toBeGreaterThanOrEqual(4);
      expect(own.length, name).toBeLessThanOrEqual(8);
    }
  });

  it.each(exercises.map((exercise) => [exercise.name, exercise]))(
    "%s: solution passes every check",
    (_, exercise) => expectSolved(exercise, exercise.checks),
  );

  it.each(exercises.filter((e) => e.kind !== "example").map((exercise) => [exercise.name, exercise]))(
    "%s: starter fails at least one check",
    (_, exercise) => expect(starterVerdicts(exercise, exercise.checks)).toContain(false),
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

  // The lab-manual sketches predict through Serial, in the manual's dialect.
  it.each(nuCircuitLessons.map((lesson) => [lesson.name, lesson]))(
    "%s: the Predict sketch prints exactly its expectedAnswer",
    (_, lesson) => {
      const { code, expectedAnswer } = lesson.warmup.predict;
      const check = { id: "predict-loops-1", expectedPinStates: {} };
      const result = execute(code, lesson.profile, check, lesson.compatMode);
      const { diagnostics, serialLines: lines } = observe(result, lesson.profile, check, lesson.compatMode);
      expect(diagnostics).toEqual([]);
      expect(lines.join("\n")).toBe(expectedAnswer);
    },
  );

  // A Parsons answer that declares setup() is a whole sketch, so it must also bring its loop() (W3-15).
  const sketchParsons = iotTrackLessons.filter((lesson) =>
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
  it.each(iotTrackLessons.map((lesson) => [lesson.name, lesson]))(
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
  const lessonAt = (name) => iotTrackLessons.find((lesson) => lesson.name === name);
  const tier2After = (lesson, check) => {
    const result = execute(lesson.solution, lesson.profile, check);
    return simulateBench(result.pinCommands, benchOptions(lesson, check, result)).tier2;
  };
  const checkOf = (lesson, prefix) =>
    lesson.lab.deterministicChecks.find((check) => check.id.startsWith(prefix));

  it("only iot Stage 5 and Stage 6 run on Bench Tier 2", () => {
    expect(iotTrackLessons.filter((l) => l.lab.benchTier === 2).map((l) => l.name)).toEqual([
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

describe("NU 303203 dual-board sketches on Bench Tier 2 (FR-P26-SCH-001)", () => {
  it("A0 follows POT-1 at 10 bits, analogWrite spins the L298N and the LCD answers", () => {
    const { in1, in2, ena } = BENCH_TIER2.motor;
    const result = runCpp({
      executionProfile: "arduino-esp32",
      compatMode: "nu-303203",
      hardwareInputs: { maxLoopIterations: 1, analogLevels: BENCH_TIER2_ANALOG },
      sourceCode: `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 20, 4);
void setup() {
  pinMode(${in1}, OUTPUT);
  pinMode(${in2}, OUTPUT);
  pinMode(${ena}, OUTPUT);
  lcd.begin();
  lcd.backlight();
  digitalWrite(${in1}, HIGH);
  digitalWrite(${in2}, LOW);
}
void loop() {
  int raw = analogRead(A0);
  analogWrite(${ena}, raw);
  lcd.setCursor(0, 3);
  lcd.print(raw);
}
`,
    });
    expect(result.diagnostics.map((d) => d.code)).toEqual([
      "nu-compat-pin-alias",
      "nu-compat-adc10",
      "nu-compat-analog-write",
    ]);
    const { motor, lcds } = simulateBench(result.pinCommands, {
      tier: 2,
      hardwareEvents: result.hardwareEvents,
      analogLevels: BENCH_TIER2_ANALOG,
    }).tier2;
    expect(motor).toEqual({ direction: "cw", speedPercent: 50 });
    expect(lcds[0]).toMatchObject({ columns: 20, rows: 4, backlight: true });
    expect(lcds[0].lines[3]).toBe("512".padEnd(20));
  });
});

describe("nu-303203 Stage 5 to 8 on the Virtual Bench (FR-P26-NU-002)", () => {
  const TIERS = [1, 2, 2, 2];
  const STRAPPING = [0, 2, 12, 15];
  const benchAfter = ({ lab, solution, profile, compatMode }, check) => {
    const result = execute(solution, profile, check, compatMode);
    return simulateBench(result.pinCommands, benchOptions({ lab }, check, result)).tier2;
  };
  const lessonAt = (stage) => nuCircuitLessons.find((lesson) => lesson.name.includes(`/stage-0${stage}-`));
  const exerciseAt = (id) => nuCircuitLessons.flatMap((l) => l.exercises).find((e) => e.name.endsWith(`#${id}`));
  const checkOf = (checks, prefix) => checks.find((check) => check.id.startsWith(prefix));

  it("starts on Bench Tier 1, then moves to Tier 2, on the diagrams the IoT track already ships", () => {
    expect(nuCircuitLessons.map((lesson) => lesson.lab.benchTier)).toEqual(TIERS);
    for (const { name, lab } of nuCircuitLessons) {
      expect(lab.diagramPath.split("/").at(-1), name).toBe(
        lab.benchTier === 1 ? "tier1-led-btn.diagram.json" : TIER2_CIRCUIT,
      );
      // The labs stay off the strapping pins the manual's D3, D4 and D6 would land on.
      expect(lab.requiredPins.filter((gpio) => STRAPPING.includes(gpio)), name).toEqual([]);
    }
  });

  it.each(nuCircuitLessons.map((lesson) => [lesson.name, lesson]))(
    "%s: the lab and every exercise raise no danger, and each lit LED draws its syllabus current",
    (_, lesson) => {
      const runs = [
        { ...lesson, checks: lesson.lab.deterministicChecks, labPins: true },
        ...lesson.exercises,
      ];
      const lit = new Set();
      for (const run of runs) {
        for (const check of run.checks) {
          const result = execute(run.solution, run.profile, check, run.compatMode);
          const { peakMa, alerts } = benchTrace(result.pinCommands, benchOptions(run, check, result));
          const strapped = result.pinCommands.map((c) => c.pin).filter((pin) => STRAPPING.includes(pin));
          expect(alerts, check.id).toEqual(
            [...new Set(strapped)].map((pin) => `caution:strapping-pin:${pin}`).sort(),
          );
          if (run.labPins) expect(alerts, check.id).toEqual([]);
          const drivenHigh = new Set(
            result.pinCommands.filter((c) => c.level === "HIGH").map((c) => c.pin),
          );
          for (const led of BENCH_TIER1.leds.filter((l) => drivenHigh.has(l.gpio))) {
            expect(peakMa[led.gpio], `${check.id} GPIO ${led.gpio}`).toBe(LED_MA[led.ohms]);
            lit.add(led.gpio);
          }
        }
      }
      // Stage 5 lights the whole Tier 1 row; Stage 8 borrows LED2 for the second relay.
      const expected = { "stage-05": [23, 25, 26, 27, 33], "stage-08": [26] };
      expect([...lit].sort()).toEqual(expected[lesson.name.split("/")[1].slice(0, 8)] ?? []);
    },
  );

  it.each([
    ["switch-one", true],
    ["nobody-types", false],
    ["both-switches", false],
    ["enter-after-every-key", true],
    ["wrong-key", true],
  ])("Stage 6 %s: relay energized %s", (prefix, energized) => {
    const lesson = lessonAt(6);
    const { relay } = benchAfter(lesson, checkOf(lesson.lab.deterministicChecks, prefix));
    expect(relay).toEqual({ gpio: BENCH_TIER2.relay.gpio, energized });
  });

  it("Stage 7: the motor ramps to full speed both ways, rests in between, and the LCD keeps four clean rows", () => {
    const lesson = lessonAt(7);
    const check = checkOf(lesson.lab.deterministicChecks, "one-full-cycle");
    const result = execute(lesson.solution, lesson.profile, check, lesson.compatMode);
    // The bench at one moment of the run, as a learner watching it would see it.
    const at = (ms) =>
      simulateBench(result.pinCommands.filter((c) => c.atMs <= ms), {
        tier: 2,
        hardwareEvents: result.hardwareEvents.filter((e) => e.atMs <= ms),
      }).tier2;
    expect(at(1050).motor).toEqual({ direction: "cw", speedPercent: 100 });
    expect(at(2400).motor.speedPercent).toBe(0);
    expect(at(3750).motor).toEqual({ direction: "ccw", speedPercent: 100 });
    const rows = (ms) => at(ms).lcds[0].lines.map((line) => line.trimEnd());
    expect(rows(3750)).toEqual([
      "::: Motor Status :::",
      "PWM Range = 1023",
      "DutyCycle = 100%",
      "Direction = CCW",
    ]);
    expect(rows(5400)).toEqual([
      "::: Motor Status :::",
      "PWM Range = 0",
      "DutyCycle = 0%",
      "Direction = STOP",
    ]);
  });

  it.each([
    ["esp32-direction", "ends-counterclockwise", "ccw", 100],
    ["pwm-ledc", "full-then-half", "cw", 50],
    ["end-2-keyboard", "key-one", "cw", 100],
    ["end-2-keyboard", "key-two", "ccw", 100],
    ["speed-keys", "stops-at-one-hundred", "cw", 80],
    ["speed-keys", "zero-stops-at-once", "coast", 0],
  ])("Stage 7 %s (%s): motor %s at %i%%", (id, prefix, direction, speedPercent) => {
    const exercise = exerciseAt(id);
    expect(benchAfter(exercise, checkOf(exercise.checks, prefix)).motor).toEqual({ direction, speedPercent });
  });

  it.each([
    ["the-manuals-example", false, "Volt     = 2.61", "Raw ADC  = 3242", "Lux = 2       -- --"],
    ["evening-room", true, "Volt     = 0.97", "Raw ADC  = 1200", "Lux = 47      R1 --"],
    ["near-the-window", false, "Volt     = 0.64", "Raw ADC  = 800", "Lux = 167     -- R2"],
    ["bright-room", true, "Volt     = 0.32", "Raw ADC  = 400", "Lux = 1486    R1 R2"],
    ["torch-on-the-sensor", true, "Volt     = 0.00", "Raw ADC  = 0", "Lux = over    R1 R2"],
  ])("Stage 8 %s: relay 1 energized %s, and the LCD shows volts, raw count and lux", (prefix, energized, ...rows) => {
    const lesson = lessonAt(8);
    const { relay, lcds } = benchAfter(lesson, checkOf(lesson.lab.deterministicChecks, prefix));
    expect(relay.energized).toBe(energized);
    expect(lcds).toHaveLength(1);
    expect(lcds[0]).toMatchObject({ columns: 20, rows: 4, backlight: true });
    expect(lcds[0].lines.map((line) => line.trimEnd())).toEqual(["::: LDR Status :::", ...rows]);
  });

  it.each([
    ["lab06-3-lcd", "five-levels", ["::: Motor Status :::", "PWM Range = 1023", "%Duty Cycle = 100", "Direction = CW"]],
    ["lab07-2-lcd", "the-manuals-example", ["::: LDR Status :::", "Analog Volt = 2.61", "Raw ADC     = 810", "Illuminance = 2.04"]],
    ["lab07-2-lcd", "zero-volts", ["::: LDR Status :::", "Analog Volt = 0.01", "Raw ADC     = 0", "Illuminance = over"]],
    ["speed-keys", "stops-at-one-hundred", ["Speed 80%", ""]],
  ])("%s (%s): the last screen stays on the LCD", (id, prefix, rows) => {
    const exercise = exerciseAt(id);
    const { lcds } = benchAfter(exercise, checkOf(exercise.checks, prefix));
    expect(lcds[0].lines.map((line) => line.trimEnd())).toEqual(rows);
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
    expect([...new Set(iotTrackLessons.map(fileOf))].sort()).toEqual(files);
    for (const lesson of iotTrackLessons) {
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
