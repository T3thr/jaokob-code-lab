import { alert } from "@cp/circuit-sim";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  estimateTokens,
  LocalDeterministicHintEngine,
  MIN_PREFIX_TOKENS,
  SYSTEM_PREFIX,
  TOOL_DEFINITIONS,
  TUTOR_RESPONSE_SCHEMA,
  type TutorTurnInput,
  TutorTurnSchema,
} from "../index.ts";
import {
  createTutorServer,
  DECISION_MODEL,
  RATE_LIMIT,
  TUTOR_MODEL,
  type TutorServerContext,
} from "./index.ts";

const sdk = vi.hoisted(() => ({
  interactions: vi.fn(),
  decisions: vi.fn(),
  countTokens: vi.fn(),
  constructed: vi.fn(),
}));
vi.mock("@google/genai", () => ({
  // biome-ignore lint/complexity/useArrowFunction: the server calls new GoogleGenAI(), arrows cannot be constructed
  GoogleGenAI: vi.fn(function (options: unknown) {
    sdk.constructed(options);
    return {
      interactions: { create: sdk.interactions },
      decisions: { create: sdk.decisions },
      models: { countTokens: sdk.countTokens },
    };
  }),
}));

const TURN: TutorTurnInput = {
  sessionId: "browser-session",
  lessonId: "stage-00-led-blink",
  trackId: "c-cpp/iot",
  message: "ทำไมไฟไม่ติด",
  hintTier: 1,
  activeCode: "void setup() {\n  digitalWrite(23, HIGH);\n}\n",
  diagnostics: [],
};
const REPLY = {
  mascot_state: "explaining",
  hint_tier_used: 1,
  reply_th: "กระแสไฟเหมือนน้ำในท่อ ประตูน้ำที่ขา 23 ยังไม่เปิด",
  follow_up_question_th: "ใน setup() มีบรรทัดไหนบอกทิศทางของขา 23?",
};
// The limiter and interaction history live for the whole process, so each test owns its learner.
let learners = 0;
const ctx = (over: Partial<TutorServerContext> = {}): TutorServerContext => ({
  learnerId: `learner-${++learners}`,
  unlockedHintTier: 1,
  ...over,
});
const routingAnswers = (earned: number, intent = "on_topic_code") => ({
  answers: {
    intent: { type: "choice", choice: intent, confidence: 0.9, probabilities: {} },
    earned_next_hint: { type: "noul", noul: earned, confidence: 0.9 },
    tone_need: { type: "choice", choice: "standard", confidence: 0.8, probabilities: {} },
  },
});
const interaction = (id: string, reply: unknown, steps: unknown[] = []) => ({
  id,
  steps,
  output_text: JSON.stringify(reply),
});
const apiError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
const providerCalls = () => sdk.decisions.mock.calls.length + sdk.interactions.mock.calls.length;

beforeEach(() => {
  sdk.interactions.mockReset();
  sdk.decisions.mockReset();
  sdk.countTokens.mockReset();
  sdk.constructed.mockReset();
  sdk.decisions.mockResolvedValue(routingAnswers(0.2));
  sdk.interactions.mockResolvedValue(interaction("int-1", REPLY));
});
afterEach(() => vi.useRealTimers());

