import { describe, expect, it } from "vitest";
import { simulateBench } from "./bench.ts";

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
