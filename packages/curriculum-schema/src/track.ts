import { z } from "zod";
import { KebabSlugSchema, NonEmptyTextSchema, SchemaVersionSchema } from "./common.ts";

/** A lesson's workbench. code-and-memory: Stdin/Stdout console + memory visualizer. code-and-circuit: Virtual ESP32 bench. */
export const WorkbenchModeSchema = z.enum(["code-and-memory", "code-and-circuit"]);

/** Runner profile in packages/code-runner: main() + stdio.h, or setup()/loop() on Arduino-ESP32. A run is never "hybrid". */
export const ExecutionProfileSchema = z.enum(["standard-c", "arduino-esp32"]);

const trackBase = {
  schemaVersion: SchemaVersionSchema,
  id: KebabSlugSchema,
  languageId: KebabSlugSchema,
  titleEn: NonEmptyTextSchema,
  titleTh: NonEmptyTextSchema,
  moduleIds: z.array(KebabSlugSchema).min(1),
};

/** content/languages/<lang>/tracks/<id>/track.yaml — only these mode/profile pairs are valid; each lesson of a hybrid track picks its own workbenchMode. */
export const TrackManifestSchema = z.discriminatedUnion("workbenchMode", [
  z.strictObject({
    ...trackBase,
    workbenchMode: z.literal("code-and-memory"),
    executionProfile: z.literal("standard-c"),
  }),
  z.strictObject({
    ...trackBase,
    workbenchMode: z.literal("code-and-circuit"),
    executionProfile: z.literal("arduino-esp32"),
  }),
  z.strictObject({
    ...trackBase,
    workbenchMode: z.literal("hybrid"),
    executionProfile: z.literal("hybrid"),
  }),
]);

export type WorkbenchMode = z.infer<typeof WorkbenchModeSchema>;
export type ExecutionProfile = z.infer<typeof ExecutionProfileSchema>;
export type TrackManifest = z.infer<typeof TrackManifestSchema>;
