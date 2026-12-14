// Tier B entry for headless use (Node, Vitest); the browser runs it through ClangWorkerClient instead.
export { cachedFetch, CLANG_CACHE_NAME } from "./cache-fetch.ts";
export { type ClangRunOptions, parseClangDiagnostics, runClangCpp } from "./clang-runner.ts";
export { runWasi, type WasiRun } from "./wasi-runner.ts";