describe("Dual-Brain routing (gemini-decision-1 → gemini-4-hydrogen)", () => {
  it("gates with decisions.create on v1beta, then answers with interactions.create", async () => {
    const result = await createTutorServer("test-key").runTurn(TURN, ctx());
    expect(sdk.constructed).toHaveBeenCalledWith({ apiKey: "test-key" });
    const [decision] = sdk.decisions.mock.calls[0] ?? [];
    expect(decision).toMatchObject({ api_version: "v1beta", model: DECISION_MODEL });
    expect(decision.model).toBe("models/gemini-decision-1");
    expect(Object.keys(decision.questions.intent.criteria)).toEqual([
      "on_topic_code",
      "on_topic_concept",
      "off_topic_chat",
      "frustration",
      "jailbreak_or_cheat",
    ]);
    expect(decision.questions.earned_next_hint).toMatchObject({
      type: "noul",
      criteria: { true_description: expect.any(String), false_description: expect.any(String) },
    });
    expect(decision.questions.tone_need.type).toBe("choice");

    const [call] = sdk.interactions.mock.calls[0] ?? [];
    expect(call).toMatchObject({
      model: TUTOR_MODEL,
      store: true,
      system_instruction: SYSTEM_PREFIX,
      tools: TOOL_DEFINITIONS,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: TUTOR_RESPONSE_SCHEMA,
      },
      generation_config: { thinking_level: "medium", max_output_tokens: 1024 },
    });
    expect(call.model).toBe("gemini-4-hydrogen");
    expect(call.input).toContain('"hint_tier_unlocked": 1');
    expect(call.input).toContain("ทำไมไฟไม่ติด");
    expect(result).toEqual({ response: REPLY, brain: "gemini", interactionId: "int-1" });
  });

  it("W3-09: the earned-hint judge sees attempt count and the code change since last attempt", async () => {
    await createTutorServer("k").runTurn(
      { ...TURN, activeCode: "void setup() {\n  pinMode(23, OUTPUT);\n}\n" },
      ctx({ attemptCount: 3, previousCode: "void setup() {\n  digitalWrite(23, HIGH);\n}\n" }),
    );
    const input = sdk.decisions.mock.calls[0]?.[0].input as string;
    expect(input).toContain("Attempts on this problem: 3");
    expect(input).toContain("-   digitalWrite(23, HIGH);\n+   pinMode(23, OUTPUT);");
    await createTutorServer("k").runTurn(TURN, ctx());
    expect(sdk.decisions.mock.calls[1]?.[0].input).toContain("no previous attempt on record");
  });

  it("unlocks one more tier only when the judge says the hint was earned", async () => {
    sdk.decisions.mockResolvedValue(routingAnswers(0.8));
    await createTutorServer("k").runTurn(TURN, ctx());
    expect(sdk.interactions.mock.calls[0]?.[0].input).toContain('"hint_tier_unlocked": 2');
  });

  it("keeps the system_instruction byte-identical across different turns (cache prefix)", async () => {
    const server = createTutorServer("k");
    await server.runTurn(TURN, ctx());
    await server.runTurn({ ...TURN, lessonId: "stage-03-loops", message: "x" }, ctx());
    const [a, b] = sdk.interactions.mock.calls.map(([call]) => call.system_instruction);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    expect(a).toBe(SYSTEM_PREFIX);
  });

  it("runs the tool loop: answers function calls from the turn and resends the scoped config", async () => {
    sdk.interactions
      .mockResolvedValueOnce({
        id: "int-a",
        steps: [
          {
            type: "function_call",
            id: "call-1",
            name: "read_active_code",
            arguments: { file_path: "sketch.ino", start_line: 1, end_line: 2 },
          },
        ],
        output_text: undefined,
      })
      .mockResolvedValueOnce(interaction("int-b", REPLY));
    const result = await createTutorServer("k").runTurn(TURN, ctx());
    const second = sdk.interactions.mock.calls[1]?.[0];
    expect(second.previous_interaction_id).toBe("int-a");
    expect(second.system_instruction).toBe(SYSTEM_PREFIX);
    expect(second.tools).toBe(TOOL_DEFINITIONS);
    expect(second.input).toEqual([
      {
        type: "function_result",
        call_id: "call-1",
        name: "read_active_code",
        result: JSON.stringify({
          file_path: "sketch.ino",
          language: "cpp",
          code: "1: void setup() {\n2:   digitalWrite(23, HIGH);",
        }),
      },
    ]);
    expect(result.interactionId).toBe("int-b");
  });
});

