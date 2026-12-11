import { CardSchema } from "./card.ts";
import { CircuitDiagramSchema } from "./circuit.ts";
import { IngestionLedgerSchema } from "./ingestion.ts";
import { LanguageManifestSchema } from "./language.ts";
import { LessonManifestSchema } from "./lesson.ts";
import { LexiconFileSchema } from "./lexicon.ts";
import { TrackManifestSchema } from "./track.ts";

export * from "./bench-scenario.ts";
export * from "./card.ts";
export * from "./circuit.ts";
export * from "./common.ts";
export * from "./ingestion.ts";
export * from "./language.ts";
export * from "./lesson.ts";
export * from "./lexicon.ts";
export * from "./track.ts";

/** Exported to specs/schemas/<name>.schema.json (JSON Schema Draft 2020-12) by tools/verify/verify-schema.mjs. */
export const JSON_SCHEMAS = {
  language: LanguageManifestSchema,
  track: TrackManifestSchema,
  lesson: LessonManifestSchema,
  lexicon: LexiconFileSchema,
  card: CardSchema,
  circuit: CircuitDiagramSchema,
  "ingestion-ledger": IngestionLedgerSchema,
} as const;
