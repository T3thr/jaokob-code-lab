// Arduino-ESP32 core 3.x Tier 2 APIs (FR-P2-RUN-001) and the hardwareEvents they record for Wave 6.
import { describe, expect, it } from "vitest";
import type { HardwareInputs, RunResult } from "../core/port.ts";
import { runCpp } from "./run.ts";

const sketch = (sourceCode: string, hardwareInputs: HardwareInputs = {}) =>
  runCpp({
    executionProfile: "arduino-esp32",
    sourceCode,
    hardwareInputs: { maxLoopIterations: 1, ...hardwareInputs },
  });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const warnings = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "warning");
const lines = (r: RunResult) => r.stdout.split("\r\n").slice(0, -1);
const events = (r: RunResult) => (r.hardwareEvents ?? []).map(({ atMs, step, ...rest }) => rest);

describe("LEDC PWM with ledcAttach / ledcWrite", () => {
  it("records attach and write events in time order", () => {
    const r = sketch(`void setup() {
  ledcAttach(18, 5000, 12);
}
void loop() {
  ledcWrite(18, 2048);
  delay(10);
  ledcWrite(18, 4095);
}
`);
    expect(r.diagnostics).toEqual([]);
    expect(events(r)).toEqual([
      { device: "ledc", op: "attach", pin: 18, frequency: 5000, resolutionBits: 12 },
      { device: "ledc", op: "write", pin: 18, duty: 2048 },
      { device: "ledc", op: "write", pin: 18, duty: 4095 },
    ]);
    expect(r.hardwareEvents?.map((e) => e.atMs)).toEqual([0, 0, 10]);
    // PWM is not a PinCommand, so the HalPinCommand stream stays pinMode/digitalWrite only.
    expect(r.pinCommands).toEqual([]);
  });

  it("warns on ledcWrite before ledcAttach and on impossible configurations", () => {
    const r = sketch(`void setup() {
  ledcWrite(18, 10);
  ledcAttach(34, 5000, 8);
  ledcAttach(19, 5000, 14);
}
void loop() {}
`);
    expect(warnings(r).map((d) => [d.code, d.line])).toEqual([
      ["ledc-not-attached", 2],
      ["ledc-pin", 3],
      ["ledc-config", 4],
    ]);
  });

  it("rejects the core 2.x ledcSetup / ledcAttachPin API that core 3.x removed", () => {
    const r = sketch(`void setup() {
  ledcSetup(0, 5000, 8);
  ledcAttachPin(18, 0);
}
void loop() {}
`);
    expect(errors(r).map((d) => [d.code, d.line])).toEqual([
      ["removed-api", 2],
      ["removed-api", 3],
    ]);
    expect(errors(r)[0]?.message).toContain("ledcAttach(pin, frequency, resolution)");
  });
});

describe("analogRead, map and constrain", () => {
  const pot = `void setup() {
  Serial.begin(115200);
}
void loop() {
  int raw = analogRead(34);
  long percent = map(raw, 0, 4095, 0, 100);
  Serial.println(percent);
  Serial.println(constrain(raw, 1000, 3000));
  Serial.println(constrain(1.5, 0.0, 1.0));
}
`;

  it("reads the 12-bit level a scenario puts on an ADC1 pin", () => {
    const r = sketch(pot, { analogLevels: { 34: 2048 } });
    expect(r.diagnostics).toEqual([]);
    expect(lines(r)).toEqual(["50", "2048", "1.00"]);
    expect(lines(sketch(pot, { analogLevels: { 34: 9999 } }))).toEqual(["100", "3000", "1.00"]);
  });

  it("warns on a floating ADC pin and on a pin with no ADC", () => {
    const r = sketch(`void setup() {}
void loop() {
  int a = analogRead(34);
  int b = analogRead(23);
}
`);
    expect(warnings(r).map((d) => [d.code, d.line])).toEqual([
      ["floating-adc", 3],
      ["not-adc-pin", 4],
    ]);
  });

  it("returns -1 from map() over an empty input range like core 3.x", () => {
    const r = sketch(`void setup() {
  Serial.begin(115200);
  Serial.println(map(5, 3, 3, 0, 100));
}
void loop() {}
`);
    expect(lines(r)).toEqual(["-1"]);
    expect(warnings(r)).toEqual([expect.objectContaining({ code: "map-range", line: 3 })]);
  });
});

