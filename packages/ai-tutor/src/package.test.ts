import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildLayer3,
  estimateTokens,
  MIN_PREFIX_TOKENS,
  resolveToolCall,
  SYSTEM_PREFIX,
  TOOL_DEFINITIONS,
  TOOL_PARAMETERS,
  TUTOR_RESPONSE_SCHEMA,
  TutorTurnSchema,
} from "./index.ts";

const SRC = dirname(new URL(import.meta.url).pathname);
const REPO = resolve(SRC, "../../..");
const SPECIFIER = /(?:from|import)\s*\(?\s*"([^"]+)"/g;
// Built from parts so this file never contains the banned strings it scans for.
const PUBLIC_GEMINI = ["NEXT", "PUBLIC", "GEMINI"].join("_");
const LEGACY_SDK = ["@google", "generative-ai"].join("/");

/** Every module reachable from an entry through relative imports. */
function importGraph(entry: string): Map<string, string> {
  const files = new Map<string, string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    const text = readFileSync(file, "utf8");
    files.set(file, text);
    for (const [, spec = ""] of text.matchAll(SPECIFIER))
      if (spec.startsWith(".")) visit(resolve(dirname(file), spec));
  };
  visit(entry);
  return files;
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    // cp-fixture-* are temp dirs other suites create and delete under tools/ while turbo runs in parallel.
    if (name === "node_modules" || name.startsWith(".") || name.startsWith("cp-fixture-"))
      return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

/** Source files under packages/, tools/ and apps/; apps/ has no tracked files yet, so a public clone lacks it (DR-W1-003). */
const scanRoots = (base: string) =>
  ["packages", "apps", "tools"]
    .filter((d) => existsSync(join(base, d)))
    .flatMap((d) => walk(join(base, d)));

describe("client-safe root vs server-only subpath (DR-W3-002, FR-AI-001)", () => {
  const root = importGraph(join(SRC, "index.ts"));

  it("root '.' never reaches @google/genai, process.env or GEMINI_API_KEY", () => {
    expect([...root.keys()].map((f) => relative(SRC, f)).sort()).toEqual([
      "index.ts",
      "offline/deterministic-hint-engine.ts",
      "prompts/core-jaokob-soul.ts",
      "prompts/index.ts",
      "prompts/track-cpp-iot.ts",
      "schema.ts",
      "tools/index.ts",
    ]);
    for (const [file, text] of root) {
      for (const [, spec = ""] of text.matchAll(SPECIFIER))
        expect(
          spec.startsWith(".") ||
            ["zod", "@cp/circuit-sim", "@cp/curriculum-schema", "@cp/mascot-jaokob"].includes(spec),
          `${file} imports ${spec}`,
        ).toBe(true);
      const code = text.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
      expect(code, file).not.toMatch(/process\.env|GEMINI_API_KEY|@google\/genai/);
    }
  });

  it("@google/genai is imported only under src/server", () => {
    for (const file of walk(SRC).filter((f) => /\.ts$/.test(f) && !f.endsWith(".test.ts"))) {
      const imports = [...readFileSync(file, "utf8").matchAll(SPECIFIER)].map(([, s]) => s);
      if (imports.includes("@google/genai")) expect(relative(SRC, file)).toBe("server/index.ts");
    }
  });

  it(`zero ${PUBLIC_GEMINI}_* references and no legacy SDK in packages/, apps/ and tools/`, () => {
    const files = scanRoots(REPO);
    expect(files.length).toBeGreaterThan(50);
    for (const file of files.filter((f) => /\.(?:[cm]?[jt]sx?|json)$/.test(f))) {
      const text = readFileSync(file, "utf8");
      expect(text.includes(PUBLIC_GEMINI), file).toBe(false);
      expect(text.includes(LEGACY_SDK), file).toBe(false);
    }
  });

  it("W3-01: the scan tolerates a public-only clone without apps/", () => {
    const clone = mkdtempSync(join(tmpdir(), "cp-public-clone-"));
    try {
      for (const d of ["packages/x", "tools"]) mkdirSync(join(clone, d), { recursive: true });
      expect(() => scanRoots(clone)).not.toThrow();
    } finally {
      rmSync(clone, { recursive: true, force: true });
    }
  });

  it("uses only Gemini 4 / decision-1 models, never the retired 2.5, 2.0 or 1.5 families", () => {
    for (const file of walk(SRC).filter((f) => !f.endsWith(".test.ts"))) {
      const models = readFileSync(file, "utf8").match(/gemini-[\w.-]+/g) ?? [];
      for (const model of models) expect(model, file).toMatch(/^gemini-(?:4-hydrogen|decision-1)$/);
    }
  });
});

