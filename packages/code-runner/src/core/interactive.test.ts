import { Worker } from "node:worker_threads";
import { describe, expect, it } from "vitest";
import { inlineCppRunner } from "../index.ts";
import { type WorkerLike, WorkerRunnerClient } from "../worker/worker-client.ts";
import { type InputReply, runInteractive } from "./interactive.ts";
import type { LanguageRunnerPort, RunRequest, RunResult } from "./port.ts";

const program = (body: string, head = ""): RunRequest => ({
  executionProfile: "standard-c",
  sourceCode: `#include <stdio.h>\n${head}int main(void) {\n${body}\n  return 0;\n}\n`,
});
const EOF: InputReply = { text: "", eof: true };

/** Plays the learner: answers each wait in turn, and keeps what the terminal showed at that moment. */
async function play(request: RunRequest, replies: (string | InputReply)[], runner: LanguageRunnerPort = inlineCppRunner) {
  const waits: { kind: string | undefined; stdout: string; partial: RunResult }[] = [];
  const result = await runInteractive(runner, request, async (partial) => {
    waits.push({ kind: partial.inputRequest?.kind, stdout: partial.stdout, partial });
    const reply = replies.shift();
    if (reply === undefined) throw new Error(`nothing left to type after "${partial.stdout}"`);
    return typeof reply === "string" ? { text: reply } : reply;
  });
  expect(replies, "everything typed was asked for").toEqual([]);
  return { result, waits, seen: waits.map(({ kind, stdout }) => [kind, stdout]) };
}

