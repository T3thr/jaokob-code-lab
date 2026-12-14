// Tier B Web Worker body (lazy, separate chunk): one RunRequest in, progress then one result out.
import {
  type ClangWorkerMessage,
  emptyResult,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";
import { type CacheStorageLike, cachedFetch } from "../wasm/cache-fetch.ts";
import { runClangCpp } from "../wasm/clang-runner.ts";

declare const self: {
  onmessage: ((event: { data: RunRequest }) => void) | null;
  postMessage(message: ClangWorkerMessage): void;
  caches?: CacheStorageLike;
};

// @yowasp/clang keeps the fetch it finds when its bundle first loads, which runClangCpp imports
// lazily, so the Cache Storage wrapper goes in first.
const cache = cachedFetch(globalThis.fetch.bind(globalThis), self.caches);
globalThis.fetch = cache.fetch;

self.onmessage = async (event) => {
  let result: RunResult;
  try {
    result = await runClangCpp(event.data, {
      fetchProgress: ({ doneLength, totalLength }) =>
        self.postMessage({ kind: "progress", doneLength, totalLength }),
      onReady: () => self.postMessage({ kind: "ready" }),
    });
  } catch (error) {
    // A rejected promise would not reach the client's onerror, so it becomes a result.
    result = emptyResult(event.data);
    result.diagnostics.push({
      severity: "error",
      code: "clang-internal",
      message: `the Clang WASM engine failed: ${error instanceof Error ? error.message : String(error)}`,
      line: 0,
      column: 0,
    });
  }
  // The client terminates this worker on the result, which would cut off a cache write in flight.
  await cache.flush();
  self.postMessage({ kind: "result", result });
};
