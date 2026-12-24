// POST /api/ai/tutor: one JaoKob turn (routing spec §5). The cookie names the learner and content/
// supplies hints, lexicon and the checks; the browser body is only the learner's turn.
import { type TutorResponse, TutorTurnSchema } from "@cp/ai-tutor";
import { createTutorServer, type TutorTurnResult } from "@cp/ai-tutor/server";
import type { NextRequest } from "next/server";
import { ZodError, z } from "zod";
import {
  allowRequest,
  commitProgress,
  errorResponse,
  grantTier,
  jsonError,
  learnerOf,
  readBody,
  readProgress,
  trustedChecks,
} from "@/lib/bff";
import { loadLesson } from "@/lib/curriculum";

const tutor = createTutorServer();

/**
 * The TutorTurn contract plus the lesson route. sessionId, checksPassed, fallbackHints and lexicon
 * stay accepted for contract compatibility but are replaced from the cookie and content/; hintTier
 * is read only as the tier the learner asks for, and the server grants at most one more. depthTier
 * passes through as the learner's reading preference: it never changes a hint tier or a check result.
 */
const TutorRequestSchema = TutorTurnSchema.omit({
  lessonId: true,
  trackId: true,
  activeFile: true,
})
  .partial({ sessionId: true, hintTier: true })
  .extend({
    lang: z.string().max(64),
    track: z.string().max(64),
    lesson: z.string().max(64),
  });

const encoder = new TextEncoder();
const event = (name: string, data: unknown) =>
  encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);

/** Grapheme-safe pieces, so a Thai vowel or tone mark never splits from its consonant. */
function pieces(text: string, size = 24): string[] {
  const graphemes = Array.from(
    new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text),
    (s) => s.segment,
  );
  const out: string[] = [];
  for (let i = 0; i < graphemes.length; i += size) out.push(graphemes.slice(i, i + size).join(""));
  return out;
}

/** SSE: meta (state, tier, pins, brain) → delta (reply_th pieces) → done (follow-up question). */
function stream(result: TutorTurnResult, extra: { unlockedHintTier: number; checksPassed: boolean }) {
  const response: TutorResponse = result.response;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        event("meta", {
          mascot_state: response.mascot_state,
          hint_tier_used: response.hint_tier_used,
          referenced_pins: response.referenced_pins ?? [],
          brain: result.brain,
          fallback_reason: result.fallbackReason ?? null,
          interaction_id: result.interactionId ?? null,
          unlocked_hint_tier: extra.unlockedHintTier,
          checks_passed: extra.checksPassed,
        }),
      );
      for (const text of pieces(response.reply_th)) controller.enqueue(event("delta", { text }));
      controller.enqueue(event("done", { follow_up_question_th: response.follow_up_question_th }));
      controller.close();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: NextRequest) {
  const learnerId = learnerOf(request);
  if (!learnerId) return jsonError(401, "missing or invalid learner session");
  if (!allowRequest(learnerId)) return jsonError(429, "rate-limited");
  try {
    const { lang, track, lesson: lessonSlug, ...turn } = await readBody(
      request,
      TutorRequestSchema,
    );
    const bundle = loadLesson(lang, track, lessonSlug);
    const { lesson } = bundle;
    const { checksPassed, alerts } = await trustedChecks(bundle, turn.activeCode);
    const before = readProgress(learnerId, lesson.id);
    const unlockedHintTier = grantTier(before.unlockedHintTier, turn.hintTier ?? 0);
    const attempted = turn.activeCode.trim() !== "" && turn.activeCode !== before.previousCode;
    const attemptCount = before.attemptCount + (attempted ? 1 : 0);

    const result = await tutor.runTurn(
      {
        ...turn,
        sessionId: learnerId,
        lessonId: lesson.id,
        trackId: `${bundle.language.id}/${bundle.track.id}`,
        activeFile: lesson.workbenchMode === "code-and-circuit" ? "sketch.ino" : "main.c",
        hintTier: unlockedHintTier,
        fallbackHints: undefined,
        lexicon: bundle.lexicon.map((entry) => ({
          term: entry.termEn,
          ipa: entry.ipa,
          thaiPhonetic: entry.thaiPhonetic,
          meaningTh: entry.csMeaningTh,
        })),
      },
      {
        learnerId,
        unlockedHintTier,
        authoredFallbackHints: lesson.layers.guidedLab.fallbackHints,
        checksPassed,
        trustedCircuitAlerts: alerts,
        previousCode: before.previousCode,
        attemptCount,
      },
    );
    const committed = commitProgress(learnerId, lesson.id, {
      grantedTier: unlockedHintTier,
      activeCode: turn.activeCode,
    });
    return stream(result, { unlockedHintTier: committed.unlockedHintTier, checksPassed });
  } catch (error) {
    if (error instanceof ZodError) return jsonError(400, z.prettifyError(error));
    return errorResponse(error);
  }
}
