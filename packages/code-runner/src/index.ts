import type { LanguageRunnerPort } from "./core/port.ts";
import { runCpp } from "./cpp-tracer/run.ts";

export { type InputReply, runInteractive } from "./core/interactive.ts";
export * from "./core/port.ts";
export { analyzeCpp, type CppAnalysis } from "./cpp-tracer/analyze.ts";
export type {
  CfgEdge,
  CfgNode,
  CfgNodeKind,
  FunctionCfg,
  ProgramCfg,
} from "./cpp-tracer/cfg.ts";
export { runCpp } from "./cpp-tracer/run.ts";
export type { CodeSymbol, SymbolCategory } from "./cpp-tracer/symbols.ts";
export { ClangWorkerClient, type WorkerLike, WorkerRunnerClient } from "./worker/worker-client.ts";

/** Same-thread Tier A runner for headless use (Node, Vitest, build-time lesson checks). */
export const inlineCppRunner: LanguageRunnerPort = {
  id: "cpp-tracer",
  run: async (request) => runCpp(request),
};
