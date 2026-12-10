import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BENCH_TIER1_PINS,
  createEsp32Hal,
  ESP32_DEVKITC_V4_PINOUT,
  type HalPinCommand,
} from "./esp32-hal.ts";

const HARDWARE_MAP = new URL(
  "../../../../docs/integration/sensor-network-hardware-map.md",
  import.meta.url,
);

describe("38-pin ESP32-DevKitC V4 ↔ NodeMCU-32S pinout", () => {
  it("has 19 pins per side in order and unique GPIO numbers", () => {
    for (const side of ["left", "right"] as const) {
      expect(ESP32_DEVKITC_V4_PINOUT.filter((p) => p.side === side).map((p) => p.position)).toEqual(
        Array.from({ length: 19 }, (_, i) => i + 1),
      );
    }
    const gpios = ESP32_DEVKITC_V4_PINOUT.flatMap((p) => (p.gpio === null ? [] : [p.gpio]));
    expect(new Set(gpios).size).toBe(gpios.length);
    expect(ESP32_DEVKITC_V4_PINOUT.filter((p) => p.label === "GND")).toHaveLength(3);
    for (const gpio of BENCH_TIER1_PINS) expect(gpios).toContain(gpio);
  });

  // The hardware map is a private doc (.gitignore); a public clone has no copy to compare against.
  it.skipIf(!existsSync(HARDWARE_MAP))(
    "matches every row of sensor-network-hardware-map.md §3.3",
    () => {
      const text = readFileSync(HARDWARE_MAP, "utf8");
      const section = text.slice(text.indexOf("### 3.3"), text.indexOf("### 3.4"));
      const rows = section.split("\n").filter((line) => /^\| \d+ \|/.test(line));
      expect(rows).toHaveLength(19);
      const parsed = rows.flatMap((row) => {
        const cells = row.split("|").map((c) => c.trim());
        const side = (offset: number, name: "left" | "right") => {
          const gpio = /GPIO (\d+)/.exec(cells[offset + 2] ?? "")?.[1];
          return {
            side: name,
            position: Number(cells[offset]),
            label: (cells[offset + 1] ?? "").replaceAll("`", ""),
            gpio: gpio === undefined ? null : Number(gpio),
          };
        };
        return [side(1, "left"), side(5, "right")];
      });
      const ours = ESP32_DEVKITC_V4_PINOUT.map(({ side, position, label, gpio }) => ({
        side,
        position,
        label,
        gpio,
      }));
      expect(ours).toEqual(expect.arrayContaining(parsed));
      expect(parsed).toHaveLength(38);
    },
  );
});

describe("Virtual HAL", () => {
  it("reads the Active-Low GPIO 4 button: HIGH 3.3 V released, LOW 0 V pressed", () => {
    const hal = createEsp32Hal();
    hal.applyCommands([{ op: "pinMode", pin: 4, mode: "INPUT_PULLUP" }]);
    expect(hal.digitalRead(4)).toBe("HIGH");
    expect(hal.snapshot().pins.find((p) => p.gpio === 4)).toMatchObject({
      mode: "INPUT_PULLUP",
      state: "INPUT_PULLUP",
      volts: 3.3,
    });
    hal.setButton(4, true);
    expect(hal.digitalRead(4)).toBe("LOW");
    expect(hal.snapshot().pins.find((p) => p.gpio === 4)).toMatchObject({
      state: "INPUT_PULLUP",
      volts: 0,
    });
    hal.setButton(4, false);
    expect(hal.digitalRead(4)).toBe("HIGH");
  });

  it("replays code-runner PinCommands (extra step field and all) and follows their virtual time", () => {
    // Same shape @cp/code-runner emits; structural typing lets it flow in without importing that package.
    const fromRunner = [
      { op: "pinMode", pin: 23, mode: "OUTPUT", atMs: 0, step: 1 },
      { op: "digitalWrite", pin: 23, level: "HIGH", atMs: 0, step: 4 },
      { op: "digitalWrite", pin: 23, level: "LOW", atMs: 500, step: 6 },
      { op: "digitalWrite", pin: 23, level: "HIGH", atMs: 1001, step: 8 },
    ] as const;
    const commands: readonly HalPinCommand[] = fromRunner;
    const hal = createEsp32Hal();
    expect(hal.applyCommands(commands)).toEqual([]);
    expect(hal.pinState(23)).toEqual({ mode: "OUTPUT", level: "HIGH" });
    expect(hal.millis()).toBe(1001);
  });

  it("wraps millis() at 2³² like the 49.7-day rollover", () => {
    const hal = createEsp32Hal({ startMillis: 2 ** 32 - 10 });
    hal.advance(25);
    expect(hal.millis()).toBe(15);
  });

  it("emits the read_circuit_pin_state snapshot tagged E3 for every Bench Tier 1 pin", () => {
    const snapshot = createEsp32Hal().snapshot();
    expect(snapshot).toMatchObject({
      tool: "read_circuit_pin_state",
      evidenceTier: "E3",
      millis: 0,
      alerts: [],
    });
    expect(snapshot.pins.map((p) => p.gpio)).toEqual([...BENCH_TIER1_PINS].sort((a, b) => a - b));
    expect(snapshot.pins.every((p) => p.mode === "UNSET" && p.state === "LOW")).toBe(true);
  });
});
