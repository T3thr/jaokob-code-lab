import {
  DEFAULT_LIMITS,
  type DiagnosticItem,
  emptyResult,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";
import type { Expr, Program } from "./ast.ts";
import { BUILTINS, Machine } from "./interpreter.ts";
import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { expandMacros, preprocess } from "./preprocessor.ts";

const STDIO = new Set(["printf", "scanf", "getchar"]);

function forEachCall(node: unknown, visit: (call: Extract<Expr, { kind: "call" }>) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) forEachCall(child, visit);
  } else if (node && typeof node === "object") {
    if ((node as { kind?: unknown }).kind === "call")
      visit(node as Extract<Expr, { kind: "call" }>);
    for (const child of Object.values(node)) forEachCall(child, visit);
  }
}

/** Compile-time checks gcc/arduino-cli would reject before the program ever runs. */
function check(
  program: Program,
  request: RunRequest,
  headers: Set<string>,
  diagnostics: DiagnosticItem[],
): void {
  const profile = request.executionProfile;
  const error = (code: string, message: string, line: number, column = 1) =>
    diagnostics.push({ severity: "error", code, message, line, column });
  const entries = profile === "standard-c" ? ["main"] : ["setup", "loop"];
  for (const name of entries) {
    const fn = program.functions.get(name);
    if (!fn?.body) {
      error(
        "missing-entry",
        profile === "standard-c"
          ? "undefined reference to 'main': a standard-c program starts at int main(void)"
          : `undefined reference to '${name}': an arduino-esp32 sketch needs void setup() and void loop()`,
        fn?.line ?? 1,
      );
    }
  }
  const other = profile === "standard-c" ? "arduino-esp32" : "standard-c";
  forEachCall([...program.functions.values(), program.globals], (call) => {
    const fn = program.functions.get(call.callee);
    if (fn) {
      if (!fn.body)
        error(
          "undefined-reference",
          `undefined reference to '${fn.name}' (prototype on line ${fn.line} has no body)`,
          call.line,
          call.col,
        );
      // Arduino builds generate prototypes for every sketch function; plain C needs them first.
      else if (profile === "standard-c" && call.line < fn.declLine) {
        error(
          "implicit-declaration",
          `implicit declaration of function '${fn.name}': declare a prototype before line ${call.line}`,
          call.line,
          call.col,
        );
      }
      if (call.args.length !== fn.params.length) {
        error(
          "argument-count",
          `too ${call.args.length < fn.params.length ? "few" : "many"} arguments to function '${fn.name}' (expected ${fn.params.length}, got ${call.args.length})`,
          call.line,
          call.col,
        );
      }
      return;
    }
    if (call.callee in BUILTINS[profile]) {
      if (STDIO.has(call.callee) && !headers.has("stdio.h")) {
        error(
          "implicit-declaration",
          `implicit declaration of function '${call.callee}': add #include <stdio.h>`,
          call.line,
          call.col,
        );
      }
      return;
    }
    if (call.callee in BUILTINS[other]) {
      error(
        "wrong-profile",
        `'${call.callee}' is only available in the ${other} profile`,
        call.line,
        call.col,
      );
      return;
    }
    error(
      "implicit-declaration",
      `implicit declaration of function '${call.callee}'`,
      call.line,
      call.col,
    );
  });
}

/** Synchronous Tier A run for headless Node/Vitest and the worker body: preprocess → lex → parse → check → trace. */
export function runCpp(request: RunRequest): RunResult {
  const result = emptyResult(request);
  const { diagnostics } = result;
  const profile = request.executionProfile;
  if (profile !== "standard-c" && profile !== "arduino-esp32") {
    diagnostics.push({
      severity: "error",
      code: "profile",
      message: `unknown execution profile '${String(profile)}'`,
      line: 0,
      column: 0,
    });
    return result;
  }
  const pre = preprocess(request.sourceCode, profile, diagnostics);
  const tokens = expandMacros(lex(pre.text, diagnostics), pre.macros, diagnostics);
  if (diagnostics.some((d) => d.severity === "error")) return result;
  const program = parse(tokens, diagnostics, profile === "arduino-esp32");
  if (!program) return result;
  check(program, request, pre.headers, diagnostics);
  if (diagnostics.some((d) => d.severity === "error")) return result;

  const hardware = request.hardwareInputs ?? {};
  return new Machine(
    program,
    {
      profile,
      stdin: request.stdin ?? "",
      hardware,
      maxSteps: hardware.maxSteps ?? DEFAULT_LIMITS.maxSteps,
      maxLoopIterations: hardware.maxLoopIterations ?? DEFAULT_LIMITS.maxLoopIterations,
      loopTickMs: hardware.loopTickMs ?? DEFAULT_LIMITS.loopTickMs,
    },
    result,
  ).run();
}
