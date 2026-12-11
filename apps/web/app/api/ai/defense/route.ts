// POST /api/ai/defense: Professor Defense rubric (gemini-decision-1). A free-text explanation cannot
// be graded offline, so every unavailable path answers a structured 503 the Studio can offer to retry.
import { createTutorServer } from "@cp/ai-tutor/server";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { allowRequest, errorResponse, jsonError, learnerOf, readBody } from "@/lib/bff";
import { loadLesson } from "@/lib/curriculum";

const tutor = createTutorServer();

/** The concept comes from lesson.yaml on the server; the browser sends only the explanation. */
const DefenseRequestSchema = z.strictObject({
  lang: z.string().max(64),
  track: z.string().max(64),
  lesson: z.string().max(64),
  explanation: z.string().trim().min(1).max(8000),
});

const unavailable = (reason: "missing-key" | "rate-limited" | "unavailable") =>
  NextResponse.json({ available: false, reason }, { status: 503 });

export async function POST(request: NextRequest) {
  const learnerId = learnerOf(request);
  if (!learnerId) return jsonError(401, "missing or invalid learner session");
  if (!allowRequest(learnerId)) return unavailable("rate-limited");
  try {
    const body = await readBody(request, DefenseRequestSchema);
    const { lesson } = loadLesson(body.lang, body.track, body.lesson);
    if (!process.env.GEMINI_API_KEY) return unavailable("missing-key");
    const grade = await tutor.gradeDefense(
      {
        lessonId: lesson.id,
        conceptTh: lesson.layers.professorDefense.challengePromptTh,
        explanation: body.explanation,
      },
      { learnerId, unlockedHintTier: 0 },
    );
    // null: offline, HTTP 429/503 or the tutor's own per-learner quota.
    return grade ? NextResponse.json({ available: true, grade }) : unavailable("unavailable");
  } catch (error) {
    return errorResponse(error);
  }
}
