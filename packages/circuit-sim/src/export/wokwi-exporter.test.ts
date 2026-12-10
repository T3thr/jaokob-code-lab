import { existsSync, readFileSync } from "node:fs";
import { CircuitDiagramSchema } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { BENCH_TIER1 } from "../hal/esp32-hal.ts";
import { solveCircuit } from "../solver/dc-nodal-solver.ts";
import { exportBenchDiagram, serializeDiagram } from "./wokwi-exporter.ts";

// sensor-network LAB/lab01_mqtt/src/diagram.json verbatim, author anonymized (same mirror as curriculum-schema tests).
const LAB01 = {
  version: 1,
  author: "LAB01 author",
  editor: "wokwi",
  parts: [
    { type: "board-esp32-devkit-c-v4", id: "esp", top: 0, left: 0, attrs: {} },
    { type: "wokwi-resistor", id: "r1", top: 60, left: 140, attrs: { value: "220" } },
    { type: "wokwi-led", id: "led1", top: 120, left: 140, attrs: { color: "red" } },
  ],
  connections: [
    ["esp:TX", "$serial:rx", "", []],
    ["esp:RX", "$serial:tx", "", []],
    ["esp:23", "r1:1", "green", ["v0"]],
    ["r1:2", "led1:A", "green", ["v0"]],
    ["esp:GND.1", "led1:C", "black", ["v0"]],
  ],
  dependencies: {},
};
const LAB01_FILE = new URL(
  "../../../../../senior-subject/sensor-network/LAB/lab01_mqtt/src/diagram.json",
  import.meta.url,
);

describe("Wokwi diagram.json exporter", () => {
  it("reproduces the LAB01 diagram exactly for LED1 alone", () => {
    const [led1] = BENCH_TIER1.leds;
    expect(
      exportBenchDiagram({ author: "LAB01 author", leds: led1 ? [led1] : [], button: null }),
    ).toEqual(LAB01);
  });

  // Read-only check that the mirror above is still the real LAB01 file (absent on a public clone).
  it.skipIf(!existsSync(LAB01_FILE))(
    "keeps the mirror identical to the sensor-network LAB01 file",
    () => {
      const real = JSON.parse(readFileSync(LAB01_FILE, "utf8"));
      expect({ ...real, author: LAB01.author }).toEqual(LAB01);
    },
  );

  it("exports the full Bench Tier 1 and passes CircuitDiagramSchema", () => {
    const diagram = exportBenchDiagram();
    expect(CircuitDiagramSchema.safeParse(diagram).success).toBe(true);
    expect(diagram.parts.map((p) => p.type)).toEqual([
      "board-esp32-devkit-c-v4",
      ...BENCH_TIER1.leds.flatMap(() => ["wokwi-resistor", "wokwi-led"]),
      "wokwi-pushbutton",
    ]);
    expect(
      diagram.parts.filter((p) => p.type === "wokwi-resistor").map((p) => p.attrs?.value),
    ).toEqual(["220", "330", "330", "330", "330"]);
    expect(diagram.connections.slice(-2)).toEqual([
      ["esp:4", "btn1:1.l", "green", ["v0"]],
      ["btn1:2.l", "esp:GND.1", "black", ["v0"]],
    ]);
  });

  it("serializes to JSON that round-trips and solves to the same circuit", () => {
    const text = serializeDiagram(exportBenchDiagram({ author: "Student" }));
    expect(text.endsWith("}\n")).toBe(true);
    const parsed = CircuitDiagramSchema.parse(JSON.parse(text));
    const all = new Map(
      BENCH_TIER1.leds.map((l) => [l.gpio, { mode: "OUTPUT" as const, level: "HIGH" as const }]),
    );
    expect(
      solveCircuit(parsed, all).branches.map((b) => [b.ledId, b.gpio, b.resistanceOhms]),
    ).toEqual(BENCH_TIER1.leds.map((l) => [l.id, l.gpio, l.ohms]));
  });

  it("refuses to emit a diagram the schema rejects", () => {
    expect(() =>
      exportBenchDiagram({
        leds: [{ id: "led 1", resistorId: "r1", label: "x", gpio: 23, ohms: 220, color: "red" }],
      }),
    ).toThrow();
  });
});
