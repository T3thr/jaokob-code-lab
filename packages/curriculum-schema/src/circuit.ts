import { z } from "zod";
import { uniqueIds } from "./common.ts";

// shortcut: Bench Tier 1 part types only, extend when Stage 4–6 actuators (potentiometer, LDR, relay, LCD) land in Phase 2
export const WokwiPartTypeSchema = z.enum([
  "board-esp32-devkit-c-v4",
  "wokwi-led",
  "wokwi-resistor",
  "wokwi-pushbutton",
]);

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
