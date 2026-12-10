// Regression proof for the Wave 2 Codex review (session 01a25e3e), one block per finding number.
import type { CircuitDiagram } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { simulateBench } from "./bench.ts";
import { exportBenchDiagram } from "./export/wokwi-exporter.ts";
import { createEsp32Hal, type LogicLevel, type PinMode } from "./hal/esp32-hal.ts";
import { solveCircuit } from "./solver/dc-nodal-solver.ts";
import type { CircuitAlert } from "./solver/safety-guards.ts";

type Part = CircuitDiagram["parts"][number];
type Wire = CircuitDiagram["connections"][number];
const board = (parts: Part[], wires: [string, string][]): CircuitDiagram => ({
  version: 1,
  author: "test",
  editor: "wokwi",
  parts: [{ type: "board-esp32-devkit-c-v4", id: "esp" }, ...parts],
  connections: wires.map(([from, to]): Wire => [from, to, "green"]),
});
const resistor = (id: string, value?: string): Part =>
  value === undefined
    ? { type: "wokwi-resistor", id }
    : { type: "wokwi-resistor", id, attrs: { value } };
const led = (id: string): Part => ({ type: "wokwi-led", id, attrs: { color: "red" } });
const pins = (...entries: [number, PinMode, LogicLevel][]) =>
  new Map(entries.map(([gpio, mode, level]) => [gpio, { mode, level }]));
const codes = (alerts: CircuitAlert[]) => alerts.map((a) => `${a.code}@${a.gpio}`);

describe("#1 the HAL checks pin restrictions before latching", () => {
  it("keeps 34–39 a plain INPUT and never latches flash pins", () => {
    const hal = createEsp32Hal();
    const alerts = hal.applyCommands([
      { op: "pinMode", pin: 34, mode: "OUTPUT" },
      { op: "digitalWrite", pin: 34, level: "HIGH" },
      { op: "pinMode", pin: 35, mode: "INPUT_PULLUP" },
      { op: "pinMode", pin: 6, mode: "OUTPUT" },
      { op: "digitalWrite", pin: 6, level: "HIGH" },
    ]);
    expect(codes(alerts)).toEqual([
      "input-only-pin@34",
      "input-only-pin@34",
      "input-only-pin@35",
      "spi-flash-pin@6",
      "spi-flash-pin@6",
    ]);
    expect(hal.pinState(34)).toEqual({ mode: "INPUT", level: "LOW" });
    expect(hal.digitalRead(35)).toBe("LOW");
    expect([...hal.pins().keys()]).toEqual([34, 35]);
  });

  it("never lights an LED wired to an input-only pin", () => {
    const hal = createEsp32Hal();
    hal.applyCommands([
      { op: "pinMode", pin: 34, mode: "OUTPUT" },
      { op: "digitalWrite", pin: 34, level: "HIGH" },
    ]);
    const wiring = board(
      [resistor("r1", "220"), led("led1")],
      [
        ["esp:34", "r1:1"],
        ["r1:2", "led1:A"],
        ["led1:C", "esp:GND.1"],
      ],
    );
    expect(solveCircuit(wiring, hal.pins()).branches[0]).toMatchObject({
      currentMa: 0,
      lit: false,
    });
  });
});

describe("#2 series resistors on both sides and strict ohm values", () => {
  it("counts a resistor on the cathode side", () => {
    const wiring = board(
      [led("led1"), resistor("r1", "220")],
      [
        ["esp:23", "led1:A"],
        ["led1:C", "r1:1"],
        ["r1:2", "esp:GND.1"],
      ],
    );
    const { branches, alerts } = solveCircuit(wiring, pins([23, "OUTPUT", "HIGH"]));
    expect(alerts).toEqual([]);
    expect(branches[0]).toMatchObject({ resistorIds: ["r1"], resistanceOhms: 220 });
    expect(branches[0]?.currentMa).toBeCloseTo(5.91, 2);
  });

  it("sums resistors split across the anode and cathode", () => {
    const wiring = board(
      [resistor("r1", "110"), led("led1"), resistor("r2", "110")],
      [
        ["esp:23", "r1:1"],
        ["r1:2", "led1:A"],
        ["led1:C", "r2:1"],
        ["r2:2", "esp:GND.1"],
      ],
    );
    expect(solveCircuit(wiring, pins([23, "OUTPUT", "HIGH"])).branches[0]).toMatchObject({
      resistorIds: ["r1", "r2"],
      resistanceOhms: 220,
    });
  });

  const single = (value?: string) =>
    board(
      [resistor("r1", value), led("led1")],
      [
        ["esp:23", "r1:1"],
        ["r1:2", "led1:A"],
        ["led1:C", "esp:GND.1"],
      ],
    );

  it('keeps "0" as a missing series resistor', () => {
    expect(codes(solveCircuit(single("0"), pins([23, "OUTPUT", "HIGH"])).alerts)).toEqual([
      "missing-series-resistor@23",
    ]);
  });

  it.each(["-220", "1k", "abc", ""])(
    "rejects %j without solving a negative or NaN current",
    (value) => {
      const { branches, alerts } = solveCircuit(single(value), pins([23, "OUTPUT", "HIGH"]));
      expect(alerts).toEqual([
        expect.objectContaining({ code: "invalid-resistance", severity: "danger", partId: "r1" }),
      ]);
      expect(branches).toEqual([]);
    },
  );

  it("uses Wokwi's 1 kΩ default when value is omitted", () => {
    expect(solveCircuit(single(), pins([23, "OUTPUT", "HIGH"])).branches[0]?.currentMa).toBeCloseTo(
      1.3,
      3,
    );
  });
});

