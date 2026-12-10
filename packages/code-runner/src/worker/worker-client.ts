import {
  DEFAULT_LIMITS,
  emptyResult,
  type LanguageRunnerPort,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";

/** The slice of the DOM Worker API the client uses, so this package needs no DOM lib. */
export interface WorkerLike {
  onmessage: ((event: { data: RunResult }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  postMessage(message: RunRequest): void;
  terminate(): void;
}

/**
 * Runs each request in a fresh worker and kills it with terminate() when timeoutMs passes,
 * so a runaway loop never blocks the page. Usage in the browser:
 * new WorkerRunnerClient(() => new Worker(new URL("@cp/code-runner/worker", import.meta.url), { type: "module" }))
 */
export class WorkerRunnerClient implements LanguageRunnerPort {
  readonly id = "cpp-tracer";
  private readonly createWorker: () => WorkerLike;

  constructor(createWorker: () => WorkerLike) {
    this.createWorker = createWorker;
  }

  run(request: RunRequest): Promise<RunResult> {
    const timeoutMs = request.hardwareInputs?.timeoutMs ?? DEFAULT_LIMITS.timeoutMs;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      return Promise.resolve(
        errorResult(
          request,
          "invalid-timeout",
          `timeoutMs must be a positive finite number (got ${timeoutMs})`,
          null,
        ),
      );
    }
    let worker: WorkerLike;
    try {
      worker = this.createWorker();
    } catch (error) {
      return Promise.resolve(
        errorResult(
          request,
          "worker-start-failed",
          `could not start the runner worker: ${describe(error)}`,
          null,
        ),
      );
    }
    return new Promise((resolve) => {
      const finish = (result: RunResult) => {
        clearTimeout(timer);
        worker.onmessage = null;
        worker.onerror = null;
        worker.terminate();
        resolve(result);
      };
      const fail = (code: string, message: string, guard: RunResult["terminatedByGuard"]) =>
        finish(errorResult(request, code, message, guard));
      const timer = setTimeout(
        () =>
          fail(
            "timeout",
            `execution stopped after ${timeoutMs} ms: the worker was terminated (possible infinite loop)`,
            "timeout",
          ),
        timeoutMs,
      );
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = () =>
        fail("worker-crashed", "the runner worker crashed before returning a result", null);
      try {
        worker.postMessage(request);
      } catch (error) {
        // A request structuredClone cannot copy throws here, so the timer must not be left running.
        fail(
          "worker-post-failed",
          `could not send the program to the worker: ${describe(error)}`,
          null,
        );
      }
    });
  }
}

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

function errorResult(
  request: RunRequest,
  code: string,
  message: string,
  guard: RunResult["terminatedByGuard"],
): RunResult {
  const result = emptyResult(request);
  result.diagnostics.push({ severity: "error", code, message, line: 0, column: 0 });
  result.terminatedByGuard = guard;
  return result;
}
