import { z } from "zod";
import { uniqueIds } from "./common.ts";

/** `wokwi-*` parts exist in @wokwi/elements 1.9.2; `cp-*` are JaoKob modules Wokwi has no part for (DR-W6-001). */
export const WokwiPartTypeSchema = z.enum([
  "board-esp32-devkit-c-v4",
  "wokwi-led",
  "wokwi-resistor",
  "wokwi-pushbutton",
  "wokwi-potentiometer",
  "wokwi-photoresistor-sensor",
  "wokwi-lcd1602",
  "wokwi-lcd2004",
  "wokwi-ks2e-m-dc5",
  "cp-opto-relay",
  "cp-diode-1n4007",
  "cp-l298n",
  "cp-dc-motor",
]);

/** GPIOs whose board-esp32-devkit-c-v4 pin is not named by its number (wokwi-boards board.json). */
const WOKWI_NAMED_PINS: Readonly<Record<number, string>> = {
  1: "TX",
  3: "RX",
  6: "CLK",
  7: "D0",
  8: "D1",
  9: "D2",
  10: "D3",
  11: "CMD",
  36: "VP",
  39: "VN",
};
const WOKWI_NUMBERED_PINS: readonly number[] = [
  0, 2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35,
];

/** Pin name of a GPIO in "esp:<pin>" (23 → "23", 1 → "TX"), or null when the 38-pin header has no such GPIO. */
export function wokwiPinForGpio(gpio: number): string | null {
  return WOKWI_NAMED_PINS[gpio] ?? (WOKWI_NUMBERED_PINS.includes(gpio) ? String(gpio) : null);
}

/** Wokwi treats top/left as 0 and attrs as {} when omitted. */
export const WokwiPartSchema = z.strictObject({
  type: WokwiPartTypeSchema,
  id: z.string().regex(/^[A-Za-z0-9_-]+$/, "part id must be letters, digits, _ or -"),
  top: z.number().optional(),
  left: z.number().optional(),
  rotate: z.number().optional(),
  attrs: z.record(z.string(), z.string()).optional(),
});

/** "<partId>:<pin>", or the serial monitor rx/tx endpoints LAB01 diagram.json wires to. */
export const WokwiEndpointSchema = z
  .string()
  .regex(
    /^(?:[A-Za-z0-9_-]+:[A-Za-z0-9_.+-]+|\$serial:(?:rx|tx))$/,
    "endpoint must be <partId>:<pin> or $serial:rx / $serial:tx",
  );

/** [from, to, wire color, optional routing hints]. */
export const WokwiConnectionSchema = z.tuple([
  WokwiEndpointSchema,
  WokwiEndpointSchema,
  z.string(),
  z.array(z.string()).optional(),
]);

/** circuits/*.json — the Wokwi diagram.json format exported by packages/circuit-sim. */
export const CircuitDiagramSchema = z
  .strictObject({
    version: z.literal(1),
    author: z.string(),
    editor: z.literal("wokwi"),
    parts: z.array(WokwiPartSchema).min(1),
    connections: z.array(WokwiConnectionSchema),
    dependencies: z.record(z.string(), z.string()).optional(),
  })
  .superRefine((diagram, ctx) => {
    uniqueIds(diagram.parts, ctx, "parts");
    const ids = new Set(diagram.parts.map((part) => part.id));
    diagram.connections.forEach((connection, index) => {
      for (const end of [0, 1] as const) {
        const partId = connection[end].split(":")[0] ?? "";
        if (partId !== "$serial" && !ids.has(partId)) {
          ctx.addIssue({
            code: "custom",
            message: `endpoint "${connection[end]}" references undeclared part "${partId}"`,
            path: ["connections", index, end],
          });
        }
      }
    });
  });

export type CircuitDiagram = z.infer<typeof CircuitDiagramSchema>;
