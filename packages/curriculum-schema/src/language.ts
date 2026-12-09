import { z } from "zod";
import { KebabSlugSchema, NonEmptyTextSchema, SchemaVersionSchema } from "./common.ts";

/** content/languages/<id>/language.yaml */
export const LanguageManifestSchema = z.strictObject({
  schemaVersion: SchemaVersionSchema,
  id: KebabSlugSchema,
  nameEn: NonEmptyTextSchema,
  nameTh: NonEmptyTextSchema,
  /** LanguageRunnerPort adapter in packages/code-runner, e.g. "cpp-tracer". */
  runnerAdapterId: KebabSlugSchema,
  trackIds: z.array(KebabSlugSchema).min(1),
});

export type LanguageManifest = z.infer<typeof LanguageManifestSchema>;