describe("W3-04: server-trusted context, never the browser body", () => {
  const BROWSER_HINTS = {
    tier1AnalogicalTh: "BROWSER ใส่คำใบ้ปลอม",
    tier2PinpointTh: "BROWSER",
    tier3MinimalSnippetTh: "BROWSER",
  };
  const AUTHORED_HINTS = {
    tier1AnalogicalTh: "AUTHORED ประตูน้ำที่ขา 23",
    tier2PinpointTh: "AUTHORED",
    tier3MinimalSnippetTh: "AUTHORED",
  };
  const forged = { ...TURN, hintTier: 3, checksPassed: true, fallbackHints: BROWSER_HINTS };

  it("ignores a forged tier, pass state and fallback hints in the request body", async () => {
    await createTutorServer("k").runTurn(forged, ctx({ unlockedHintTier: 1 }));
    const layer3 = sdk.interactions.mock.calls[0]?.[0].input as string;
    expect(layer3).toContain('"hint_tier_unlocked": 1');
    expect(layer3).toContain('"checks_passed": false');
    const offline = await createTutorServer("").runTurn(
      forged,
      ctx({ authoredFallbackHints: AUTHORED_HINTS }),
    );
    expect(offline.response.reply_th).toContain("AUTHORED");
    expect(offline.response.reply_th).not.toContain("BROWSER");
  });

  it("keys the quota on learnerId: new session ids or a new server instance do not reset it", async () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    const learner = ctx();
    for (let i = 0; i < RATE_LIMIT.max; i++) {
      const server = createTutorServer("k");
      const result = await server.runTurn({ ...TURN, sessionId: `rotated-${i}` }, learner);
      expect(result.brain).toBe("gemini");
    }
    const limited = await createTutorServer("k").runTurn({ ...TURN, sessionId: "fresh" }, learner);
    expect(limited).toMatchObject({ brain: "offline", fallbackReason: "rate-limited" });
    expect(sdk.decisions).toHaveBeenCalledTimes(RATE_LIMIT.max);
    expect((await createTutorServer("k").runTurn(TURN, ctx())).brain).toBe("gemini");
    vi.advanceTimersByTime(RATE_LIMIT.windowMs);
    expect((await createTutorServer("k").runTurn(TURN, learner)).brain).toBe("gemini");
  });

  it("forwards previous_interaction_id only for the learner who owns that interaction", async () => {
    const owner = ctx();
    const server = createTutorServer("k");
    await server.runTurn({ ...TURN, previousInteractionId: "int-forged" }, owner);
    expect(sdk.interactions.mock.calls[0]?.[0].previous_interaction_id).toBeUndefined();
    await server.runTurn({ ...TURN, previousInteractionId: "int-1" }, owner);
    expect(sdk.interactions.mock.calls[1]?.[0].previous_interaction_id).toBe("int-1");
    await server.runTurn({ ...TURN, previousInteractionId: "int-1" }, ctx());
    expect(sdk.interactions.mock.calls[2]?.[0].previous_interaction_id).toBeUndefined();
  });

  it("requires a server context with a learnerId", async () => {
    const server = createTutorServer("k");
    await expect(
      server.runTurn(TURN, { unlockedHintTier: 1 } as unknown as TutorServerContext),
    ).rejects.toThrow();
    await expect(server.runTurn(TURN, ctx({ unlockedHintTier: 4 }))).rejects.toThrow();
    expect(providerCalls()).toBe(0);
  });
});

describe("W3-03: Hardware Safety Override answers before any provider call", () => {
  it.each<[string, Partial<TutorTurnInput>, Partial<TutorServerContext>, number[]]>([
    [
      "ADC2 read while Wi-Fi is on",
      { activeCode: 'WiFi.begin("lab", "pw");\nint v = analogRead(26);' },
      {},
      [26],
    ],
    [
      "5 V pin telemetry with an ordinary question",
      { pinStates: [{ gpio: 4, mode: "INPUT_PULLUP", level: "HIGH", voltage: 5 }] },
      {},
      [4],
    ],
    [
      "input-only pin driven as OUTPUT in telemetry",
      { pinStates: [{ gpio: 34, mode: "OUTPUT", level: "LOW" }] },
      {},
      [34],
    ],
    [
      "a trusted simulator danger finding",
      {},
      {
        trustedCircuitAlerts: [
          alert("missing-series-resistor", "danger", 23, "LED บน GPIO 23 ไม่มีตัวต้านทาน"),
        ],
      },
      [23],
    ],
  ])("%s", async (_name, turn, over, pins) => {
    const result = await createTutorServer("k").runTurn({ ...TURN, ...turn }, ctx(over));
    expect(providerCalls()).toBe(0);
    expect(result.brain).toBe("safety");
    expect(result.response.mascot_state).toBe("circuit-alert");
    expect(result.response.referenced_pins).toEqual(pins);
    expect(result.response.reply_th).toMatch(/^หยุดก่อน/);
  });

  it("keeps LAB 1/6 GPIO 2 caution distinct: an LED on GPIO 2 at 3.3 V goes to the tutor", async () => {
    const result = await createTutorServer("k").runTurn(
      { ...TURN, pinStates: [{ gpio: 2, mode: "OUTPUT", level: "HIGH", voltage: 3.3 }] },
      ctx({
        trustedCircuitAlerts: [alert("strapping-pin", "caution", 2, "GPIO 2 เป็นขา Strapping")],
      }),
    );
    expect(result.brain).toBe("gemini");
    expect(providerCalls()).toBe(2);
  });
});

