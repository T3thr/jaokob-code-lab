import { z } from "zod";
import {
  EvidenceTierSchema,
  NonEmptyTextSchema,
  RelativePathSchema,
  Sha256HexSchema,
  Timestamp07Schema,
  uniqueIds,
} from "./common.ts";

const itemBase = {
  id: z.string().regex(/^RAW-\d{8}-\d{3}$/, "must look like RAW-20261204-001"),
  filename: NonEmptyTextSchema,
  sha256: Sha256HexSchema,
  agent_id: NonEmptyTextSchema,
  evidence_tier: EvidenceTierSchema,
  source_origin: NonEmptyTextSchema,
  source_url: NonEmptyTextSchema,
  queued_at: Timestamp07Schema,
  target_files: z.array(RelativePathSchema).optional(),
  error_notes: z.string().optional(),
};
const archived = {
  ...itemBase,
  verified_at: Timestamp07Schema,
  ingested_at: Timestamp07Schema,
  target_files: z.array(RelativePathSchema).min(1),
  changelog_entry: z
    .string()
    .regex(/^docs\/changelog\/\d{4}-\d{2}\/\d{4}-\d{2}-\d{2}-\d{4}-[a-z0-9-]+\.md$/),
};

/** Later states require the timestamps and outputs the earlier stages produced. */
export const IngestionItemSchema = z.discriminatedUnion("state", [
  z.strictObject({ ...itemBase, state: z.literal("queued") }),
  z.strictObject({ ...itemBase, state: z.literal("analyzing") }),
  z.strictObject({ ...itemBase, state: z.literal("verified"), verified_at: Timestamp07Schema }),
  z.strictObject({ ...archived, state: z.literal("ingested") }),
  z.strictObject({ ...archived, state: z.literal("superseded") }),
]);

/** raw/INGESTION_LEDGER.yaml */
export const IngestionLedgerSchema = z
  .strictObject({
    schema_version: z.literal("1.0.0"),
    updated_at: Timestamp07Schema,
    allowed_states: z.tuple([
      z.literal("queued"),
      z.literal("analyzing"),
      z.literal("verified"),
      z.literal("ingested"),
      z.literal("superseded"),
    ]),
    items: z.array(IngestionItemSchema),
  })
  .superRefine((ledger, ctx) => uniqueIds(ledger.items, ctx, "items"));

export type IngestionItem = z.infer<typeof IngestionItemSchema>;
export type IngestionLedger = z.infer<typeof IngestionLedgerSchema>;
