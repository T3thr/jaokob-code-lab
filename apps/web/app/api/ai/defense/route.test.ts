import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BFF_LIMIT, resetBffState } from "@/lib/bff";
import { loadLesson } from "@/lib/curriculum";
import { issueLearner, LEARNER_COOKIE } from "@/lib/learner-session";

const sdk = vi.hoisted(() => ({ decisions: vi.fn() }));
// The SDK instance @cp/ai-tutor/server imports (apps/web itself never depends on it): no test reaches the network.
vi.mock("../../../../../../packages/ai-tutor/node_modules/@google/genai", () => ({
  // biome-ignore lint/complexity/useArrowFunction: the server calls new GoogleGenAI(), arrows cannot be constructed
  GoogleGenAI: vi.fn(function () {
    return { interactions: { create: vi.fn() }, decisions: { create: sdk.decisions } };
  }),
}));

const LESSON = { lang: "c-cpp", track: "university-c", lesson: "stage-01-types-memory-buffer" };
const explanation = "scanf อ่านตัวเลขแล้วทิ้ง \\n ไว้ใน stdin บัฟเฟอร์ การอ่านครั้งถัดไปจึงเจอมันก่อน";

async function route(key = "") {
  vi.resetModules();
  vi.stubEnv("GEMINI_API_KEY", key);
  return import("./route");
}

const post = (body: unknown, cookie: string | null = issueLearner().cookieValue) =>
  new NextRequest("http://localhost/api/ai/defense", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie: `${LEARNER_COOKIE}=${cookie}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const score = (value: number, confidence = 0.9) => ({
  type: "score",
  score: value,
  confidence,
  probabilities: {},
  legend: {},
});

beforeEach(() => {
  resetBffState();
  sdk.decisions.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("network is off in tests"))),
  );
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/ai/defense", () => {
  it("answers a structured 503 without a key, before any provider call", async () => {
    const { POST } = await route();
    const response = await POST(post({ ...LESSON, explanation }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ available: false, reason: "missing-key" });
    expect(sdk.decisions).not.toHaveBeenCalled();
  });

  it("grades with the server's challenge prompt, never a concept from the body", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockResolvedValue({
      answers: {
        conceptual_accuracy: score(4),
        edge_case_awareness: score(3),
        terminology_clarity: score(2),
      },
    });
    const response = await POST(post({ ...LESSON, explanation }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      available: true,
      grade: {
        scores: { conceptual_accuracy: 4, edge_case_awareness: 3, terminology_clarity: 2 },
        total: 9,
        minConfidence: 0.9,
        passed: true,
        needsProbe: false,
      },
    });
    const { lesson } = loadLesson(LESSON.lang, LESSON.track, LESSON.lesson);
    const input = sdk.decisions.mock.calls[0]?.[0].input as string;
    expect(input).toContain(lesson.layers.professorDefense.challengePromptTh);
    expect(input).toContain(`Lesson: ${lesson.id}`);
  });

  it("answers 503 unavailable when the judge is down (HTTP 429/503 or offline)", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockRejectedValue(Object.assign(new Error("HTTP 429"), { status: 429 }));
    const response = await POST(post({ ...LESSON, explanation }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ available: false, reason: "unavailable" });
  });

  it("rejects bad sessions, bodies and lesson paths", async () => {
    const { POST } = await route();
    expect((await POST(post({ ...LESSON, explanation }, null))).status).toBe(401);
    expect((await POST(post("{"))).status).toBe(400);
    expect((await POST(post({ ...LESSON, explanation: "   " }))).status).toBe(400);
    expect((await POST(post({ ...LESSON, explanation, conceptTh: "forged" }))).status).toBe(400);
    expect((await POST(post({ ...LESSON, explanation: "x".repeat(8001) }))).status).toBe(400);
    expect((await POST(post({ ...LESSON, lesson: "../../_template", explanation }))).status).toBe(400);
    expect((await POST(post({ ...LESSON, lesson: "stage-09-x", explanation }))).status).toBe(404);
  });

  it(`answers 503 rate-limited past ${BFF_LIMIT.max} requests`, async () => {
    const { POST } = await route();
    const { cookieValue } = issueLearner();
    for (let i = 0; i < BFF_LIMIT.max; i++) await POST(post({ ...LESSON, explanation }, cookieValue));
    const limited = await POST(post({ ...LESSON, explanation }, cookieValue));
    expect(limited.status).toBe(503);
    expect(await limited.json()).toEqual({ available: false, reason: "rate-limited" });
  });
});