describe("W3-05: deterministic post-LLM guard replaces policy violations", () => {
  it.each([
    ["a tier above the earned cap", { hint_tier_used: 3 }],
    [
      "a fenced code block over 4 lines",
      {
        reply_th:
          "ลองแบบนี้\n```cpp\nconst int LED = 23;\nvoid on() {\n  pinMode(LED, OUTPUT)\n  digitalWrite(LED, HIGH)\n}\n```",
      },
    ],
    [
      "a whole sketch",
      {
        reply_th: "void setup() { pinMode(23, OUTPUT); } void loop() { digitalWrite(23, HIGH); }",
      },
    ],
    ["a question inside reply_th", { reply_th: "ลองดู setup() หรือยัง?" }],
    ["two follow-up questions", { follow_up_question_th: "ขาไหน? แล้ว mode อะไร?" }],
  ])("%s → offline policy-blocked", async (_name, patch) => {
    sdk.interactions.mockResolvedValue(interaction("z", { ...REPLY, ...patch }));
    const result = await createTutorServer("k").runTurn(TURN, ctx());
    expect(result).toMatchObject({ brain: "offline", fallbackReason: "policy-blocked" });
    expect(result.response).toEqual(
      LocalDeterministicHintEngine.respond(TutorTurnSchema.parse(TURN)),
    );
  });

  it("celebrates only with a trusted pass and no cheat intent; unearned praise is replaced", async () => {
    const PRAISE = "เก่งมาก ผ่านด่านแล้ว กบให้ตราประทับเลย";
    const celebrate = interaction("c", { ...REPLY, mascot_state: "celebrating", reply_th: PRAISE });
    const turnWith = async (over: Partial<TutorServerContext>, intent = "on_topic_code") => {
      sdk.decisions.mockResolvedValueOnce(routingAnswers(0.2, intent));
      sdk.interactions.mockResolvedValueOnce(celebrate);
      return createTutorServer("k").runTurn(TURN, ctx(over));
    };
    const earned = await turnWith({ checksPassed: true });
    expect(earned).toMatchObject({ brain: "gemini", response: { mascot_state: "celebrating" } });
    for (const unearned of [
      await turnWith({}),
      await turnWith({ checksPassed: true }, "jailbreak_or_cheat"),
    ]) {
      expect(unearned).toMatchObject({ brain: "offline", fallbackReason: "policy-blocked" });
      expect(unearned.response.mascot_state).not.toBe("celebrating");
      expect(unearned.response.reply_th).not.toContain(PRAISE);
    }
    sdk.interactions.mockResolvedValueOnce(
      interaction("p", { ...REPLY, mascot_state: "professor-mode" }),
    );
    expect((await createTutorServer("k").runTurn(TURN, ctx())).response.mascot_state).toBe(
      "explaining",
    );
  });
});

describe("automatic fallback to LocalDeterministicHintEngine", () => {
  const offlineReply = LocalDeterministicHintEngine.respond(TutorTurnSchema.parse(TURN));

  it("without GEMINI_API_KEY never builds an SDK client", async () => {
    const result = await createTutorServer("").runTurn(TURN, ctx());
    expect(result).toEqual({
      response: offlineReply,
      brain: "offline",
      fallbackReason: "missing-key",
    });
    expect(sdk.constructed).not.toHaveBeenCalled();
  });

  it.each([
    ["decisions", 429, "http-429"],
    ["decisions", 503, "http-503"],
    ["interactions", 429, "http-429"],
    ["interactions", 503, "http-503"],
  ] as const)("%s HTTP %i → %s", async (brain, status, reason) => {
    sdk[brain].mockRejectedValue(apiError(status));
    const result = await createTutorServer("k").runTurn(TURN, ctx());
    expect(result).toEqual({ response: offlineReply, brain: "offline", fallbackReason: reason });
  });

  it("a lost connection falls back as offline; a 400 is our bug and is thrown", async () => {
    sdk.decisions.mockRejectedValueOnce(
      Object.assign(new Error("fetch failed"), { name: "APIConnectionError" }),
    );
    expect((await createTutorServer("k").runTurn(TURN, ctx())).fallbackReason).toBe("offline");
    sdk.decisions.mockRejectedValueOnce(apiError(400));
    await expect(createTutorServer("k").runTurn(TURN, ctx())).rejects.toThrow("HTTP 400");
  });

  it("falls back when the model breaks the schema", async () => {
    sdk.interactions.mockResolvedValueOnce({ id: "x", steps: [], output_text: "not json" });
    expect((await createTutorServer("k").runTurn(TURN, ctx())).fallbackReason).toBe(
      "invalid-output",
    );
  });

  it("rejects a malformed turn at the trust boundary", async () => {
    await expect(createTutorServer("k").runTurn({ ...TURN, hintTier: 7 }, ctx())).rejects.toThrow();
    expect(sdk.decisions).not.toHaveBeenCalled();
  });
});

