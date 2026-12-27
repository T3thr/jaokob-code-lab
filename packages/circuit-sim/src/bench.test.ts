import { describe, expect, it } from "vitest";
import { simulateBench } from "./bench.ts";
import { analyzeRelayHysteresis, checkSensorSanity } from "./index.ts";

describe("simulateBench() ADC2 + Wi-Fi runtime guard (FR-P3-NET-001)", () => {
  it("emits danger adc2-wifi-conflict when analogRead runs on ADC2 while Wi-Fi is active", () => {
    const state = simulateBench([], {
      tier: 3,
      hardwareEvents: [
        { device: "wifi", op: "active", active: true, atMs: 0, step: 1 },
        { device: "adc", op: "read", pin: 4, atMs: 1, step: 2 },
      ],
    });
    expect(state.alerts).toContainEqual(
      expect.objectContaining({ code: "adc2-wifi-conflict", severity: "danger", gpio: 4 }),
    );
  });

  it("does not raise adc2-wifi-conflict on ADC1 (GPIO 34) or when Wi-Fi is inactive", () => {
    const adc1 = simulateBench([], {
      tier: 3,
      hardwareEvents: [
        { device: "wifi", op: "active", active: true, atMs: 0, step: 1 },
        { device: "adc", op: "read", pin: 34, atMs: 1, step: 2 },
      ],
    });
    expect(adc1.alerts.filter((a) => a.code === "adc2-wifi-conflict")).toEqual([]);

    const noWifi = simulateBench([], {
      tier: 1,
      hardwareEvents: [{ device: "adc", op: "read", pin: 4, atMs: 1, step: 2 }],
    });
    expect(noWifi.alerts.filter((a) => a.code === "adc2-wifi-conflict")).toEqual([]);
    expect(noWifi.tier2).toBeUndefined();
  });
});

describe("opt-in relay hysteresis and sensor sanity / fail-safe checks (FR-P35-ENG-001)", () => {
  const chatterCommands = [
    { op: "pinMode" as const, pin: 16, mode: "OUTPUT" as const, atMs: 0, step: 0 },
    { op: "digitalWrite" as const, pin: 16, level: "LOW" as const, atMs: 100, step: 1 },
    { op: "digitalWrite" as const, pin: 16, level: "HIGH" as const, atMs: 250, step: 2 },
    { op: "digitalWrite" as const, pin: 16, level: "LOW" as const, atMs: 400, step: 3 },
    { op: "digitalWrite" as const, pin: 16, level: "HIGH" as const, atMs: 550, step: 4 },
    { op: "digitalWrite" as const, pin: 16, level: "LOW" as const, atMs: 700, step: 5 },
  ];

  const deadbandCommands = [
    { op: "pinMode" as const, pin: 16, mode: "OUTPUT" as const, atMs: 0, step: 0 },
    { op: "digitalWrite" as const, pin: 16, level: "LOW" as const, atMs: 0, step: 1 },
    { op: "digitalWrite" as const, pin: 16, level: "HIGH" as const, atMs: 3000, step: 2 },
    { op: "digitalWrite" as const, pin: 16, level: "LOW" as const, atMs: 7000, step: 3 },
  ];

  it("keeps simulateBench() alerts 100% unchanged when options.safetyChecks is omitted", () => {
    const state = simulateBench(chatterCommands, { tier: 2, analogLevels: { 34: 0, 35: 4095 } });
    expect(state.alerts).toEqual([]);
    expect(state.hysteresis).toBeUndefined();
    expect(state.sensorSanity).toBeUndefined();
  });

  it("flags noisy relay toggling as relay-chattering and passes proper deadband with 0 alerts", () => {
    const noisy = simulateBench(chatterCommands, { tier: 2, safetyChecks: { hysteresis: true } });
    expect(noisy.hysteresis?.chattering).toBe(true);
    expect(noisy.alerts).toContainEqual(
      expect.objectContaining({ code: "relay-chattering", severity: "caution", gpio: 16 }),
    );

    const calm = analyzeRelayHysteresis(deadbandCommands, { relayGpio: 16 });
    expect(calm.chattering).toBe(false);
    expect(calm.alerts).toEqual([]);
  });

  it("flags shorted/open sensors with relay ON as danger and with relay OFF as failSafeActive", () => {
    const dangerState = simulateBench(
      [
        { op: "pinMode", pin: 16, mode: "OUTPUT", atMs: 0, step: 0 },
        { op: "digitalWrite", pin: 16, level: "LOW", atMs: 10, step: 1 },
      ],
      { tier: 2, analogLevels: { 34: 0, 35: 4095 }, safetyChecks: { sensorSanity: true } },
    );
    expect(dangerState.sensorSanity?.failSafeActive).toBe(false);
    expect(dangerState.alerts).toContainEqual(
      expect.objectContaining({ code: "sensor-rail-fault", severity: "danger", gpio: 34 }),
    );
    expect(dangerState.alerts).toContainEqual(
      expect.objectContaining({ code: "sensor-rail-fault", severity: "danger", gpio: 35 }),
    );

    const safeState = simulateBench(
      [
        { op: "pinMode", pin: 16, mode: "OUTPUT", atMs: 0, step: 0 },
        { op: "digitalWrite", pin: 16, level: "HIGH", atMs: 10, step: 1 },
      ],
      { tier: 2, analogLevels: { 34: 0, 35: 4095 }, safetyChecks: { sensorSanity: true } },
    );
    expect(safeState.sensorSanity?.failSafeActive).toBe(true);
    expect(safeState.alerts.filter((a) => a.severity === "danger")).toEqual([]);
    expect(safeState.alerts).toContainEqual(
      expect.objectContaining({ code: "sensor-rail-fault", severity: "caution", gpio: 34 }),
    );

    const healthy = checkSensorSanity({ 34: 2048, 35: 1500 });
    expect(healthy).toEqual({ faults: [], failSafeActive: false, alerts: [] });
  });
});
