// Web Worker body: one RunRequest in, one RunResult out. The client terminates the worker on timeout.
import type { RunRequest, RunResult } from "../core/port.ts";
import { runCpp } from "../cpp-tracer/run.ts";

declare const self: {
  onmessage: ((event: { data: RunRequest }) => void) | null;
  postMessage(message: RunResult): void;
};

self.onmessage = (event) => self.postMessage(runCpp(event.data));