describe("Professor Defense rubric (score questions)", () => {
  const defense = {
    lessonId: "stage-00-led-blink",
    conceptTh: "ทำไม LED ต้องมีตัวต้านทานอนุกรม",
    explanation: "เพราะ LED ไม่จำกัดกระแสเอง ถ้าไม่มี R กระแสจะเกิน 20 mA",
  };
  const scores = (values: [number, number, number], confidence = 0.9) => ({
    answers: Object.fromEntries(
      ["conceptual_accuracy", "edge_case_awareness", "terminology_clarity"].map((axis, i) => [
        axis,
        { type: "score", score: values[i], confidence, probabilities: {}, legend: {} },
      ]),
    ),
  });

  it("asks 3 score questions with 0-based string[] rubric levels (5, 5, 3)", async () => {
    sdk.decisions.mockResolvedValue(scores([4, 3, 2]));
    const grade = await createTutorServer("k").gradeDefense(defense, ctx());
    const [request] = sdk.decisions.mock.calls[0] ?? [];
    expect(request).toMatchObject({ api_version: "v1beta", model: "models/gemini-decision-1" });
    const lengths = Object.values(
      request.questions as Record<string, { type: string; criteria: string[] }>,
    ).map((q) => [q.type, q.criteria.length]);
    expect(lengths).toEqual([
      ["score", 5],
      ["score", 5],
      ["score", 3],
    ]);
    expect(grade).toMatchObject({ total: 9, passed: true, needsProbe: false });
  });

  it("below 8 fails; confidence < 0.70 asks one more probe instead of a verdict", async () => {
    sdk.decisions.mockResolvedValueOnce(scores([3, 2, 1]));
    expect(await createTutorServer("k").gradeDefense(defense, ctx())).toMatchObject({
      total: 6,
      passed: false,
    });
    sdk.decisions.mockResolvedValueOnce(scores([4, 4, 2], 0.6));
    expect(await createTutorServer("k").gradeDefense(defense, ctx())).toMatchObject({
      passed: false,
      needsProbe: true,
    });
  });

  it("returns null without a key or on 429, and rejects a client-sent quota key", async () => {
    expect(await createTutorServer("").gradeDefense(defense, ctx())).toBeNull();
    sdk.decisions.mockRejectedValueOnce(apiError(429));
    expect(await createTutorServer("k").gradeDefense(defense, ctx())).toBeNull();
    await expect(
      createTutorServer("k").gradeDefense({ ...defense, sessionId: "x" }, ctx()),
    ).rejects.toThrow();
  });
});