describe("runInteractive: line input", () => {
  it("pauses at scanf with the prompt on screen, then goes on with the typed line", async () => {
    const { result, waits, seen } = await play(
      program('  int x = 0;\n  printf("Input : ");\n  scanf("%d", &x);\n  printf("got %d\\n", x);'),
      ["2765\n"],
    );
    expect(seen).toEqual([["line", "Input : "]]);
    const { partial } = waits[0] as (typeof waits)[0];
    expect(partial.exitCode).toBeUndefined();
    expect(partial.diagnostics).toEqual([]);
    expect(partial.steps.at(-1)).toMatchObject({ line: 5, event: "statement" });
    expect(partial.memorySnapshots).toHaveLength(partial.steps.length);
    expect(result).toMatchObject({ stdout: "Input : got 2765\n", exitCode: 0, stdinRemaining: "\n" });
    expect(result.inputRequest).toBeUndefined();
    expect(result.stdinBufferSnapshots).toEqual([
      expect.objectContaining({ call: "scanf", before: "2765\n", after: "\n" }),
    ]);
    // The rerun passes the very same steps up to the read.
    expect(result.steps.slice(0, partial.steps.length)).toEqual(partial.steps);
  });

  it("asks once for each scanf, and not again while one line still holds values", async () => {
    const body =
      '  int a, b, c;\n  printf("a? ");\n  scanf("%d", &a);\n  printf("b c? ");\n  scanf("%d", &b);\n  scanf("%d", &c);\n  printf("%d\\n", a + b + c);';
    const apart = await play(program(body), ["1\n", "2\n", "3\n"]);
    expect(apart.seen).toEqual([["line", "a? "], ["line", "a? b c? "], ["line", "a? b c? "]]);
    expect(apart.waits.map(({ partial }) => partial.stdinBufferSnapshots.length)).toEqual([0, 1, 2]);
    const together = await play(program(body), ["1\n", "2 3\n"]);
    expect(together.seen).toHaveLength(2);
    expect(together.result.stdout).toBe("a? b c? 6\n");
    expect(apart.result.stdout).toBe(together.result.stdout);
  });

  it("waits again when the line was blank, as scanf skips whitespace", async () => {
    const { result, seen } = await play(program('  int x;\n  scanf("%d", &x);\n  printf("%d", x);'), ["\n", "  \n", "7\n"]);
    expect(seen).toHaveLength(3);
    expect(result.stdout).toBe("7");
  });

  it('keeps the "\\n" trap: %c takes the Enter left behind without a pause, " %c" waits', async () => {
    const body = (format: string) =>
      `  int age;\n  char key;\n  scanf("%d", &age);\n  scanf("${format}", &key);\n  printf("%d", key);`;
    const trap = await play(program(body("%c")), ["19\n"]);
    expect(trap.result.stdout).toBe("10");
    expect(trap.result.stdinBufferSnapshots.at(-1)).toMatchObject({ before: "\n", after: "" });
    const fixed = await play(program(body(" %c")), ["19\n", "Y\n"]);
    expect(fixed.seen).toHaveLength(2);
    expect(fixed.result.stdout).toBe("89");
  });

  it("waits for all of %3c, and for more after whitespace that ends the format", async () => {
    const wide = await play(program('  char s[4] = "";\n  scanf("%3c", s);\n  printf("%s|", s);'), ["a\n", "b\n"]);
    expect(wide.result.stdout).toBe("a\nb|");
    const trailing = await play(program('  int x;\n  scanf("%d\\n", &x);\n  printf("%d", x);'), ["5\n", "next\n"]);
    expect(trailing.seen).toHaveLength(2);
    expect(trailing.result).toMatchObject({ stdout: "5", stdinRemaining: "next\n" });
  });

  it("reads a line with getchar(), one pause per line", async () => {
    const { result, seen } = await play(
      program('  int c, n = 0;\n  while ((c = getchar()) != \'\\n\') n++;\n  printf("%d", n);'),
      ["frog\n"],
    );
    expect(seen).toHaveLength(1);
    expect(result.stdout).toBe("4");
    expect(result.stdinBufferSnapshots.map(({ before }) => before)).toEqual(["frog\n", "rog\n", "og\n", "g\n", "\n"]);
  });

  it("closes stdin on EOF for scanf and getchar, and never asks again", async () => {
    const body =
      '  int x, sum = 0;\n  while (scanf("%d", &x) == 1) sum += x;\n  printf("%d %d %d", sum, scanf("%d", &x), getchar());';
    const { result, seen } = await play(program(body), ["4\n", { text: "5", eof: true }]);
    expect(seen).toHaveLength(2);
    expect(result).toMatchObject({ stdout: "9 -1 -1", exitCode: 0 });
    expect((await play(program(body), [EOF])).result.stdout).toBe("0 -1 -1");
  });

  it("leaves batch runs alone: empty stdin is still end of input at once", async () => {
    const result = await inlineCppRunner.run(program('  int x;\n  printf("%d %d", scanf("%d", &x), getchar());'));
    expect(result.stdout).toBe("-1 -1");
    expect(result.inputRequest).toBeUndefined();
  });
});

describe("runInteractive: getch() keys (NU 303203 Compat)", () => {
  const nu = (body: string): RunRequest => ({ ...program(body, "#include <conio.h>\n"), compatMode: "nu-303203" });

  it("waits for one key, without Enter and without echo", async () => {
    const { result, seen } = await play(nu('  printf("press ");\n  int k = getch();\n  printf("%d", k);'), ["k"]);
    expect(seen).toEqual([["key", "press "]]);
    expect(result).toMatchObject({ stdout: "press 107", exitCode: 0 });
    expect(result.stdinBufferSnapshots).toEqual([expect.objectContaining({ call: "getch", before: "k", after: "" })]);
  });

  it("reads the keyboard, not the Enter a scanf left, and gives no key to a later scanf", async () => {
    const { result, seen } = await play(
      nu('  int a, b;\n  scanf("%d", &a);\n  char k = getch();\n  scanf("%d", &b);\n  printf("%d %c %d", a, k, b);'),
      ["1\n", "y", "2\n"],
    );
    expect(seen.map(([kind]) => kind)).toEqual(["line", "key", "line"]);
    expect(result.stdout).toBe("1 y 2");
  });

  it("answers EOF with 0, and still waits for a key once stdin is closed", async () => {
    expect((await play(nu('  printf("%d", getch());'), [EOF])).result.stdout).toBe("0");
    const { seen } = await play(nu("  while (getchar() != EOF) {}\n  getch();"), [EOF, "x"]);
    expect(seen.map(([kind]) => kind)).toEqual(["line", "key"]);
  });
});

