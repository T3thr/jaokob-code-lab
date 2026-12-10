import { describe, expect, it } from "vitest";
import type { HardwareInputs, RunResult } from "../core/port.ts";
import { runCpp } from "./run.ts";

const sketch = (sourceCode: string, hardwareInputs: HardwareInputs = {}) =>
  runCpp({ executionProfile: "arduino-esp32", sourceCode, hardwareInputs });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const lines = (r: RunResult) => r.stdout.split("\r\n").slice(0, -1);

describe("setup() and bounded loop() on a virtual clock", () => {
  const blink = `#define LED_PIN 23

void setup() {
  pinMode(LED_PIN, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(4, INPUT_PULLUP);
  Serial.begin(115200);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
`;

  it("emits timed PinCommands and final pin telemetry", () => {
    const r = sketch(blink, { maxLoopIterations: 2 });
    expect(errors(r)).toEqual([]);
    expect(
      r.pinCommands.map(({ op, pin, atMs, ...rest }) => [
        op,
        pin,
        atMs,
        "mode" in rest ? rest.mode : rest.level,
      ]),
    ).toEqual([
      ["pinMode", 23, 0, "OUTPUT"],
      ["pinMode", 2, 0, "OUTPUT"],
      ["pinMode", 4, 0, "INPUT_PULLUP"],
      ["digitalWrite", 23, 0, "HIGH"],
      ["digitalWrite", 23, 500, "LOW"],
      ["digitalWrite", 23, 1001, "HIGH"],
      ["digitalWrite", 23, 1501, "LOW"],
    ]);
    expect(r.pinTelemetry).toEqual([
      { pin: 2, mode: "OUTPUT", level: "LOW", state: "LOW" },
      { pin: 4, mode: "INPUT_PULLUP", level: "HIGH", state: "INPUT_PULLUP" },
      { pin: 23, mode: "OUTPUT", level: "LOW", state: "LOW" },
    ]);
    expect(r.steps.at(-1)).toMatchObject({ event: "end", clockMs: 2002 });
  });

  it("ties every PinCommand to the step that issued it", () => {
    const r = sketch(blink, { maxLoopIterations: 1 });
    for (const command of r.pinCommands) {
      expect(r.steps[command.step]?.function).toBe(command.op === "pinMode" ? "setup" : "loop");
    }
  });
});

describe("INPUT_PULLUP button on GPIO 4 (Active-Low)", () => {
  const button = `const int BUTTON_PIN = 4;
const int LED_PIN = 23;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  bool pressed = !digitalRead(BUTTON_PIN);
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
  Serial.println(pressed);
  delay(100);
}
`;

  it("reads HIGH while released and LOW while pressed to GND", () => {
    const r = sketch(button, {
      maxLoopIterations: 6,
      pinEvents: [
        { atMs: 200, pin: 4, level: "LOW" },
        { atMs: 400, pin: 4, level: "HIGH" },
      ],
    });
    expect(errors(r)).toEqual([]);
    expect(lines(r)).toEqual(["0", "0", "1", "1", "0", "0"]);
    expect(r.pinCommands.filter((p) => p.op === "digitalWrite").map((p) => p.level)).toEqual([
      "LOW",
      "LOW",
      "HIGH",
      "HIGH",
      "LOW",
      "LOW",
    ]);
  });

  it("holds the button down from reset with pinLevels", () => {
    const r = sketch(button, { maxLoopIterations: 1, pinLevels: { 4: "LOW" } });
    expect(lines(r)).toEqual(["1"]);
    expect(r.pinTelemetry.find((p) => p.pin === 4)).toEqual({
      pin: 4,
      mode: "INPUT_PULLUP",
      level: "LOW",
      state: "INPUT_PULLUP",
    });
  });

  it("warns that a plain INPUT with nothing attached floats", () => {
    const r = sketch(
      `void setup() { pinMode(4, INPUT); Serial.begin(115200); }\nvoid loop() { Serial.println(digitalRead(4)); }`,
      { maxLoopIterations: 1 },
    );
    expect(r.diagnostics).toEqual([
      expect.objectContaining({ severity: "warning", code: "floating-input", line: 2 }),
    ]);
  });
});

