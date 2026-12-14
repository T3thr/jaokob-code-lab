// The real clang.worker.ts (real @yowasp/clang) in a Node thread behind the browser Worker surface.
import { Worker } from "node:worker_threads";
import { describe, expect, it } from "vitest";
import type { ClangWorkerMessage, RunRequest } from "../core/port.ts";
import { ClangWorkerClient, type WorkerLike } from "./worker-client.ts";

const ENTRY = new URL("./clang.worker.ts", import.meta.url).href;

function nodeWorker(log: string[]): WorkerLike<ClangWorkerMessage> {
  const thread = new Worker(
    `const { parentPort, workerData } = require("node:worker_threads");
     globalThis.self = { onmessage: null, postMessage: (m) => parentPort.postMessage(m) };
     parentPort.on("message", (data) => globalThis.self.onmessage({ data }));
     import(workerData.entry).then(() => parentPort.postMessage("loaded"));`,
    { eval: true, workerData: { entry: ENTRY } },
  );
  const adapter: WorkerLike<ClangWorkerMessage> = {
    onmessage: null,
    onerror: null,
    postMessage: (request) => {
      thread.once("message", () => thread.postMessage(request));
    },
    terminate: () => {
      log.push("terminate");
      void thread.terminate();
    },
  };
  thread.on("message", (data: ClangWorkerMessage | "loaded") => {
    if (data === "loaded") return;
    log.push(data.kind);
    adapter.onmessage?.({ data });
  });
  thread.on("error", (error) => adapter.onerror?.(error));
  return adapter;
}

const request = (sourceCode: string, timeoutMs?: number): RunRequest => ({
  executionProfile: "standard-c",
  sourceCode,
  ...(timeoutMs ? { hardwareInputs: { timeoutMs } } : {}),
});

describe("ClangWorkerClient", () => {
  it("loads the compiler with progress, then compiles and runs after ready", async () => {
    const log: string[] = [];
    const progress: number[] = [];
    const client = new ClangWorkerClient(
      () => nodeWorker(log),
      (done, total) => progress.push(done / total),
    );
    const result = await client.run(
      request(
        '#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n  puts("tier B");\n  exit(3);\n}\n',
      ),
    );
    expect(result.diagnostics).toEqual([]);
    expect(result.stdout).toBe("tier B\n");
    expect(result.exitCode).toBe(3);
    expect(client.id).toBe("clang-wasm");
    expect(progress.at(-1)).toBe(1);
    const firstReady = log.indexOf("ready");
    expect(log.slice(0, firstReady).every((kind) => kind === "progress")).toBe(true);
    expect(log.slice(firstReady)).toEqual(["ready", "result", "terminate"]);
  }, 60_000);

  it("terminates a program that never ends once the run timeout passes", async () => {
    const log: string[] = [];
    const client = new ClangWorkerClient(() => nodeWorker(log));
    let heartbeats = 0;
    const heartbeat = setInterval(() => heartbeats++, 10);
    const started = performance.now();
    const result = await client.run(
      request("int main(void) {\n  volatile int spin = 1;\n  while (spin) {}\n}\n", 1_000),
    );
    clearInterval(heartbeat);
    expect(result.terminatedByGuard).toBe("timeout");
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "timeout", severity: "error" }),
    ]);
    // The loop ran on the worker thread, so this thread kept ticking until terminate().
    expect(heartbeats).toBeGreaterThan(20);
    expect(performance.now() - started).toBeGreaterThanOrEqual(1_000);
    expect(log.at(-1)).toBe("terminate");
  }, 60_000);

  it("reports a worker that cannot start, and an invalid timeout, without hanging", async () => {
    const broken = new ClangWorkerClient(() => {
      throw new Error("Worker is not defined");
    });
    expect((await broken.run(request("int main(void){return 0;}"))).diagnostics[0]?.code).toBe(
      "worker-start-failed",
    );
    const client = new ClangWorkerClient(() => nodeWorker([]));
    expect((await client.run(request("int main(void){return 0;}", -1))).diagnostics[0]?.code).toBe(
      "invalid-timeout",
    );
  });
});

describe("ClangWorkerClient cancellation (W5-16)", () => {
  it("terminates the Clang worker when the lesson closes mid-run", async () => {
    const log: string[] = [];
    const client = new ClangWorkerClient(() => nodeWorker(log));
    const controller = new AbortController();
    const pending = client.run(
      request("int main(void) {\n  volatile int spin = 1;\n  while (spin) {}\n}\n", 30_000),
      controller.signal,
    );
    setTimeout(() => controller.abort(), 1_500);
    const result = await pending;
    expect(result.diagnostics).toEqual([expect.objectContaining({ code: "cancelled" })]);
    expect(log.at(-1)).toBe("terminate");
  }, 60_000);
});
