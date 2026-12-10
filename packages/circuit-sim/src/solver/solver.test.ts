import type { CircuitDiagram } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { simulateBench } from "../bench.ts";
import type { HalPinCommand } from "../hal/esp32-hal.ts";
import { LED_FORWARD_VOLTS, ledCurrentMa, solveCircuit } from "./dc-nodal-solver.ts";
import { checkAnalogRead, checkPinMode } from "./safety-guards.ts";

const out = (pin: number, level: "HIGH" | "LOW"): HalPinCommand[] => [
  { op: "pinMode", pin, mode: "OUTPUT" },
  { op: "digitalWrite", pin, level },
];
const codes = (alerts: { code: string; gpio: number | null }[]) =>
  alerts.map((a) => `${a.code}@${a.gpio}`);

/** One LED on GPIO 23 through the given resistor chain (empty = wired straight to the pin). */
const single = (ohms: number[]): CircuitDiagram => {
  const resistors = ohms.map((value, i) => ({
    type: "wokwi-resistor" as const,
    id: `r${i + 1}`,
    attrs: { value: String(value) },
  }));
  const chain = ["esp:23", ...resistors.flatMap((r) => [`${r.id}:1`, `${r.id}:2`]), "led1:A"];
  const connections: CircuitDiagram["connections"] = [];
  for (let i = 0; i < chain.length; i += 2)
    connections.push([chain[i] as string, chain[i + 1] as string, "green"]);
  connections.push(["esp:GND.1", "led1:C", "black"]);
  return {
    version: 1,
    author: "test",
    editor: "wokwi",
    parts: [
      { type: "board-esp32-devkit-c-v4", id: "esp" },
      ...resistors,
      { type: "wokwi-led", id: "led1", attrs: { color: "red" } },
    ],
    connections,
  };
};
const high23 = new Map([[23, { mode: "OUTPUT" as const, level: "HIGH" as const }]]);

describe("DC nodal solver: I = (V_source − V_f) ÷ R", () => {
  it("gives 5.91 mA through 220 Ω and 3.94 mA through 330 Ω from a 3.3 V GPIO", () => {
    expect(LED_FORWARD_VOLTS).toBe(2.0);
    expect(ledCurrentMa(3.3, 220)).toBeCloseTo(5.909, 3);
    expect(ledCurrentMa(3.3, 330)).toBeCloseTo(3.939, 3);
    expect(ledCurrentMa(0, 220)).toBe(0);
  });

  it("solves the Bench Tier 1 LEDs from the HAL state, about 16 mA for the four 330 Ω LEDs", () => {
    const bench = simulateBench([
      ...out(23, "HIGH"),
      ...out(26, "HIGH"),
      ...out(27, "HIGH"),
      ...out(25, "HIGH"),
      ...out(33, "HIGH"),
      ...out(2, "LOW"),
    ]);
    const current = (id: string) =>
      bench.branches.find((b) => b.ledId === id)?.currentMa ?? Number.NaN;
    expect(current("led1")).toBeCloseTo(5.91, 2);
    for (const id of ["led2", "led3", "led4", "led5"]) expect(current(id)).toBeCloseTo(3.94, 2);
    expect(["led2", "led3", "led4", "led5"].reduce((sum, id) => sum + current(id), 0)).toBeCloseTo(
      15.76,
      2,
    );
    expect(bench.snapshot.pins.find((p) => p.gpio === 23)).toMatchObject({
      state: "HIGH",
      volts: 3.3,
      currentMa: 5.91,
    });
    expect(bench.alerts.map((a) => a.code)).toEqual(["strapping-pin"]);
  });

  it("leaves an LED dark at 0 mA while its GPIO is LOW", () => {
    const bench = simulateBench(out(23, "LOW"));
    expect(bench.branches.find((b) => b.ledId === "led1")).toMatchObject({
      currentMa: 0,
      lit: false,
      resistanceOhms: 220,
    });
  });

  it("adds series resistors along the chain", () => {
    const [branch] = solveCircuit(single([220, 330]), high23).branches;
    expect(branch).toMatchObject({ resistorIds: ["r1", "r2"], resistanceOhms: 550 });
    expect(branch?.currentMa).toBeCloseTo(2.364, 3);
  });
});

