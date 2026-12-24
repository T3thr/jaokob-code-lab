import type { LanguageRunnerPort, RunRequest, RunResult } from "./port.ts";

/**
 * What the learner typed for one InputRequest: a line with its "\n", or a key for getch(). `eof` closes
 * stdin after `text`; for a key it stands for the 0 getch() returns at end of input.
 */
export interface InputReply {
  text: string;
  eof?: boolean;
}

/**
 * Runs a standard-c program as a live terminal: at each read that finds no input it calls `ask` with the
 * state so far, then runs the program again with everything typed up to now. The tracer is deterministic,
 * so the rerun passes the same steps to the same read and goes on from there. No worker lives and no timer
 * ticks while the learner types; each run gets the runner's full timeout. Aborting settles at once, waiting or not.
 */
export async function runInteractive(
  runner: LanguageRunnerPort,
  request: RunRequest,
  ask: (partial: RunResult) => Promise<InputReply>,
  signal?: AbortSignal,
): Promise<RunResult> {
  const stopped = new Promise<null>((resolve) => {
    if (signal?.aborted) resolve(null);
    signal?.addEventListener("abort", () => resolve(null), { once: true });
  });
  let stdin = request.stdin ?? "";
  let live = request.live ?? { keys: "", eof: false };
  let partial: RunResult | undefined;
  for (;;) {
    const result = await runner.run({ ...request, stdin, live }, signal);
    if (!result.inputRequest) {
      // A killed worker (timeout, stop) returns no trace: keep what the learner already saw.
      const lost = partial && result.steps.length < partial.steps.length;
      return partial && lost ? endedBy(partial, result) : result;
    }
    partial = result;
    const reply = await Promise.race([stopped, ask(result)]);
    if (!reply) {
      const message = "the program was stopped while it waited for input";
      return endedBy(partial, {
        diagnostics: [{ severity: "error", code: "cancelled", message, line: 0, column: 0 }],
        terminatedByGuard: null,
      });
    }
    if (result.inputRequest.kind === "key")
      live = { ...live, keys: live.keys + reply.text + (reply.eof ? "\0" : "") };
    else {
      stdin += reply.text;
      live = { ...live, eof: live.eof || reply.eof === true };
    }
  }
}

function endedBy(
  { inputRequest: _, ...partial }: RunResult,
  { diagnostics, terminatedByGuard }: Pick<RunResult, "diagnostics" | "terminatedByGuard">,
): RunResult {
  return { ...partial, diagnostics: [...partial.diagnostics, ...diagnostics], terminatedByGuard };
}
