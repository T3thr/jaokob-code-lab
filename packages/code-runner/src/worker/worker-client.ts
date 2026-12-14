import {
  CLANG_LIMITS,
  type ClangWorkerMessage,
  DEFAULT_LIMITS,
  emptyResult,
  type LanguageRunnerPort,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";

/** The slice of the DOM Worker API the clients use; `Out` is what the worker posts back. */
export interface WorkerLike<Out = RunResult> {
  onmessage: ((event: { data: Out }) => void) | null;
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

  run(request: RunRequest, signal?: AbortSignal): Promise<RunResult> {
    const timeoutMs = request.hardwareInputs?.timeoutMs ?? DEFAULT_LIMITS.timeoutMs;
    if (!validTimeout(timeoutMs)) return Promise.resolve(invalidTimeout(request, timeoutMs));
    return runInWorker(request, "runner", this.createWorker, signal, {
      // Tier A: one timer from the moment the program is posted.
      start: (run) =>
        run.arm(timeoutMs, () =>
          run.fail(
            "timeout",
            `execution stopped after ${timeoutMs} ms: the worker was terminated (possible infinite loop)`,
            "timeout",
          ),
        ),
      message: (result, run) => run.finish(result),
    });
  }
}

/**
 * Tier B: compiles and runs standard-c with real clang in a fresh worker per run. The download of
 * the compiler (first visit only, then Cache Storage) is bounded by CLANG_LIMITS.stallMs without
 * progress; compile + run starts at the worker's `ready` and is bounded by timeoutMs, after which
 * terminate() stops a runaway program. Usage in the browser:
 * new ClangWorkerClient(() => new Worker(new URL("@cp/code-runner/clang-worker", import.meta.url), { type: "module" }))
 */
export class ClangWorkerClient implements LanguageRunnerPort {
  readonly id = "clang-wasm";
  private readonly createWorker: () => WorkerLike<ClangWorkerMessage>;
  private readonly onProgress: ((doneLength: number, totalLength: number) => void) | undefined;

  constructor(
    createWorker: () => WorkerLike<ClangWorkerMessage>,
    onProgress?: (doneLength: number, totalLength: number) => void,
  ) {
    this.createWorker = createWorker;
    this.onProgress = onProgress;
  }

  run(request: RunRequest, signal?: AbortSignal): Promise<RunResult> {
    const timeoutMs = request.hardwareInputs?.timeoutMs ?? CLANG_LIMITS.timeoutMs;
    if (!validTimeout(timeoutMs)) return Promise.resolve(invalidTimeout(request, timeoutMs));
    const stalled = (run: Run) => () =>
      run.fail(
        "clang-download-stalled",
        `the Clang compiler download made no progress for ${CLANG_LIMITS.stallMs / 1000} s; check the connection and run again`,
        null,
      );
    return runInWorker(request, "Clang", this.createWorker, signal, {
      // Tier B: a stall timer while the compiler downloads, then the run timer from `ready`.
      start: (run) => run.arm(CLANG_LIMITS.stallMs, stalled(run)),
      message: (data, run) => {
        if (data.kind === "progress") {
          this.onProgress?.(data.doneLength, data.totalLength);
          run.arm(CLANG_LIMITS.stallMs, stalled(run));
        } else if (data.kind === "ready") {
          run.arm(timeoutMs, () =>
            run.fail(
              "timeout",
              `compile and run stopped after ${timeoutMs} ms: the worker was terminated (possible infinite loop)`,
              "timeout",
            ),
          );
        } else run.finish(data.result);
      },
    });
  }
}

/** What a client's timer policy can do with the run in flight. */
interface Run {
  finish(result: RunResult): void;
  fail(code: string, message: string, guard: RunResult["terminatedByGuard"]): void;
  /** Replaces the pending timer. */
  arm(ms: number, onExpire: () => void): void;
}

/**
 * One request in a fresh worker that is always terminated and settles once: a worker that cannot
 * start, a failed post, a crash and an abort (the lesson changed or closed) all become a RunResult.
 */
function runInWorker<Out>(
  request: RunRequest,
  name: string,
  createWorker: () => WorkerLike<Out>,
  signal: AbortSignal | undefined,
  policy: { start(run: Run): void; message(data: Out, run: Run): void },
): Promise<RunResult> {
  if (signal?.aborted)
    return Promise.resolve(errorResult(request, "cancelled", "the run was cancelled", null));
  let worker: WorkerLike<Out>;
  try {
    worker = createWorker();
  } catch (error) {
    return Promise.resolve(
      errorResult(
        request,
        "worker-start-failed",
        `could not start the ${name} worker: ${describe(error)}`,
        null,
      ),
    );
  }
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const abort = () =>
      run.fail("cancelled", `the ${name} worker was stopped: the lesson changed or closed`, null);
    const run: Run = {
      finish(result) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        worker.onmessage = null;
        worker.onerror = null;
        worker.terminate();
        resolve(result);
      },
      fail: (code, message, guard) => run.finish(errorResult(request, code, message, guard)),
      arm(ms, onExpire) {
        clearTimeout(timer);
        timer = setTimeout(onExpire, ms);
      },
    };
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }) => policy.message(data, run);
    worker.onerror = () =>
      run.fail("worker-crashed", `the ${name} worker crashed before returning a result`, null);
    policy.start(run);
    try {
      worker.postMessage(request);
    } catch (error) {
      // A request structuredClone cannot copy throws here, so the timer must not be left running.
      run.fail(
        "worker-post-failed",
        `could not send the program to the ${name} worker: ${describe(error)}`,
        null,
      );
    }
  });
}

const validTimeout = (ms: number) => Number.isFinite(ms) && ms > 0;
const invalidTimeout = (request: RunRequest, ms: number) =>
  errorResult(
    request,
    "invalid-timeout",
    `timeoutMs must be a positive finite number (got ${ms})`,
    null,
  );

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