describe("attachInterrupt with an IRAM_ATTR handler", () => {
  it("accepts IRAM_ATTR and volatile and records the handler and edge", () => {
    const r = sketch(`volatile int presses = 0;
void IRAM_ATTR onPress() {
  presses++;
}
void setup() {
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);
}
void loop() {}
`);
    expect(r.diagnostics).toEqual([]);
    expect(events(r)).toEqual([
      { device: "interrupt", op: "attach", pin: 4, handler: "onPress", mode: "FALLING" },
    ]);
  });
});

describe("Serial input", () => {
  it("Serial.available() and Serial.read() drain serialInput byte by byte", () => {
    const r = sketch(
      `void setup() {
  Serial.begin(115200);
}
void loop() {
  while (Serial.available() > 0) {
    char c = Serial.read();
    Serial.println(c);
  }
  Serial.println(Serial.read());
}
`,
      { serialInput: "15" },
    );
    expect(r.diagnostics).toEqual([]);
    expect(lines(r)).toEqual(["1", "5", "-1"]);
  });
});

describe("I2C: Wire and LiquidCrystal_I2C", () => {
  const lcd = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  Wire.begin();
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 1);
  lcd.print("Duty ");
  lcd.print(42);
  Wire.beginTransmission(0x27);
  Wire.write(0x08);
  byte found = Wire.endTransmission();
  Wire.beginTransmission(0x3F);
  Serial.begin(115200);
  Serial.println(found);
  Serial.println(Wire.endTransmission());
}
void loop() {}
`;

  it("records LCD text and cursor moves, and ACKs only the declared address", () => {
    const r = sketch(lcd.replace("byte found", "uint8_t found"));
    expect(r.diagnostics).toEqual([]);
    expect(events(r)).toEqual([
      { device: "wire", op: "begin" },
      { device: "lcd", op: "init", address: 0x27 },
      { device: "lcd", op: "backlight", address: 0x27 },
      { device: "lcd", op: "setCursor", address: 0x27, column: 0, row: 1 },
      { device: "lcd", op: "print", address: 0x27, text: "Duty " },
      { device: "lcd", op: "print", address: 0x27, text: "42" },
      { device: "wire", op: "beginTransmission", address: 0x27 },
      { device: "wire", op: "write", value: 8 },
      { device: "wire", op: "endTransmission", status: 0 },
      { device: "wire", op: "beginTransmission", address: 0x3f },
      { device: "wire", op: "endTransmission", status: 2 },
    ]);
    expect(lines(r)).toEqual(["0", "2"]);
  });

  it("needs the headers, a known method and init() before print()", () => {
    const missing = sketch(
      "LiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  Wire.begin();\n}\nvoid loop() {}\n",
    );
    expect(errors(missing).map((d) => [d.code, d.line])).toEqual([
      ["unknown-type", 1],
      ["undeclared", 3],
    ]);
    const method = sketch(
      "#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  lcd.blink();\n}\nvoid loop() {}\n",
    );
    expect(errors(method)).toEqual([expect.objectContaining({ code: "no-member", line: 4 })]);
    const early = sketch(
      '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  lcd.setCursor(16, 0);\n  lcd.print("x");\n}\nvoid loop() {}\n',
    );
    expect(warnings(early).map((d) => [d.code, d.line])).toEqual([
      ["lcd-cursor", 4],
      ["lcd-not-initialized", 5],
    ]);
  });
});

describe("C library in sketches", () => {
  it("uses <string.h> and a callback table without includes, as Arduino.h provides them", () => {
    const r = sketch(`struct Output {
  int pin;
  void (*apply)(int);
};
void on(int pin) { digitalWrite(pin, HIGH); }
void off(int pin) { digitalWrite(pin, LOW); }
Output OUTPUTS[] = {{23, on}, {26, off}};
void setup() {
  char tag[8];
  strncpy(tag, "LED", sizeof tag);
  Serial.begin(115200);
  Serial.println(strlen(tag));
  for (int i = 0; i < 2; i++) {
    pinMode(OUTPUTS[i].pin, OUTPUT);
    OUTPUTS[i].apply(OUTPUTS[i].pin);
  }
}
void loop() {}
`);
    expect(r.diagnostics).toEqual([]);
    expect(lines(r)).toEqual(["3"]);
    expect(r.pinTelemetry.map((p) => [p.pin, p.state])).toEqual([
      [23, "HIGH"],
      [26, "LOW"],
    ]);
  });
});

describe("ISR execution on pinEvents edges (FR-P25-FLOW-001)", () => {
  /** Counts and timestamps edges in the ISR alone; loop() never reads the pin. */
  const counter = (mode: string, body = "delay(100);") => `volatile int edges = 0;
