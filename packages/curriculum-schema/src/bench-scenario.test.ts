import { describe, expect, it } from "vitest";
import { parseBenchScenario } from "./index.ts";

describe("parseBenchScenario (reserved tokens in code-and-circuit check ids)", () => {
  it("maps loops, tick, wrap and BTN1 tokens to HardwareInputs", () => {
    expect(parseBenchScenario("boot-report-loops-2")).toEqual({ maxLoopIterations: 2 });
    expect(parseBenchScenario("held-xor-btn1-held-loops-2")).toEqual({
      maxLoopIterations: 2,
      pinLevels: { 4: "LOW" },
    });
    expect(parseBenchScenario("sos-tick-10-loops-150-btn1-tap-1000-1300")).toEqual({
      loopTickMs: 10,
      maxLoopIterations: 150,
      pinEvents: [
        { atMs: 1000, pin: 4, level: "LOW" },
        { atMs: 1300, pin: 4, level: "HIGH" },
      ],
    });
    expect(parseBenchScenario("rollover-wrap-300-tick-10-loops-61")).toEqual({
      startMillis: 2 ** 32 - 300,
      loopTickMs: 10,
      maxLoopIterations: 61,
    });
    expect(parseBenchScenario("wraps-and-taps-loops-1")).toEqual({ maxLoopIterations: 1 });
  });

  it("maps adc34 and adc35 tokens to analogLevels, both ends of the 12-bit range included", () => {
    expect(parseBenchScenario("pot-adc34-0-loops-1")).toEqual({
      maxLoopIterations: 1,
      analogLevels: { 34: 0 },
    });
    expect(parseBenchScenario("adc34-2048-adc35-4095-loops-3-btn1-held")).toEqual({
      maxLoopIterations: 3,
      analogLevels: { 34: 2048, 35: 4095 },
      pinLevels: { 4: "LOW" },
    });
    // Descriptive words stay descriptive, Object.prototype names included.
    expect(parseBenchScenario("adc-constructor-loops-1")).toEqual({ maxLoopIterations: 1 });
  });

  it.each([
    ["blink-forever", 'missing the required "loops-<n>" token'],
    ["blink-loops-0", '"loops" needs a whole number from 1 to 5000'],
    ["blink-loops-5001", '"loops" needs a whole number from 1 to 5000'],
    ["blink-loops-", '"loops" needs a whole number from 1 to 5000'],
    ["blink-loops-1-loops-2", 'more than one "maxLoopIterations" token'],
    ["tick-0-loops-1", '"tick" needs a whole number from 1 to 1000'],
    ["wrap-0-loops-1", '"wrap" needs a whole number from 1 to 4294967295'],
    ["btn1-loops-1", '"btn1" must be followed by "held" or "tap"'],
    ["btn1-tap-500-500-loops-1", "btn1-tap must release after it presses"],
    ["btn1-tap-1-loops-1", '"btn1-tap release" needs a whole number from 1 to 3600000'],
    ["adc34-4096-loops-1", '"adc34" needs a whole number from 0 to 4095'],
    ["adc35-loops-1", '"adc35" needs a whole number from 0 to 4095'],
    ["adc34-1-adc34-2-loops-1", 'more than one "adc34" token'],
    ["btn1-held-btn1-tap-1-2-loops-1", "btn1-held and btn1-tap cannot be combined"],
  ])("rejects %s", (id, message) => {
    expect(() => parseBenchScenario(id)).toThrow(message);
  });
});
