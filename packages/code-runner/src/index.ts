import type { LanguageRunnerPort } from "./core/port.ts";
import { runCpp } from "./cpp-tracer/run.ts";

export * from "./core/port.ts";
export { runCpp } from "./cpp-tracer/run.ts";
export { ClangWorkerClient, type WorkerLike, WorkerRunnerClient } from "./worker/worker-client.ts";

/** Same-thread Tier A runner for headless use (Node, Vitest, build-time lesson checks). */
export const inlineCppRunner: LanguageRunnerPort = {
  id: "cpp-tracer",
  run: async (request) => runCpp(request),
};
