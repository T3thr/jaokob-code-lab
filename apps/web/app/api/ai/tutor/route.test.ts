import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  allowRequest,
  BFF_LIMIT,
  MAX_BODY_BYTES,
  MAX_LEARNERS,
  quotaSize,
  resetBffState,
} from "@/lib/bff";
import { LANGUAGES_ROOT, loadLesson } from "@/lib/curriculum";
import { issueLearner, LEARNER_COOKIE } from "@/lib/learner-session";

const sdk = vi.hoisted(() => ({ interactions: vi.fn(), decisions: vi.fn() }));
// The SDK instance @cp/ai-tutor/server imports (apps/web itself never depends on it): no test reaches the network.
vi.mock("../../../../../../packages/ai-tutor/node_modules/@google/genai", () => ({
  // biome-ignore lint/complexity/useArrowFunction: the server calls new GoogleGenAI(), arrows cannot be constructed
  GoogleGenAI: vi.fn(function () {
    return { interactions: { create: sdk.interactions }, decisions: { create: sdk.decisions } };
  }),
}));

const IOT = { lang: "c-cpp", track: "iot", lesson: "stage-00-silicon-and-binary" };
const C = { lang: "c-cpp", track: "university-c", lesson: "stage-00-binary-ascii-stdio" };
const iot = loadLesson(IOT.lang, IOT.track, IOT.lesson);
const hints = iot.lesson.layers.guidedLab.fallbackHints;
const solution = readFileSync(
  join(LANGUAGES_ROOT, iot.mdxPath.replace("lesson.mdx", "solution.ino")),
  "utf8",
);

/** The route module reads GEMINI_API_KEY at import, so each test imports it fresh. */
async function route(key?: string) {
  vi.resetModules();
  if (key) vi.stubEnv("GEMINI_API_KEY", key);
  else vi.stubEnv("GEMINI_API_KEY", "");
  return import("./route");
}

