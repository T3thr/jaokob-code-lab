import { type CircuitDiagram, CircuitDiagramSchema, wokwiPinForGpio } from "@cp/curriculum-schema";
import { BENCH_TIER1, BENCH_TIER2, type BenchLed } from "../hal/esp32-hal.ts";

type Connection = CircuitDiagram["connections"][number];

export interface ExportOptions {
  author?: string;
  leds?: readonly BenchLed[];
  /** null leaves the GPIO 4 button out (LAB01 has none). */
  button?: { id: string; gpio: number } | null;
  /** 2 adds the Tier 2 devices. The `cp-*` modules are ours; Wokwi has no such parts. */
  tier?: 1 | 2;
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
  if (options.tier === 2) {
    const tier2 = tier2Diagram();
    parts.push(...tier2.parts);
    connections.push(...tier2.connections);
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

/** The Tier 2 devices on their BENCH_TIER2 pins: 3.3 V I2C, a clamped opto-relay and a shared L298N ground. */
function tier2Diagram(): Pick<CircuitDiagram, "parts" | "connections"> {
  const { pot, ldr, lcd, relay, motor } = BENCH_TIER2;
  const wire = (from: string, to: string, color = "green"): Connection => [from, to, color, ["v0"]];
  const powered = (id: string) => [
    wire("esp:3V3", `${id}:VCC`, "red"),
    wire("esp:GND.1", `${id}:GND`, "black"),
  ];
  return {
    parts: [
      { type: "wokwi-potentiometer", id: pot.id, top: 320, left: 140, attrs: {} },
      { type: "wokwi-photoresistor-sensor", id: ldr.id, top: 320, left: 260, attrs: {} },
      { type: "wokwi-lcd1602", id: lcd.id, top: 320, left: 460, attrs: { pins: "i2c" } },
      {
        type: "cp-opto-relay",
        id: relay.id,
        top: 480,
        left: 140,
        attrs: { flybackDiode: "1N4007", trigger: "low" },
      },
      { type: "cp-l298n", id: motor.id, top: 480, left: 320, attrs: {} },
      { type: "cp-dc-motor", id: motor.motorId, top: 480, left: 520, attrs: {} },
    ],
    connections: [
      ...powered(pot.id),
      wire(`${pot.id}:SIG`, `esp:${wokwiPin(pot.gpio)}`),
      ...powered(ldr.id),
      wire(`${ldr.id}:AO`, `esp:${wokwiPin(ldr.gpio)}`),
      ...powered(lcd.id),
      wire(`${lcd.id}:SDA`, `esp:${wokwiPin(lcd.sda)}`),
      wire(`${lcd.id}:SCL`, `esp:${wokwiPin(lcd.scl)}`),
      // The opto side runs at 3.3 V so a HIGH turns it fully off; only the coil supply (JD-VCC) is 5 V.
      ...powered(relay.id),
      wire("esp:5V", `${relay.id}:JD-VCC`, "red"),
      wire(`esp:${wokwiPin(relay.gpio)}`, `${relay.id}:IN`),
      wire(`esp:${wokwiPin(motor.in1)}`, `${motor.id}:IN1`),
      wire(`esp:${wokwiPin(motor.in2)}`, `${motor.id}:IN2`),
      wire(`esp:${wokwiPin(motor.ena)}`, `${motor.id}:ENA`),
      wire("esp:GND.1", `${motor.id}:GND`, "black"),
      wire(`${motor.id}:OUT1`, `${motor.motorId}:1`, "blue"),
      wire(`${motor.id}:OUT2`, `${motor.motorId}:2`, "blue"),
    ],
  };
}

/** Board endpoint for a GPIO, e.g. 23 → "23" and 1 → "TX", so any header pin round-trips through solveCircuit(). */
function wokwiPin(gpio: number): string {
  const pin = wokwiPinForGpio(gpio);
  if (pin === null) throw new Error(`GPIO ${gpio} is not on the 38-pin ESP32-DevKitC V4 header`);
  return pin;
}

/** The exact text the 1-click export downloads as diagram.json. */
export function serializeDiagram(diagram: CircuitDiagram): string {
  return `${JSON.stringify(diagram, null, 2)}\n`;
}
