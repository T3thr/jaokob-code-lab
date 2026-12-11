import { WorkerRunnerClient, type WorkerLike } from "@cp/code-runner";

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