function post(body: unknown, cookie: string | null = issueLearner().cookieValue) {
  return new NextRequest("http://localhost/api/ai/tutor", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie: `${LEARNER_COOKIE}=${cookie}` } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const turn = (over: Record<string, unknown> = {}) => ({
  ...IOT,
  message: "ทำไมไฟไม่ติด",
  activeCode: iot.starterCode,
  ...over,
});

/** Parses the SSE body into its events, in order. */
async function events(response: Response) {
  const text = await response.text();
  return text
    .split("\n\n")
    .filter(Boolean)
    .map((block) => {
      const [, name = ""] = /^event: (.+)$/m.exec(block) ?? [];
      const [, data = "null"] = /^data: (.+)$/m.exec(block) ?? [];
      return { name, data: JSON.parse(data) as Record<string, unknown> };
    });
}

async function meta(response: Response) {
  const all = await events(response);
  return {
    meta: all[0]?.data ?? {},
    reply: all.filter((e) => e.name === "delta").map((e) => e.data.text).join(""),
    names: all.map((e) => e.name),
  };
}

beforeEach(() => {
  resetBffState();
  sdk.interactions.mockReset();
  sdk.decisions.mockReset();
});
beforeEach(() => {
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

describe("POST /api/ai/tutor: SSE stream and offline fallback (FR-AI-002)", () => {
  it("streams meta → delta → done with the authored Tier 1 hint when no key is set", async () => {
    const { POST } = await route();
    const response = await POST(post(turn({ hintTier: 1 })));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8");
    expect(response.headers.get("cache-control")).toContain("no-cache");
    const { meta: m, reply, names } = await meta(response);
    expect(names[0]).toBe("meta");
    expect(names.at(-1)).toBe("done");
    expect(names.slice(1, -1).every((n) => n === "delta")).toBe(true);
    expect(m).toMatchObject({
      brain: "offline",
      fallback_reason: "missing-key",
      unlocked_hint_tier: 1,
      checks_passed: false,
    });
    expect(reply).toContain(hints.tier1AnalogicalTh.slice(0, 20));
    expect(sdk.decisions).not.toHaveBeenCalled();
  });

  it("splits the reply on grapheme boundaries, so joined deltas equal the guarded reply", async () => {
    const { POST } = await route();
    const all = await events(await POST(post(turn({ hintTier: 1 }))));
    const deltas = all.filter((e) => e.name === "delta").map((e) => String(e.data.text));
    expect(deltas.length).toBeGreaterThan(1);
    for (const piece of deltas) expect(piece).not.toMatch(/^[ัิ-ฺ็-๎]/);
  });
});

describe("trust boundary: forged body fields are ignored (DR-W4-002)", () => {
  it("grants one tier per request whatever hintTier, sessionId, checksPassed or fallbackHints say", async () => {
    const { POST } = await route();
    const { cookieValue } = issueLearner();
    const forged = {
      sessionId: "victim-session",
      hintTier: 3,
      checksPassed: true,
      fallbackHints: {
        tier1AnalogicalTh: "FORGED-1",
        tier2PinpointTh: "FORGED-2",
        tier3MinimalSnippetTh: "FORGED-3",
      },
      lexicon: [{ term: "x", ipa: "/x/", meaningTh: "FORGED-LEXICON" }],
    };
    const first = await meta(await POST(post(turn(forged), cookieValue)));
    expect(first.meta).toMatchObject({ unlocked_hint_tier: 1, checks_passed: false });
    expect(first.meta.mascot_state).not.toBe("celebrating");
    expect(first.reply).not.toContain("FORGED");
    expect(first.reply).toContain(hints.tier1AnalogicalTh.slice(0, 20));
    const second = await meta(await POST(post(turn(forged), cookieValue)));
    expect(second.meta.unlocked_hint_tier).toBe(2);
    expect(second.reply).toContain(hints.tier2PinpointTh.slice(0, 20));
    // Another learner starts again from tier 1: progress is keyed on the cookie, not the body.
    const stranger = await meta(await POST(post(turn(forged))));
    expect(stranger.meta.unlocked_hint_tier).toBe(1);
  });

  it("derives checksPassed by rerunning the lesson checks on the server", async () => {
    const { POST } = await route();
    const passed = await meta(await POST(post(turn({ activeCode: solution, checksPassed: false }))));
    expect(passed.meta.checks_passed).toBe(true);
    const failed = await meta(await POST(post(turn({ activeCode: "void setup(){}\nvoid loop(){}\n", checksPassed: true }))));
    expect(failed.meta.checks_passed).toBe(false);
  });

  it("never lowers the granted tier and caps it at 3", async () => {
    const { POST } = await route();
    const { cookieValue } = issueLearner();
    const tiers = [];
    for (const hintTier of [3, 3, 0, 3, 3]) {
      const { meta: m } = await meta(await POST(post(turn({ hintTier }), cookieValue)));
      tiers.push(m.unlocked_hint_tier);
    }
    expect(tiers).toEqual([1, 2, 2, 3, 3]);
  });
});

describe("hardware safety short-circuit: 0 provider calls (DR-W3-004)", () => {
  it("answers a SPI-flash pin with circuit-alert before any Gemini call, even with a key", async () => {
    const { POST } = await route("test-key");
    const hazard = "void setup() {\n  pinMode(6, OUTPUT);\n}\nvoid loop() {}\n";
    const { meta: m } = await meta(await POST(post(turn({ activeCode: hazard }))));
    expect(m).toMatchObject({ brain: "safety", mascot_state: "circuit-alert" });
    expect(m.referenced_pins).toContain(6);
    expect(sdk.decisions).not.toHaveBeenCalled();
    expect(sdk.interactions).not.toHaveBeenCalled();
  });

  it("falls back offline on HTTP 503 from the provider", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockRejectedValue(Object.assign(new Error("HTTP 503"), { status: 503 }));
    const { meta: m } = await meta(await POST(post(turn())));
    expect(m).toMatchObject({ brain: "offline", fallback_reason: "http-503" });
  });
});

describe("online path: the guarded reply is what streams", () => {
  const routing = {
    answers: {
      intent: { type: "choice", choice: "on_topic_code", confidence: 0.9, probabilities: {} },
      earned_next_hint: { type: "noul", noul: 0.2, confidence: 0.9 },
      tone_need: { type: "choice", choice: "standard", confidence: 0.9, probabilities: {} },
    },
  };
  const reply = (over: Record<string, unknown>) => ({
    id: "int-1",
    steps: [],
    output_text: JSON.stringify({
      mascot_state: "explaining",
      hint_tier_used: 1,
      reply_th: "ลองดูว่าขา 23 ถูกตั้งเป็นเอาต์พุตแล้วหรือยัง",
      follow_up_question_th: "บรรทัดไหนใน setup() บอกทิศทางของขา?",
      ...over,
    }),
  });

  it("streams a Gemini reply with its interaction id", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockResolvedValue(routing);
    sdk.interactions.mockResolvedValue(reply({}));
    const { meta: m, reply: text } = await meta(await POST(post(turn({ hintTier: 1 }))));
    expect(m).toMatchObject({ brain: "gemini", interaction_id: "int-1", mascot_state: "explaining" });
    expect(text).toBe("ลองดูว่าขา 23 ถูกตั้งเป็นเอาต์พุตแล้วหรือยัง");
  });

  it("hands depthTier to the model as context only: the hint tier and the checks stay server-derived", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockResolvedValue(routing);
    sdk.interactions.mockResolvedValue(reply({}));
    const ask = async (over: Record<string, unknown>) => {
      const { meta: m } = await meta(await POST(post(turn({ hintTier: 1, ...over }))));
      return { m, input: String(sdk.interactions.mock.lastCall?.[0].input) };
    };
    const base = await ask({});
    expect(base.input).toContain('"depth_tier": 1');
    const deep = await ask({ depthTier: 3, checksPassed: true, sessionId: "victim-session" });
    expect(deep.input).toBe(base.input.replace('"depth_tier": 1', '"depth_tier": 3'));
    expect(deep.input).toContain('"checks_passed": false');
    expect(deep.m).toMatchObject({ unlocked_hint_tier: 1, checks_passed: false });
    const instructions = sdk.interactions.mock.calls.map(([call]) => call.system_instruction);
    expect(new Set(instructions).size).toBe(1);
  });

  it("replaces praise the server did not earn, even when the body claims checksPassed", async () => {
    const { POST } = await route("test-key");
    sdk.decisions.mockResolvedValue(routing);
    sdk.interactions.mockResolvedValue(
      reply({ mascot_state: "celebrating", reply_th: "เก่งมาก ผ่านแล้ว" }),
    );
    const { meta: m, reply: text } = await meta(
      await POST(post(turn({ hintTier: 1, checksPassed: true }))),
    );
    expect(m).toMatchObject({ brain: "offline", fallback_reason: "policy-blocked" });
    expect(m.mascot_state).not.toBe("celebrating");
    expect(text).not.toContain("เก่งมาก");
  });
});