describe("Electrical Safety Guards (circuit-alert)", () => {
  it("flags over-current above 20 mA", () => {
    const { alerts, branches } = solveCircuit(single([47]), high23);
    expect(branches[0]?.currentMa).toBeCloseTo(27.66, 2);
    expect(alerts).toEqual([
      expect.objectContaining({
        type: "circuit-alert",
        code: "over-current",
        severity: "danger",
        gpio: 23,
        partId: "led1",
      }),
    ]);
    expect(solveCircuit(single([220]), high23).alerts).toEqual([]);
  });

  it("flags an LED with no series resistor, even while the pin is LOW", () => {
    const low = new Map([[23, { mode: "OUTPUT" as const, level: "LOW" as const }]]);
    expect(codes(solveCircuit(single([]), low).alerts)).toEqual(["missing-series-resistor@23"]);
    expect(solveCircuit(single([]), high23).branches[0]).toMatchObject({
      currentMa: null,
      lit: true,
    });
  });

  it("flags 5 V wired onto a GPIO", () => {
    const diagram = single([220]);
    diagram.connections.push(["esp:5V", "esp:23", "red"]);
    expect(codes(solveCircuit(diagram, high23).alerts)).toContain("five-volt-on-gpio@23");
  });

  it("flags SPI flash pins GPIO 6–11 in code and in wiring", () => {
    for (const gpio of [6, 7, 8, 9, 10, 11])
      expect(codes(checkPinMode(gpio, "OUTPUT"))).toEqual([`spi-flash-pin@${gpio}`]);
    const diagram = single([220]);
    diagram.connections.push(["esp:CLK", "r1:1", "green"]);
    expect(codes(solveCircuit(diagram, new Map()).alerts)).toContain("spi-flash-pin@6");
  });

  it("cautions on strapping pins 0, 2, 12 and 15 only", () => {
    for (const gpio of [0, 2, 12, 15])
      expect(checkPinMode(gpio, "OUTPUT")).toEqual([
        expect.objectContaining({ code: "strapping-pin", severity: "caution", gpio }),
      ]);
    for (const gpio of [4, 23, 26, 27, 25, 33]) expect(checkPinMode(gpio, "OUTPUT")).toEqual([]);
  });

  it("rejects OUTPUT and INPUT_PULLUP on input-only GPIO 34–39", () => {
    for (const gpio of [34, 35, 36, 39]) {
      expect(codes(checkPinMode(gpio, "OUTPUT"))).toEqual([`input-only-pin@${gpio}`]);
      expect(codes(checkPinMode(gpio, "INPUT_PULLUP"))).toEqual([`input-only-pin@${gpio}`]);
      expect(checkPinMode(gpio, "INPUT")).toEqual([]);
    }
    // The pin stays a plain INPUT (Codex #1), and with nothing wired to it, it really floats.
    expect(codes(simulateBench([{ op: "pinMode", pin: 34, mode: "OUTPUT" }]).alerts)).toEqual([
      "input-only-pin@34",
      "floating-input@34",
    ]);
  });

  it("flags analogRead on ADC2 only while Wi-Fi is on", () => {
    for (const gpio of [4, 25, 26, 27])
      expect(codes(checkAnalogRead(gpio, true))).toEqual([`adc2-wifi-conflict@${gpio}`]);
    expect(checkAnalogRead(34, true)).toEqual([]);
    expect(checkAnalogRead(4, false)).toEqual([]);
  });

  it("flags a floating INPUT: a released button to GND is not a pull-up", () => {
    const input: HalPinCommand[] = [{ op: "pinMode", pin: 4, mode: "INPUT" }];
    expect(codes(simulateBench(input).alerts)).toEqual(["floating-input@4"]);
    expect(simulateBench(input, { buttonPressed: true }).alerts).toEqual([]);
    expect(simulateBench([{ op: "pinMode", pin: 4, mode: "INPUT_PULLUP" }]).alerts).toEqual([]);
    expect(codes(simulateBench([{ op: "pinMode", pin: 13, mode: "INPUT" }]).alerts)).toEqual([
      "floating-input@13",
    ]);
  });

  it("writes every alert in Thai without Em Dash", () => {
    const bench = simulateBench([
      { op: "pinMode", pin: 6, mode: "OUTPUT" },
      { op: "pinMode", pin: 4, mode: "INPUT" },
      ...out(2, "HIGH"),
    ]);
    expect(bench.alerts.length).toBe(3);
    for (const a of bench.alerts) expect(a.message).toMatch(/^[^—]*\p{Script=Thai}[^—]*$/u);
  });
});
