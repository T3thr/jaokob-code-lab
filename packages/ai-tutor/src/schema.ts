// Tutor contracts (FR-AI-001, jaokob-mascot-and-ai.md §3.1, §4.3). Client-safe: no SDK, no secrets.
import { FallbackHintsSchema } from "@cp/curriculum-schema";
import { MASCOT_STATES } from "@cp/mascot-jaokob";
import { z } from "zod";

/** Structured Output of every tutor turn, online or offline. */
export const TutorResponseSchema = z.strictObject({
  mascot_state: z.enum(MASCOT_STATES),
  hint_tier_used: z.number().int().min(0).max(3),
  reply_th: z.string().min(1).describe("คำตอบภาษาไทยผสมศัพท์เทคนิคอังกฤษ สไตล์เจ้ากบ"),
  follow_up_question_th: z.string().min(1).describe("คำถามสั้น 1 ข้อชวนผู้เรียนคิดต่อ"),
  referenced_pins: z.array(z.number().int().min(0).max(39)).optional(),
});
export type TutorResponse = z.infer<typeof TutorResponseSchema>;
export const TUTOR_RESPONSE_SCHEMA = TutorResponseSchema.toJSONSchema();

/**
 * One learner turn as the browser sends it to the BFF (Layer 3 source). This is a trust boundary:
 * parse it before use. Caps keep a hostile client from inflating the prompt. The offline engine
 * reads hintTier, fallbackHints and checksPassed as given, but @cp/ai-tutor/server replaces them
 * with TutorServerContext values and keys quotas on the server's learnerId, never sessionId.
 */
export const TutorTurnSchema = z.strictObject({
  sessionId: z.string().min(1).max(128),
  lessonId: z.string().min(1).max(128),
  trackId: z.string().min(1).max(64),
  message: z.string().max(4000),
  /** Tier the learner has unlocked with the Segmented Control: 0 = none yet. */
  hintTier: z.number().int().min(0).max(3),
  /** Depth mode the learner reads in: 1 พื้นฐาน, 2 ลงลึก, 3 มืออาชีพ. A preference: it unlocks nothing. */
  depthTier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  activeFile: z.string().max(128).default("sketch.ino"),
  activeCode: z.string().max(20_000).default(""),
  diagnostics: z.array(z.string().max(500)).max(50).default([]),
  /** Consecutive failed compiles, a frustration signal. */
  compileErrorStreak: z.number().int().min(0).max(1000).default(0),
  /** The lesson's deterministic checks passed (right output, reason still unverified). */
  checksPassed: z.boolean().default(false),
  /** Simulated GPIO snapshot from @cp/circuit-sim, for read_circuit_pin_state. */
  pinStates: z
    .array(
      z.strictObject({
        gpio: z.number().int().min(0).max(39),
        mode: z.string().max(16),
        level: z.string().max(16),
        // Wide on purpose: an over-voltage snapshot must reach the safety check, not fail validation.
        voltage: z.number().min(-48).max(48).optional(),
      }),
    )
    .max(40)
    .default([]),
  /** guidedLab.fallbackHints of the active lesson.yaml. */
  fallbackHints: FallbackHintsSchema.optional(),
  /** Lexicon of the active lesson, for get_lesson_lexicon_entry. */
  lexicon: z
    .array(
      z.strictObject({
        term: z.string().max(64),
        ipa: z.string().max(64),
        thaiPhonetic: z.string().max(64).optional(),
        meaningTh: z.string().max(500),
      }),
    )
    .max(100)
    .default([]),
  previousInteractionId: z.string().max(256).optional(),
});
export type TutorTurn = z.infer<typeof TutorTurnSchema>;
export type TutorTurnInput = z.input<typeof TutorTurnSchema>;