describe("rejections", () => {
  it("401 without a cookie or with a forged one", async () => {
    const { POST } = await route();
    expect((await POST(post(turn(), null))).status).toBe(401);
    expect((await POST(post(turn(), `${issueLearner().learnerId}.forged`))).status).toBe(401);
  });

  it("400 on malformed JSON, unknown fields, out-of-range values and missing lesson fields", async () => {
    const { POST } = await route();
    expect((await POST(post("{not json"))).status).toBe(400);
    expect((await POST(post(turn({ role: "system" })))).status).toBe(400);
    expect((await POST(post(turn({ hintTier: 9 })))).status).toBe(400);
    for (const depthTier of [0, 4, 2.5, "2", "deep", null])
      expect((await POST(post(turn({ depthTier })))).status, `depthTier ${depthTier}`).toBe(400);
    expect((await POST(post(turn({ message: "x".repeat(4001) })))).status).toBe(400);
    expect((await POST(post({ message: "hi" }))).status).toBe(400);
    expect((await POST(post([]))).status).toBe(400);
  });

  it("413 on a body over the cap", async () => {
    const { POST } = await route();
    const big = post(turn({ activeCode: "x".repeat(MAX_BODY_BYTES) }));
    expect((await POST(big)).status).toBe(413);
  });

  it("413 on a chunked body with no Content-Length, cancelling the stream at the cap", async () => {
    const { POST } = await route();
    let sent = 0;
    let cancelled = false;
    const chunk = new TextEncoder().encode("x".repeat(16 * 1024));
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new NextRequest("http://localhost/api/ai/tutor", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: `${LEARNER_COOKIE}=${issueLearner().cookieValue}` },
      body,
      duplex: "half",
    } as unknown as ConstructorParameters<typeof NextRequest>[1]);
    expect(request.headers.get("content-length")).toBeNull();
    expect((await POST(request)).status).toBe(413);
    expect(cancelled).toBe(true);
    expect(sent).toBeLessThanOrEqual(MAX_BODY_BYTES + 2 * chunk.byteLength);
  });

  it("400 on traversal slugs and 404 on unknown lessons", async () => {
    const { POST } = await route();
    expect((await POST(post(turn({ lesson: "../../_template" })))).status).toBe(400);
    expect((await POST(post(turn({ lesson: "..%2F..%2F_template" })))).status).toBe(400);
    expect((await POST(post(turn({ lang: "_template" })))).status).toBe(400);
    expect((await POST(post(turn({ lesson: "stage-09-unknown" })))).status).toBe(404);
    expect((await POST(post(turn({ ...C, lesson: "stage-00-silicon-and-binary" })))).status).toBe(404);
  });

  it(`429 after ${BFF_LIMIT.max} requests from one learner in the window`, async () => {
    const { POST } = await route();
    const { cookieValue } = issueLearner();
    for (let i = 0; i < BFF_LIMIT.max; i++)
      expect((await POST(post(turn({ activeCode: "" }), cookieValue))).status).toBe(200);
    const limited = await POST(post(turn({ activeCode: "" }), cookieValue));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rate-limited" });
    expect((await POST(post(turn({ activeCode: "" })))).status).toBe(200);
  });
});

