import { z } from "zod";
import {
  EvidenceTierSchema,
  KebabSlugSchema,
  NonEmptyTextSchema,
  SchemaVersionSchema,
  StageNumberSchema,
} from "./common.ts";

export const CardIdSchema = z
  .string()
  .regex(/^CARD-[A-Z0-9]+(?:-[A-Z0-9]+)*$/, "must look like CARD-OP-BITSHIFT");

/** content/languages/<lang>/cards/*.yaml — collectible IC-Datasheet spec card (DESIGN_SYSTEM.md §3.1). */
export const CardSchema = z.strictObject({
  schemaVersion: SchemaVersionSchema,
  id: CardIdSchema,
  titleEn: NonEmptyTextSchema,
  titleTh: NonEmptyTextSchema,
  stageNumber: StageNumberSchema,
  trackIds: z.array(KebabSlugSchema).min(1),
  /** Static badge in the card corner; simulator-only proof stays E3. */
  evidenceTier: EvidenceTierSchema,
  visualKind: z.enum(["truth-table", "bit-diagram", "resistor-band", "waveform", "code-snippet"]),
  summaryTh: NonEmptyTextSchema,
  /** One short spaced-repetition question. */
  review: z.strictObject({
    questionTh: NonEmptyTextSchema,
    answerTh: NonEmptyTextSchema,
  }),
});

export type Card = z.infer<typeof CardSchema>;