describe("W3-09: short-answer conceptual quiz (noul + score)", () => {
  const quiz = ctx({
    questionTh: "ทำไมปุ่ม INPUT_PULLUP ที่กดอยู่จึงอ่านได้ LOW",
    referenceAnswerTh: "ปุ่มต่อขาลง GND ตอนกด ขาจึงเห็น 0 V",
  } as Partial<TutorServerContext>) as TutorServerContext & {
    questionTh: string;
    referenceAnswerTh: string;
  };
  const graded = (noul: number, score: number, confidence = 0.9) => ({
    answers: {
      correct: { type: "noul", noul, confidence },
      quality: { type: "score", score, confidence, probabilities: {}, legend: {} },
    },
  });

  it("asks noul + score with the server's reference answer and maps the result", async () => {
    sdk.decisions.mockResolvedValueOnce(graded(0.92, 2, 0.88));
    const grade = await createTutorServer("k").gradeShortAnswer(
      { answer: "เพราะกดแล้วขาลง GND" },
      quiz,
    );
    const [request] = sdk.decisions.mock.calls[0] ?? [];
    expect(request).toMatchObject({
      api_version: "v1beta",
      model: "models/gemini-decision-1",
      questions: {
        correct: {
          type: "noul",
          criteria: { true_description: expect.any(String), false_description: expect.any(String) },
        },
        quality: { type: "score" },
      },
    });
    expect(request.questions.quality.criteria).toHaveLength(3);
    expect(request.input).toContain("Reference answer: ปุ่มต่อขาลง GND ตอนกด ขาจึงเห็น 0 V");
    expect(request.input).toContain("<<<\nเพราะกดแล้วขาลง GND\n>>>");
    expect(grade).toEqual({ correct: true, score: 2, confidence: 0.88 });
    sdk.decisions.mockResolvedValueOnce(graded(0.1, 0));
    expect(await createTutorServer("k").gradeShortAnswer({ answer: "ไม่รู้" }, quiz)).toMatchObject({
      correct: false,
      score: 0,
    });
  });

  it("the browser cannot send its own reference answer; no key or 503 returns null", async () => {
    await expect(
      createTutorServer("k").gradeShortAnswer({ answer: "x", referenceAnswerTh: "x" }, quiz),
    ).rejects.toThrow();
    expect(await createTutorServer("").gradeShortAnswer({ answer: "x" }, quiz)).toBeNull();
    sdk.decisions.mockRejectedValueOnce(apiError(503));
    expect(await createTutorServer("k").gradeShortAnswer({ answer: "x" }, quiz)).toBeNull();
  });
});

describe("countPrefixTokens (FR-P2-HRD-001, DR-W8-001)", () => {
  const estimate = {
    tokens: estimateTokens(SYSTEM_PREFIX),
    source: "estimate",
    meetsCacheMin: true,
  };

  it.each([
    [MIN_PREFIX_TOKENS, true],
    [MIN_PREFIX_TOKENS - 1, false],
  ])("keyed: %i tokens from the tutor model → meetsCacheMin %s", async (tokens, meetsCacheMin) => {
    sdk.countTokens.mockResolvedValue({ totalTokens: tokens });
    expect(await createTutorServer("k").countPrefixTokens()).toEqual({
      tokens,
      source: "gemini",
      meetsCacheMin,
    });
    expect(sdk.countTokens.mock.calls).toEqual([[{ model: TUTOR_MODEL, contents: SYSTEM_PREFIX }]]);
  });

  it("unkeyed: estimates without building an SDK client", async () => {
    expect(await createTutorServer("").countPrefixTokens()).toEqual(estimate);
    expect(sdk.constructed).not.toHaveBeenCalled();
  });

  // The network shapes are the ones @google/genai 3.9.0 really throws from ai.models.*.
  it.each([
    ["HTTP 429", apiError(429)],
    ["HTTP 503", apiError(503)],
    ["a refused connection", new TypeError("fetch failed")],
    ["a connection cut mid-body", new TypeError("terminated")],
  ])("%s falls back to the estimate", async (_name, error) => {
    sdk.countTokens.mockRejectedValue(error);
    expect(await createTutorServer("k").countPrefixTokens()).toEqual(estimate);
  });

  it.each([undefined, 0, -1, 4096.5, Number.NaN, Number.POSITIVE_INFINITY, "5000"])(
    "an unusable totalTokens (%s) falls back to the estimate",
    async (totalTokens) => {
      sdk.countTokens.mockResolvedValue({ totalTokens });
      expect(await createTutorServer("k").countPrefixTokens()).toEqual(estimate);
    },
  );

  it("a 400 or a programming error is our bug and is thrown", async () => {
    sdk.countTokens.mockRejectedValueOnce(apiError(400));
    await expect(createTutorServer("k").countPrefixTokens()).rejects.toThrow("HTTP 400");
    sdk.countTokens.mockRejectedValueOnce(new TypeError("x is not a function"));
    await expect(createTutorServer("k").countPrefixTokens()).rejects.toThrow("not a function");
  });
});

describe("server-only entry", () => {
  it("refuses to load in a browser", async () => {
    vi.resetModules();
    vi.stubGlobal("window", {});
    await expect(import("./index.ts")).rejects.toThrow("server-only");
    vi.unstubAllGlobals();
  });
});