/** The real runner.worker.ts in a Node thread; `alive` counts the threads not terminated yet. */
function threads() {
  const count = { created: 0, alive: 0 };
  const create = (): WorkerLike => {
    const thread = new Worker(
      `const { parentPort, workerData } = require("node:worker_threads");
       globalThis.self = { onmessage: null, postMessage: (m) => parentPort.postMessage(m) };
       const early = [];
       const queue = (data) => early.push(data);
       parentPort.on("message", queue);
       import(workerData).then(() => {
         parentPort.off("message", queue);
         parentPort.on("message", (data) => globalThis.self.onmessage({ data }));
         for (const data of early) globalThis.self.onmessage({ data });
       });`,
      { eval: true, workerData: new URL("../worker/runner.worker.ts", import.meta.url).href },
    );
    count.created++;
    count.alive++;
    const adapter: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: (request) => thread.postMessage(request),
      terminate: () => {
        count.alive--;
        void thread.terminate();
      },
    };
    thread.on("message", (data: RunResult) => adapter.onmessage?.({ data }));
    thread.on("error", (error) => adapter.onerror?.(error));
    return adapter;
  };
  return { count, client: new WorkerRunnerClient(create) };
}

describe("runInteractive on the real worker", () => {
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it("does not count the time the learner thinks against the timeout, and holds no worker meanwhile", async () => {
    const { count, client } = threads();
    const request = { ...program('  int x;\n  scanf("%d", &x);\n  printf("%d", x);'), hardwareInputs: { timeoutMs: 1_500 } };
    const result = await runInteractive(client, request, async () => {
      expect(count.alive).toBe(0);
      await sleep(1_800);
      return { text: "3\n" };
    });
    expect(result).toMatchObject({ stdout: "3", exitCode: 0, terminatedByGuard: null });
    expect(count).toEqual({ created: 2, alive: 0 });
  });

  it("still kills an endless loop after an answer, and keeps the output already shown", async () => {
    const { count, client } = threads();
    const request = {
      ...program('  int x;\n  printf("n? ");\n  scanf("%d", &x);\n  while (x) {}'),
      hardwareInputs: { timeoutMs: 1_500, maxSteps: 1e9 },
    };
    const result = await runInteractive(client, request, async () => ({ text: "1\n" }));
    expect(result.terminatedByGuard).toBe("timeout");
    expect(result.stdout).toBe("n? ");
    expect(result.diagnostics.map(({ code }) => code)).toEqual(["timeout"]);
    expect(result.inputRequest).toBeUndefined();
    expect(count.alive).toBe(0);
  });

  it("stops at once in the middle of a wait, with what the program printed so far", async () => {
    const { count, client } = threads();
    const controller = new AbortController();
    const result = await runInteractive(
      client,
      program('  int x;\n  printf("n? ");\n  scanf("%d", &x);'),
      () => {
        setTimeout(() => controller.abort(), 20);
        return new Promise(() => {});
      },
      controller.signal,
    );
    expect(result.stdout).toBe("n? ");
    expect(result.exitCode).toBeUndefined();
    expect(result.inputRequest).toBeUndefined();
    expect(result.diagnostics).toEqual([expect.objectContaining({ code: "cancelled", severity: "error" })]);
    expect(count).toEqual({ created: 1, alive: 0 });
  });

  it("stops a rerun that is still computing", async () => {
    const { count, client } = threads();
    const controller = new AbortController();
    const request = {
      ...program('  int x;\n  printf("n? ");\n  scanf("%d", &x);\n  while (x) {}'),
      hardwareInputs: { timeoutMs: 30_000, maxSteps: 1e9 },
    };
    const result = await runInteractive(
      client,
      request,
      async () => {
        setTimeout(() => controller.abort(), 100);
        return { text: "1\n" };
      },
      controller.signal,
    );
    expect(result.stdout).toBe("n? ");
    expect(result.diagnostics.map(({ code }) => code)).toEqual(["cancelled"]);
    expect(count.alive).toBe(0);
  });
});
