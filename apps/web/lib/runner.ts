import {
  ClangWorkerClient,
  type ClangWorkerMessage,
  type WorkerLike,
  WorkerRunnerClient,
} from "@cp/code-runner";

let client: WorkerRunnerClient | null = null;

/** Browser runner: every run gets a fresh module worker that the client terminates on timeout. */
export function browserRunner(): WorkerRunnerClient {
  client ??= new WorkerRunnerClient(
    () =>
      // A DOM Worker types onmessage with the full MessageEvent; the client only reads event.data.
      new Worker(new URL("@cp/code-runner/worker", import.meta.url), {
        type: "module",
      }) as unknown as WorkerLike,
  );
  return client;
}

/**
 * Tier B, opt-in: real clang in its own lazy worker chunk. Nothing of it loads until a run creates
 * the worker; the compiler download then reports progress and stays in Cache Storage.
 */
export function clangRunner(onProgress?: (doneLength: number, totalLength: number) => void): ClangWorkerClient {
  return new ClangWorkerClient(
    () =>
      new Worker(new URL("@cp/code-runner/clang-worker", import.meta.url), {
        type: "module",
      }) as unknown as WorkerLike<ClangWorkerMessage>,
    onProgress,
  );
}