describe("#3 the 20 mA budget is per GPIO", () => {
  const twoLeds = (ohms: string) =>
    board(
      [resistor("r1", ohms), led("led1"), resistor("r2", ohms), led("led2")],
      [
        ["esp:23", "r1:1"],
        ["r1:2", "led1:A"],
        ["led1:C", "esp:GND.1"],
        ["esp:23", "r2:1"],
        ["r2:2", "led2:A"],
        ["led2:C", "esp:GND.1"],
      ],
    );

  it("flags two 100 Ω LEDs sharing GPIO 23 (26 mA) though each alone is 13 mA", () => {
    const { alerts } = solveCircuit(twoLeds("100"), pins([23, "OUTPUT", "LOW"]));
    expect(alerts).toEqual([
      expect.objectContaining({
        code: "over-current",
        gpio: 23,
        message: expect.stringContaining("26.00 mA"),
      }),
    ]);
    const one = board(
      [resistor("r1", "100"), led("led1")],
      [
        ["esp:23", "r1:1"],
        ["r1:2", "led1:A"],
        ["led1:C", "esp:GND.1"],
      ],
    );
    expect(solveCircuit(one, pins([23, "OUTPUT", "HIGH"])).alerts).toEqual([]);
  });

  it("stays quiet when the shared total is under 20 mA", () => {
    expect(solveCircuit(twoLeds("220"), pins([23, "OUTPUT", "HIGH"])).alerts).toEqual([]);
  });
});

describe("#4 reset-time strapping rails and a real floating-input test", () => {
  it.each([
    [12, "3V3", "danger"],
    [0, "GND", "danger"],
    [2, "3V3", "caution"],
    [15, "GND", "caution"],
  ] as const)("flags GPIO %i tied to %s before any pinMode()", (gpio, rail, severity) => {
    const pulled = board(
      [resistor("r1", "10000")],
      [
        [`esp:${gpio}`, "r1:1"],
        ["r1:2", `esp:${rail === "GND" ? "GND.1" : rail}`],
      ],
    );
    expect(solveCircuit(pulled, new Map()).alerts).toEqual([
      expect.objectContaining({ code: "strapping-pin", gpio, severity }),
    ]);
    const direct = board([], [[`esp:${gpio}`, `esp:${rail === "GND" ? "GND.1" : rail}`]]);
    expect(codes(solveCircuit(direct, new Map()).alerts)).toEqual([`strapping-pin@${gpio}`]);
  });

  it("allows the safe direction on the same pins", () => {
    const safe = board(
      [],
      [
        ["esp:12", "esp:GND.1"],
        ["esp:0", "esp:3V3"],
        ["esp:15", "esp:3V3"],
      ],
    );
    expect(solveCircuit(safe, new Map()).alerts).toEqual([]);
  });

  it("calls an INPUT floating when its resistor goes nowhere", () => {
    const open = board([resistor("r1", "10000")], [["esp:13", "r1:1"]]);
    expect(codes(solveCircuit(open, pins([13, "INPUT", "LOW"])).alerts)).toEqual([
      "floating-input@13",
    ]);
  });

  it("calls an INPUT driven when a resistor reaches a rail or an OUTPUT pin", () => {
    const pullDown = board(
      [resistor("r1", "10000")],
      [
        ["esp:13", "r1:1"],
        ["r1:2", "esp:GND.1"],
      ],
    );
    expect(solveCircuit(pullDown, pins([13, "INPUT", "LOW"])).alerts).toEqual([]);
    const toPin = board(
      [resistor("r1", "10000")],
      [
        ["esp:13", "r1:1"],
        ["r1:2", "esp:23"],
      ],
    );
    expect(solveCircuit(toPin, pins([13, "INPUT", "LOW"], [23, "OUTPUT", "HIGH"])).alerts).toEqual(
      [],
    );
    expect(
      codes(solveCircuit(toPin, pins([13, "INPUT", "LOW"], [23, "INPUT", "LOW"])).alerts),
    ).toEqual(["floating-input@13", "floating-input@23"]);
  });
});

describe("#12 the exporter maps GPIOs to Wokwi board pin names", () => {
  it("wires GPIO 1 as esp:TX and solves it back to GPIO 1", () => {
    const diagram = exportBenchDiagram({
      leds: [{ id: "led1", resistorId: "r1", label: "LED1", gpio: 1, ohms: 220, color: "red" }],
      button: null,
    });
    expect(diagram.connections).toContainEqual(["esp:TX", "r1:1", "green", ["v0"]]);
    const [branch] = solveCircuit(diagram, pins([1, "OUTPUT", "HIGH"])).branches;
    expect(branch?.gpio).toBe(1);
    expect(branch?.currentMa).toBeCloseTo(5.91, 2);
  });

  it("refuses a GPIO that is not on the 38-pin header", () => {
    expect(() =>
      exportBenchDiagram({
        leds: [{ id: "led1", resistorId: "r1", label: "LED1", gpio: 20, ohms: 220, color: "red" }],
      }),
    ).toThrow("GPIO 20 is not on the 38-pin");
  });
});

describe("#15 the bench follows the runner's final virtual time", () => {
  const commands = [
    { op: "pinMode", pin: 23, mode: "OUTPUT", atMs: 0 },
    { op: "digitalWrite", pin: 23, level: "HIGH", atMs: 0 },
  ] as const;

  it("advances millis() to elapsedMs after the last command", () => {
    expect(simulateBench(commands, { elapsedMs: 1001 }).snapshot.millis).toBe(1001);
    expect(simulateBench(commands).snapshot.millis).toBe(0);
  });

  it("never moves the clock backwards", () => {
    const late = [{ op: "digitalWrite", pin: 23, level: "LOW", atMs: 1500 }] as const;
    expect(simulateBench(late, { elapsedMs: 1001 }).snapshot.millis).toBe(1500);
  });
});