volatile unsigned long atMs = 0;
void IRAM_ATTR onEdge() {
  edges++;
  atMs = millis();
}
void setup() {
  Serial.begin(115200);
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(4), onEdge, ${mode});
}
void loop() {
  ${body}
  Serial.print(edges);
  Serial.print("@");
  Serial.println(atMs);
}
`;
  const tap = [
    { atMs: 30, pin: 4, level: "LOW" as const },
    { atMs: 70, pin: 4, level: "HIGH" as const },
  ];
  const isrSteps = (r: RunResult) => r.steps.filter((s) => s.kind === "isr");

  it.each([
    ["FALLING", "1@30", [30]],
    ["RISING", "1@70", [70]],
    ["CHANGE", "2@70", [30, 70]],
    ["ONLOW", "1@30", [30]],
    ["ONHIGH", "1@70", [70]],
  ])("%s fires inside delay() at the edge's own time", (mode, line, times) => {
    const r = sketch(counter(mode), { pinEvents: tap });
    expect(r.diagnostics).toEqual([]);
    expect(lines(r)).toEqual([line]);
    expect(isrSteps(r).map((s) => [s.function, s.depth, s.clockMs])).toEqual(
      times.map((ms) => ["onEdge", 2, ms]),
    );
    // The clock still ends where delay() asked it to.
    expect(r.steps.at(-1)?.clockMs).toBe(101);
  });

  it("fires between loop() passes when only loopTickMs moves the clock", () => {
    const r = sketch(counter("FALLING", ""), {
      pinEvents: tap,
      loopTickMs: 10,
      maxLoopIterations: 5,
    });
    expect(lines(r)).toEqual(["0@0", "0@0", "0@0", "1@30", "1@30"]);
    expect(isrSteps(r).map((s) => [s.depth, s.clockMs])).toEqual([[1, 30]]);
  });

  it("takes events in time order whatever order they are listed in", () => {
    const r = sketch(counter("CHANGE"), { pinEvents: [...tap].reverse() });
    expect(lines(r)).toEqual(["2@70"]);
  });

  it("ignores repeated levels, other pins and edges before attachInterrupt", () => {
    const r = sketch(counter("CHANGE"), {
      pinLevels: { 4: "LOW" },
      pinEvents: [
        { atMs: 0, pin: 4, level: "HIGH" },
        { atMs: 10, pin: 4, level: "HIGH" },
        { atMs: 20, pin: 5, level: "LOW" },
      ],
    });
    expect(lines(r)).toEqual(["0@0"]);
    expect(isrSteps(r)).toEqual([]);
  });

  it("sees a FALLING edge when pinMode comes after attachInterrupt", () => {
    const r = sketch(
      `volatile bool hit = false;
void onEdge() { hit = true; }
void setup() {
  Serial.begin(115200);
  attachInterrupt(4, onEdge, FALLING);
  pinMode(4, INPUT_PULLUP);
  delay(50);
  Serial.println(hit);
}
void loop() {}
`,
      { pinEvents: tap },
    );
    expect(lines(r)).toEqual(["1"]);
  });

  it("never nests an ISR: edges during a handler run once after it, one per pin", () => {
    const r = sketch(
      `volatile int depth = 0;
volatile int deepest = 0;
volatile int runs = 0;
void onEdge() {
  depth++;
  if (depth > deepest) deepest = depth;
  runs++;
  delay(20);
  depth--;
}
void setup() {
  Serial.begin(115200);
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(4, onEdge, CHANGE);
}
void loop() {
  delay(100);
  Serial.println(deepest);
  Serial.println(runs);
}
`,
      {
        pinEvents: [
          { atMs: 10, pin: 4, level: "LOW" },
          { atMs: 12, pin: 4, level: "HIGH" },
          { atMs: 14, pin: 4, level: "LOW" },
        ],
      },
    );
    expect(lines(r)).toEqual(["1", "2"]);
    expect(isrSteps(r).map((s) => s.clockMs)).toEqual([10, 30]);
  });

  it("counts ISR steps against maxSteps", () => {
    const pinEvents = Array.from({ length: 200 }, (_, i) => ({
      atMs: i + 1,
      pin: 4,
      level: i % 2 ? ("HIGH" as const) : ("LOW" as const),
    }));
    const r = sketch(counter("CHANGE", "delay(500);"), { pinEvents, maxSteps: 50 });
    expect(r.terminatedByGuard).toBe("maxSteps");
    expect(r.steps).toHaveLength(50);
  });
});