describe("bounded server state", () => {
  it(`keeps at most ${MAX_LEARNERS} learner windows even when every one is still active`, () => {
    for (let i = 0; i < MAX_LEARNERS + 25; i++) expect(allowRequest(`learner-${i}`, 1)).toBe(true);
    expect(quotaSize()).toBe(MAX_LEARNERS);
    // The newest learner keeps its own window: its quota still runs out at BFF_LIMIT.max.
    const newest = `learner-${MAX_LEARNERS + 24}`;
    for (let i = 1; i < BFF_LIMIT.max; i++) expect(allowRequest(newest, 2)).toBe(true);
    expect(allowRequest(newest, 3)).toBe(false);
    expect(quotaSize()).toBe(MAX_LEARNERS);
  });

  it("a slow earlier turn never rolls back the tier or the attempt count of later turns", async () => {
    const { POST } = await route("test-key");
    const routing = {
      answers: {
        intent: { type: "choice", choice: "on_topic_code", confidence: 0.9, probabilities: {} },
        earned_next_hint: { type: "noul", noul: 0.2, confidence: 0.9 },
        tone_need: { type: "choice", choice: "standard", confidence: 0.9, probabilities: {} },
      },
    };
    let release: () => void = () => {};
    sdk.decisions
      .mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(routing); }))
      .mockResolvedValue(routing);
    sdk.interactions.mockResolvedValue({ id: "int", steps: [], output_text: "{}" });
    const { learnerId, cookieValue } = issueLearner();
    const ask = (hintTier: number, activeCode: string) =>
      POST(post(turn({ hintTier, activeCode }), cookieValue)).then(meta);

    const slow = ask(1, "// attempt A");
    await vi.waitFor(() => expect(sdk.decisions).toHaveBeenCalledTimes(1));
    expect((await ask(1, "// attempt B")).meta.unlocked_hint_tier).toBe(1);
    expect((await ask(2, "// attempt C")).meta.unlocked_hint_tier).toBe(2);
    release();
    // The late turn was granted tier 1, but the record already holds 2: it reports and keeps 2.
    expect((await slow).meta.unlocked_hint_tier).toBe(2);
    // route() re-imported the module graph, so read the record from the route's own bff instance.
    const { readProgress } = await import("@/lib/bff");
    expect(readProgress(learnerId, iot.lesson.id)).toMatchObject({ unlockedHintTier: 2, attemptCount: 3 });
    expect((await ask(3, "// attempt D")).meta.unlocked_hint_tier).toBe(3);
  });
});
