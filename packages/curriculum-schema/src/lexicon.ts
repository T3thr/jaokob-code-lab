import { z } from "zod";
import {
  KebabSlugSchema,
  NonEmptyTextSchema,
  SchemaVersionSchema,
  Sha256HexSchema,
  StageNumberSchema,
  uniqueIds,
} from "./common.ts";

export const PartOfSpeechSchema = z.enum([
  "noun",
  "verb",
  "adjective",
  "keyword",
  "operator",
  "acronym",
]);

/** One term of the 6-layer IPA popover (DESIGN_SYSTEM.md §3.2). */
export const LexiconEntrySchema = z.strictObject({
  id: KebabSlugSchema,
  termEn: NonEmptyTextSchema,
  partOfSpeech: PartOfSpeechSchema,
  stageNumber: StageNumberSchema,
  ipa: z.string().regex(/^\/[^/]+\/$/, "IPA must be wrapped in slashes, e.g. /ˈbaɪ.nə.ri/"),
  thaiPhonetic: NonEmptyTextSchema,
  literalRootTh: NonEmptyTextSchema,
  csMeaningTh: NonEmptyTextSchema,
  historyNoteTh: NonEmptyTextSchema,
  /** SHA-256 of the pre-generated TTS audio asset; absent until audio exists (Phase 3). */
  audioAssetHash: Sha256HexSchema.optional(),
});

/** content/languages/<lang>/lexicon/*.yaml */
export const LexiconFileSchema = z
  .strictObject({
    schemaVersion: SchemaVersionSchema,
    languageId: KebabSlugSchema,
    entries: z.array(LexiconEntrySchema).min(1),
  })
  .superRefine((file, ctx) => uniqueIds(file.entries, ctx, "entries"));

export type LexiconEntry = z.infer<typeof LexiconEntrySchema>;
export type LexiconFile = z.infer<typeof LexiconFileSchema>;
