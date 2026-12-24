import { Worker } from "node:worker_threads";
import { describe, expect, it } from "vitest";
import type { RunRequest, RunResult } from "../core/port.ts";
import { type WorkerLike, WorkerRunnerClient } from "./worker-client.ts";

const ENTRY = new URL("./runner.worker.ts", import.meta.url).href;

/** Hosts the real runner.worker.ts in a Node thread behind the WorkerLike surface a browser Worker has. */
function nodeWorker(log: string[]): WorkerLike {
  const thread = new Worker(
    `const { parentPort, workerData } = require("node:worker_threads");
     globalThis.self = { onmessage: null, postMessage: (m) => parentPort.postMessage(m) };
     parentPort.on("message", (data) => globalThis.self.onmessage({ data }));
     import(workerData.entry).then(() => parentPort.postMessage("ready"));`,
    { eval: true, workerData: { entry: ENTRY } },
  );
  const adapter: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (request) => {
      // Queue the request until the module has installed self.onmessage.
      thread.once("message", () => thread.postMessage(request));
    },
    terminate: () => {
      log.push("terminate");
      void thread.terminate();
    },
  };
  thread.on("message", (data: RunResult | "ready") => {
    if (data !== "ready") adapter.onmessage?.({ data });
  });
  thread.on("error", (error) => adapter.onerror?.(error));
  return adapter;
}

const request = (sourceCode: string, timeoutMs: number, maxSteps = 10_000): RunRequest => ({
  executionProfile: "standard-c",
  sourceCode,
  hardwareInputs: { timeoutMs, maxSteps },
});

describe("WorkerRunnerClient", () => {
  it("returns the worker's trace and terminates the worker afterwards", async () => {
    const log: string[] = [];
    const client = new WorkerRunnerClient(() => nodeWorker(log));
    const result = await client.run(
      request('#include <stdio.h>\nint main(void) { printf("hi\\n"); return 0; }', 5_000),
    );
    expect(result.stdout).toBe("hi\n");
    expect(result.terminatedByGuard).toBeNull();
    expect(log).toEqual(["terminate"]);
  });

  it("kills a really spinning worker on timeout while the main thread keeps running", async () => {
    const log: string[] = [];
    const client = new WorkerRunnerClient(() => nodeWorker(log));
    let heartbeats = 0;
    const heartbeat = setInterval(() => heartbeats++, 10);
    const started = performance.now();
    // maxSteps far above what fits in the timeout, so only terminate() can stop the loop.
    const result = await client.run(request("int main(void) {\n  while (1) {}\n}", 300, 1e9));
    clearInterval(heartbeat);
    expect(result.terminatedByGuard).toBe("timeout");
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ severity: "error", code: "timeout" }),
    ]);
    expect(log).toEqual(["terminate"]);
    // OS timers fire up to a fraction of a millisecond early (299.95 ms seen); 290 still proves the 300 ms guard ended it.
    expect(performance.now() - started).toBeGreaterThanOrEqual(290);
    expect(heartbeats).toBeGreaterThan(10);
  });

  it("terminates a mocked worker that never answers", async () => {
    const calls: string[] = [];
    const silent: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: () => calls.push("post"),
      terminate: () => calls.push("terminate"),
    };
    const result = await new WorkerRunnerClient(() => silent).run(
      request("int main(void) { return 0; }", 40),
    );
    expect(calls).toEqual(["post", "terminate"]);
    expect(result.terminatedByGuard).toBe("timeout");
    expect(silent.onmessage).toBeNull();
  });

  it("reports a crashed worker instead of hanging", async () => {
    const crashing: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: () => setTimeout(() => crashing.onerror?.(new Error("boom")), 0),
      terminate: () => {},
    };
    const result = await new WorkerRunnerClient(() => crashing).run(
      request("int main(void) { return 0; }", 1_000),
    );
    expect(result.diagnostics[0]).toMatchObject({ code: "worker-crashed" });
    expect(result.terminatedByGuard).toBeNull();
  });

  // Codex review #6: startup and send failures resolve at once with a structured error.
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects timeoutMs %s before spawning a worker",
    async (timeoutMs) => {
      let spawned = 0;
      const result = await new WorkerRunnerClient(() => {
        spawned++;
        throw new Error("must not spawn");
      }).run(request("int main(void) { return 0; }", timeoutMs));
      expect(spawned).toBe(0);
      expect(result.diagnostics).toEqual([expect.objectContaining({ code: "invalid-timeout" })]);
    },
  );

  it("reports a worker that cannot be constructed", async () => {
    const result = await new WorkerRunnerClient(() => {
      throw new Error("blocked by CSP");
    }).run(request("int main(void) { return 0; }", 5_000));
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: "worker-start-failed",
        message: expect.stringContaining("blocked by CSP"),
      }),
    ]);
  });

  it("cleans up at once when postMessage throws", async () => {
    const calls: string[] = [];
    const worker: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: () => {
        throw new Error("DataCloneError");
      },
      terminate: () => calls.push("terminate"),
    };
    const started = performance.now();
    const result = await new WorkerRunnerClient(() => worker).run(
      request("int main(void) { return 0; }", 5_000),
    );
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(result.diagnostics).toEqual([expect.objectContaining({ code: "worker-post-failed" })]);
    expect(calls).toEqual(["terminate"]);
    expect(worker.onmessage).toBeNull();
    expect(worker.onerror).toBeNull();
  });
});

describe("WorkerRunnerClient cancellation (W5-16)", () => {
  it("terminates a running worker when its signal aborts and settles as cancelled", async () => {
    const log: string[] = [];
    const client = new WorkerRunnerClient(() => nodeWorker(log));
    const controller = new AbortController();
    const pending = client.run(
      request("int main(void) {\n  while (1) {}\n}", 30_000, 50_000_000),
      controller.signal,
    );
    setTimeout(() => controller.abort(), 100);
    const result = await pending;
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "cancelled", severity: "error" }),
    ]);
    expect(result.terminatedByGuard).toBeNull();
    expect(log).toEqual(["terminate"]);
  });

  it("never starts a worker for a signal that already aborted", async () => {
    let created = 0;
    const client = new WorkerRunnerClient(() => {
      created++;
      return nodeWorker([]);
    });
    const controller = new AbortController();
    controller.abort();
    const result = await client.run(request("int main(void){return 0;}", 1_000), controller.signal);
    expect(result.diagnostics[0]?.code).toBe("cancelled");
    expect(created).toBe(0);
  });
});