describe("millis() rollover after 49.7 days", () => {
  const ticker = (condition: string) => `unsigned long nextTick;

void setup() {
  Serial.begin(115200);
  nextTick = millis() + 1000;
}

void loop() {
  if (${condition}) {
    Serial.println(millis());
    nextTick += 1000;
  }
  delay(250);
}
`;
  const run = (condition: string) =>
    lines(sketch(ticker(condition), { startMillis: 2 ** 32 - 1500, maxLoopIterations: 20 })).map(
      Number,
    );
  const gaps = (ticks: number[]) =>
    ticks.slice(1).map((t, i) => (t - (ticks[i] ?? 0) + 2 ** 32) % 2 ** 32);

  it("keeps a 1 s cadence across the wrap with (long)(millis() - nextTick) >= 0", () => {
    const ticks = run("(long)(millis() - nextTick) >= 0");
    expect(ticks.some((t) => t < 2 ** 31)).toBe(true);
    expect(ticks.some((t) => t > 2 ** 31)).toBe(true);
    expect(gaps(ticks).every((g) => g >= 1000 && g < 1300)).toBe(true);
  });

  it("bursts when the naive millis() >= nextTick compares across the wrap", () => {
    expect(gaps(run("millis() >= nextTick")).some((g) => g < 1000)).toBe(true);
  });
});

describe("Serial and Arduino typing", () => {
  it("prints like Arduino Print: floats to 2 places, chars as text, bases, \\r\\n", () => {
    const r = sketch(
      `void setup() {
  Serial.begin(115200);
  Serial.print("V=");
  Serial.println(3.3 * 220 / 330);
  Serial.println('A');
  Serial.println(sizeof('A'));
  Serial.println(10, BIN);
  Serial.println(255, HEX);
  Serial.printf("%d mA\\n", 6);
  uint8_t level = 200;
  Serial.println(level);
}
void loop() {}`,
      { maxLoopIterations: 1 },
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("V=2.20\r\nA\r\n1\r\n1010\r\nFF\r\n6 mA\n200\r\n");
  });

  it("drops output printed before Serial.begin() with a warning", () => {
    const r = sketch(
      `void setup() { Serial.println("lost"); Serial.begin(115200); Serial.println("ok"); }\nvoid loop() {}`,
      { maxLoopIterations: 1 },
    );
    expect(r.stdout).toBe("ok\r\n");
    expect(r.diagnostics).toEqual([expect.objectContaining({ code: "serial-not-begun", line: 1 })]);
  });

  it("lets loop() call helpers defined later (the Arduino builder adds prototypes)", () => {
    const r = sketch(
      `void setup() { Serial.begin(9600); }\nvoid loop() { Serial.println(twice(21)); }\nint twice(int x) { return x * 2; }`,
      { maxLoopIterations: 1 },
    );
    expect(r.stdout).toBe("42\r\n");
  });

  it("rejects a sketch without loop() and stdio calls", () => {
    expect(errors(sketch("void setup() {}"))[0]).toMatchObject({ code: "missing-entry" });
    expect(errors(sketch('void setup() { printf("x"); }\nvoid loop() {}'))[0]).toMatchObject({
      code: "wrong-profile",
      line: 1,
    });
  });

  it("stops a blocking while loop inside loop() with maxSteps", () => {
    const r = sketch(
      `void setup() { pinMode(4, INPUT_PULLUP); }\nvoid loop() {\n  while (digitalRead(4) == HIGH) {}\n}`,
      { maxSteps: 300 },
    );
    expect(r.terminatedByGuard).toBe("maxSteps");
    expect(errors(r)[0]).toMatchObject({ code: "max-steps", line: 3 });
  });
});
