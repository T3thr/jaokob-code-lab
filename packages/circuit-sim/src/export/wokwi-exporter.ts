import { type CircuitDiagram, CircuitDiagramSchema } from "@cp/curriculum-schema";
import { BENCH_TIER1, type BenchLed, ESP32_DEVKITC_V4_PINOUT } from "../hal/esp32-hal.ts";

type Connection = CircuitDiagram["connections"][number];

export interface ExportOptions {
  author?: string;
  leds?: readonly BenchLed[];
  /** null leaves the GPIO 4 button out (LAB01 has none). */
  button?: { id: string; gpio: number } | null;
}

/**
 * Builds a Wokwi diagram.json for Bench Tier 1 in the LAB01 layout: board "esp" at the origin, serial
 * monitor on TX/RX, and per LED esp:<gpio> → r:1, r:2 → led:A, esp:GND.1 → led:C. The result is
 * validated against CircuitDiagramSchema, so a broken export throws instead of reaching the learner.
 */
export function exportBenchDiagram(options: ExportOptions = {}): CircuitDiagram {
  const leds = options.leds ?? BENCH_TIER1.leds;
  const button = options.button === undefined ? BENCH_TIER1.button : options.button;
  const parts: CircuitDiagram["parts"] = [
    { type: "board-esp32-devkit-c-v4", id: "esp", top: 0, left: 0, attrs: {} },
  ];
  const connections: Connection[] = [
    ["esp:TX", "$serial:rx", "", []],
    ["esp:RX", "$serial:tx", "", []],
  ];
  leds.forEach((led, i) => {
    const left = 140 + i * 60;
    parts.push(
      {
        type: "wokwi-resistor",
        id: led.resistorId,
        top: 60,
        left,
        attrs: { value: String(led.ohms) },
      },
      { type: "wokwi-led", id: led.id, top: 120, left, attrs: { color: led.color } },
    );
    connections.push(
      [`esp:${wokwiPin(led.gpio)}`, `${led.resistorId}:1`, "green", ["v0"]],
      [`${led.resistorId}:2`, `${led.id}:A`, "green", ["v0"]],
      ["esp:GND.1", `${led.id}:C`, "black", ["v0"]],
    );
  });
  if (button) {
    parts.push({
      type: "wokwi-pushbutton",
      id: button.id,
      top: 220,
      left: 140,
      attrs: { color: "green" },
    });
    connections.push(
      [`esp:${wokwiPin(button.gpio)}`, `${button.id}:1.l`, "green", ["v0"]],
      [`${button.id}:2.l`, "esp:GND.1", "black", ["v0"]],
    );
  }
  return CircuitDiagramSchema.parse({
    version: 1,
    author: options.author ?? "JaoKob Code Lab",
    editor: "wokwi",
    parts,
    connections,
    dependencies: {},
  });
}

/** Board endpoint for a GPIO, e.g. 23 → "23" and 1 → "TX", so any header pin round-trips through solveCircuit(). */
function wokwiPin(gpio: number): string {
  const pin = ESP32_DEVKITC_V4_PINOUT.find((p) => p.gpio === gpio);
  if (!pin) throw new Error(`GPIO ${gpio} is not on the 38-pin ESP32-DevKitC V4 header`);
  return pin.wokwiPin;
}

/** The exact text the 1-click export downloads as diagram.json. */
export function serializeDiagram(diagram: CircuitDiagram): string {
  return `${JSON.stringify(diagram, null, 2)}\n`;
}
