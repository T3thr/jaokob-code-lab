// The 5 function-calling tools (jaokob-mascot-and-ai.md §4.3 A). Zod is the source; the API gets JSON Schema.
import { z } from "zod";
import type { TutorTurn } from "../schema.ts";

export const TOOL_PARAMETERS = {
  read_active_code: z.strictObject({
    file_path: z.string().min(1).max(128),
    start_line: z.number().int().min(1),
    end_line: z.number().int().min(1),
  }),
  get_compiler_diagnostics: z.strictObject({ include_warnings: z.boolean() }),
  read_circuit_pin_state: z.strictObject({
    gpio_pins: z.array(z.number().int().min(0).max(39)).min(1).max(38),
  }),
  get_lesson_lexicon_entry: z.strictObject({ term: z.string().min(1).max(64) }),
  record_hint_tier: z.strictObject({
    lesson_id: z.string().min(1).max(128),
    tier: z.number().int().min(1).max(3),
  }),
};
export type ToolName = keyof typeof TOOL_PARAMETERS;

const DESCRIPTIONS: Record<ToolName, string> = {
  read_active_code:
    "Read the learner's current C/C++ source in the editor, with line numbers, between start_line and end_line inclusive.",
  get_compiler_diagnostics:
    "Get the latest compiler errors (and warnings when include_warnings is true) with line numbers and the exact compiler text.",
  read_circuit_pin_state:
    "Read the simulated ESP32 GPIO state (mode, level, voltage) for the listed pins from the virtual HAL.",
  get_lesson_lexicon_entry:
    "Look up a lesson vocabulary term: IPA, Thai phonetic reading and Thai meaning.",
  record_hint_tier:
    "Record that the learner unlocked a Socratic hint tier (1 to 3) for this lesson, for the mastery ledger.",
};

/** Function declarations in Interactions API shape ({ type: "function", name, description, parameters }). */
export const TOOL_DEFINITIONS = (Object.keys(TOOL_PARAMETERS) as ToolName[]).map((name) => ({
  type: "function" as const,
  name,
  description: DESCRIPTIONS[name],
  parameters: TOOL_PARAMETERS[name].toJSONSchema(),
}));

/**
 * Answers one model tool call from the turn the browser sent. Arguments come from the model, so
 * they are validated like any untrusted input; a bad call gets an error result, never a throw.
 */
export function resolveToolCall(turn: TutorTurn, name: string, args: unknown): unknown {
  if (!(name in TOOL_PARAMETERS)) return { error: `unknown tool ${name}` };
  const parsed = TOOL_PARAMETERS[name as ToolName].safeParse(args);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  const a = parsed.data as Record<string, unknown>;
  switch (name as ToolName) {
    case "read_active_code": {
      const lines = turn.activeCode.split("\n");
      const start = Math.min(a.start_line as number, lines.length);
      const end = Math.min(a.end_line as number, start + 199, lines.length);
      return {
        file_path: turn.activeFile,
        language: turn.activeFile.endsWith(".c") ? "c" : "cpp",
        code: lines
          .slice(start - 1, end)
          .map((line, i) => `${start + i}: ${line}`)
          .join("\n"),
      };
    }
    case "get_compiler_diagnostics":
      return {
        diagnostics: a.include_warnings
          ? turn.diagnostics
          : turn.diagnostics.filter((d) => !/\bwarning\b/i.test(d)),
      };
    case "read_circuit_pin_state": {
      const wanted = new Set(a.gpio_pins as number[]);
      return { pins: turn.pinStates.filter((p) => wanted.has(p.gpio)) };
    }
    case "get_lesson_lexicon_entry": {
      const term = (a.term as string).toLowerCase();
      const entry = turn.lexicon.find((e) => e.term.toLowerCase() === term);
      if (!entry) return { found: false, term: a.term };
      return {
        term: entry.term,
        ipa: entry.ipa,
        ...(entry.thaiPhonetic ? { thai_phonetic: entry.thaiPhonetic } : {}),
        meaning_th: entry.meaningTh,
      };
    }
    case "record_hint_tier":
      // The BFF persists the tier from the validated response.hint_tier_used; this only acknowledges.
      return { recorded: true, current_tier: a.tier };
  }
}
