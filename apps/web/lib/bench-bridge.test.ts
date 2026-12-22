import { inlineCppRunner } from "@cp/code-runner";
import { simulateBench } from "@cp/circuit-sim";
import { describe, expect, it } from "vitest";
import { trustedChecks } from "./bff";
import { loadLesson } from "./curriculum";

// The real runner feeds the real bench (DR-W6-002): RunResult is a structural match, with no adapter between them.
const SKETCH = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  pinMode(16, OUTPUT);
  digitalWrite(16, LOW);
  pinMode(17, OUTPUT);
  pinMode(19, OUTPUT);
  digitalWrite(17, HIGH);
  digitalWrite(19, LOW);
  ledcAttach(18, 5000, 12);
  lcd.init();
  lcd.backlight();
}
void loop() {
  int raw = analogRead(34);
  ledcWrite(18, raw);
  lcd.setCursor(0, 0);
  lcd.print(raw);
}
`;

describe("runner to Bench Tier 2", () => {
  it("turns a potentiometer reading into motor speed, relay state and LCD text", async () => {
    const analogLevels = { 34: 3072 };
    const run = await inlineCppRunner.run({
      executionProfile: "arduino-esp32",
      sourceCode: SKETCH,
      hardwareInputs: { maxLoopIterations: 1, analogLevels },
    });
    expect(run.diagnostics).toEqual([]);
    const bench = simulateBench(run.pinCommands, { tier: 2, hardwareEvents: run.hardwareEvents, analogLevels });
    expect(bench.tier2).toMatchObject({
      pot: { raw: 3072 },
      relay: { energized: true },
      motor: { direction: "cw", speedPercent: 75 },
      lcds: [{ address: 0x27, backlight: true, lines: ["3072".padEnd(16), " ".repeat(16)] }],
    });
    expect(bench.alerts).toEqual([]);
  });

  it("gives the BFF the same peripheral alerts: PWM on strapping GPIO 2 is a caution, not a danger", async () => {
    const bundle = loadLesson("c-cpp", "iot", "stage-00-silicon-and-binary");
    const { alerts } = await trustedChecks(bundle, "void setup() { ledcAttach(2, 5000, 8); }\nvoid loop() {}\n");
    expect(alerts.map((a) => [a.code, a.gpio, a.severity])).toEqual([["strapping-pin", 2, "caution"]]);
  });
});
