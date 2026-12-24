import type { ExecutionProfile } from "@cp/curriculum-schema";
import type { CompatMode, DiagnosticItem } from "../core/port.ts";
import { buildProgramCfg, type ProgramCfg } from "./cfg.ts";
import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { expandMacros, preprocess } from "./preprocessor.ts";
import { type CodeSymbol, extractSymbols } from "./symbols.ts";

export interface CppAnalysis {
  cfg: ProgramCfg;
  /** In the order the source first uses them. */
  symbols: CodeSymbol[];
}

/**
 * Reads a program without running it: a flowchart per function and the symbols it uses. Null while the
 * code has a syntax error. A header the tracer lacks is no reason not to draw the rest.
 */
export function analyzeCpp(
  sourceCode: string,
  executionProfile: ExecutionProfile,
  compatMode: CompatMode = "strict",
): CppAnalysis | null {
  const diagnostics: DiagnosticItem[] = [];
  const nuCompat = compatMode === "nu-303203";
  const sketch = executionProfile === "arduino-esp32";
  const pre = preprocess(sourceCode, executionProfile, diagnostics, nuCompat);
  const tokens = lex(pre.text, diagnostics);
  const expanded = expandMacros(tokens, pre.macros, diagnostics);
  const broken = () =>
    diagnostics.some((d) => d.severity === "error" && d.code !== "unsupported-header");
  // Before parsing, not only after: an expansion cut short has no end token for the parser to stop at.
  if (broken()) return null;
  const program = parse(expanded, diagnostics, sketch, nuCompat && !sketch);
  if (!program || broken()) return null;
  return {
    cfg: buildProgramCfg(program, tokens),
    symbols: extractSymbols(program, tokens, pre, executionProfile),
  };
}