const turn = (overrides = {}) =>
  TutorTurnSchema.parse({
    sessionId: "s",
    lessonId: "stage-00-led-blink",
    trackId: "c-cpp/iot",
    message: "ทำไมไฟไม่ติด",
    hintTier: 0,
    ...overrides,
  });

describe("3-layer prompt", () => {
  it(`Layer 1 + 2 prefix is at least ${MIN_PREFIX_TOKENS} tokens`, () => {
    expect(estimateTokens(SYSTEM_PREFIX)).toBeGreaterThanOrEqual(MIN_PREFIX_TOKENS);
  });

  it("the estimator is deterministic and counts Thai, Latin and symbols", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("pinMode(23, OUTPUT);")).toBe(8);
    expect(estimateTokens("กระแสไฟ")).toBe(2);
    expect(estimateTokens(SYSTEM_PREFIX)).toBe(estimateTokens(SYSTEM_PREFIX.slice()));
  });

  it("the prefix carries no per-turn values and passes the copy bans", () => {
    expect(SYSTEM_PREFIX).not.toContain("stage-00-led-blink");
    expect(SYSTEM_PREFIX).not.toMatch(/\{\{|\$\{/);
    expect(SYSTEM_PREFIX).not.toContain("—");
    expect(SYSTEM_PREFIX).not.toContain("$");
    expect(SYSTEM_PREFIX).not.toMatch(/\\[a-z]+/);
    expect(SYSTEM_PREFIX).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("Layer 3 holds the turn context and fences the learner text as data", () => {
    const layer3 = buildLayer3(turn({ diagnostics: ["e: x"] }), {
      hintTierUnlocked: 2,
      circuitAlerts: [],
    });
    expect(layer3).toContain('"lesson_id": "stage-00-led-blink"');
    expect(layer3).toContain('"hint_tier_unlocked": 2');
    expect(layer3).toContain('"compiler_status": "error"');
    expect(layer3).toMatch(/<<<\nทำไมไฟไม่ติด\n>>>$/);
  });

  it("Layer 3 carries the depth tier, 1 when the turn names none, beside an unchanged hint tier", () => {
    const layer3 = (overrides = {}) =>
      buildLayer3(turn(overrides), { hintTierUnlocked: 0, circuitAlerts: [] });
    expect(layer3()).toContain('"depth_tier": 1');
    for (const depthTier of [1, 2, 3]) {
      expect(layer3({ depthTier })).toContain(`"depth_tier": ${depthTier}`);
      expect(layer3({ depthTier })).toContain('"hint_tier_unlocked": 0');
    }
    // Per-turn data stays out of the cached prefix.
    expect(SYSTEM_PREFIX).not.toContain("depth_tier");
  });

  it("the prefix teaches all three depths, and that depth never loosens a hint, a check or a safety rule", () => {
    const section = SYSTEM_PREFIX.split("\n## ").find((part) => part.startsWith("Depth mode adaptation"));
    for (const depth of ["Depth 1 (พื้นฐาน)", "Depth 2 (ลงลึก)", "Depth 3 (มืออาชีพ)"]) expect(section).toContain(depth);
    expect(section).toContain("never what you may reveal");
  });

  it.each([0, 4, 1.5, -1, "2", "deep", null, true])("rejects depthTier %j", (depthTier) => {
    expect(() => turn({ depthTier })).toThrow();
  });
});

describe("structured output and the 5 tool schemas", () => {
  it("TUTOR_RESPONSE_SCHEMA is closed JSON Schema with the 8 mascot states", () => {
    expect(TUTOR_RESPONSE_SCHEMA).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["mascot_state", "hint_tier_used", "reply_th", "follow_up_question_th"],
      properties: {
        mascot_state: { enum: expect.arrayContaining(["circuit-alert", "professor-mode"]) },
      },
    });
    const mascot = TUTOR_RESPONSE_SCHEMA.properties?.mascot_state as
      | { enum?: string[] }
      | undefined;
    expect(mascot?.enum).toHaveLength(8);
  });

  it("exposes exactly the 5 tools as closed JSON Schema function declarations", () => {
    expect(TOOL_DEFINITIONS.map((t) => t.name)).toEqual([
      "read_active_code",
      "get_compiler_diagnostics",
      "read_circuit_pin_state",
      "get_lesson_lexicon_entry",
      "record_hint_tier",
    ]);
    for (const tool of TOOL_DEFINITIONS) {
      expect(tool.type).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.parameters).toMatchObject({ type: "object", additionalProperties: false });
    }
    expect(TOOL_PARAMETERS.record_hint_tier.safeParse({ lesson_id: "x", tier: 4 }).success).toBe(
      false,
    );
    expect(TOOL_PARAMETERS.read_circuit_pin_state.safeParse({ gpio_pins: [40] }).success).toBe(
      false,
    );
  });

  it("resolves model tool calls from the turn and rejects bad arguments without throwing", () => {
    const t = turn({
      activeCode: "a\nb\nc",
      diagnostics: ["x.ino:1: warning: unused", "x.ino:2: error: expected ';'"],
      pinStates: [
        { gpio: 23, mode: "OUTPUT", level: "HIGH", voltage: 3.3 },
        { gpio: 4, mode: "INPUT_PULLUP", level: "HIGH" },
      ],
      lexicon: [
        {
          term: "volatile",
          ipa: "/ˈvɒl.ə.taɪl/",
          thaiPhonetic: "วอล-ละ-ไทล์",
          meaningTh: "ค่าที่เปลี่ยนได้นอกการควบคุมของโค้ด",
        },
      ],
    });
    expect(
      resolveToolCall(t, "read_active_code", { file_path: "x", start_line: 2, end_line: 9 }),
    ).toMatchObject({
      code: "2: b\n3: c",
    });
    expect(resolveToolCall(t, "get_compiler_diagnostics", { include_warnings: false })).toEqual({
      diagnostics: ["x.ino:2: error: expected ';'"],
    });
    expect(resolveToolCall(t, "read_circuit_pin_state", { gpio_pins: [23] })).toEqual({
      pins: [{ gpio: 23, mode: "OUTPUT", level: "HIGH", voltage: 3.3 }],
    });
    expect(resolveToolCall(t, "get_lesson_lexicon_entry", { term: "Volatile" })).toEqual({
      term: "volatile",
      ipa: "/ˈvɒl.ə.taɪl/",
      thai_phonetic: "วอล-ละ-ไทล์",
      meaning_th: "ค่าที่เปลี่ยนได้นอกการควบคุมของโค้ด",
    });
    expect(resolveToolCall(t, "record_hint_tier", { lesson_id: "l", tier: 2 })).toEqual({
      recorded: true,
      current_tier: 2,
    });
    expect(resolveToolCall(t, "record_hint_tier", { lesson_id: "l", tier: 9 })).toHaveProperty(
      "error",
    );
    expect(resolveToolCall(t, "rm_rf", {})).toEqual({ error: "unknown tool rm_rf" });
  });
});
