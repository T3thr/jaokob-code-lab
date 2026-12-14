import { STRICT_REJECT } from "../core/nu-compat.ts";
import {
  DEFAULT_LIMITS,
  type DiagnosticItem,
  emptyResult,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";
import type { Expr, Program, VarDecl } from "./ast.ts";
import type { CType } from "./types.ts";
import { BUILTINS, LCD_METHODS, Machine } from "./interpreter.ts";
import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { expandMacros, preprocess } from "./preprocessor.ts";

/** The header a standard-c program must include before calling each library function. */
const HEADER_OF: Record<string, string> = {
  printf: "stdio.h",
  scanf: "stdio.h",
  getchar: "stdio.h",
  getch: "conio.h",
  exit: "stdlib.h",
  abs: "stdlib.h",
  malloc: "stdlib.h",
  calloc: "stdlib.h",
  free: "stdlib.h",
  strlen: "string.h",
  strcpy: "string.h",
  strncpy: "string.h",
  strcmp: "string.h",
  strcat: "string.h",
  memcpy: "string.h",
  memset: "string.h",
  pow: "math.h",
  sqrt: "math.h",
  fabs: "math.h",
};
/** Arduino-ESP32 core 2.x LEDC calls that core 3.x removed (arduino-esp32 migration guide 2.x → 3.0). */
const REMOVED_LEDC: Record<string, string> = {
  ledcSetup: "ledcSetup(channel, frequency, resolution)",
  ledcAttachPin: "ledcAttachPin(pin, channel)",
};

type Call = Extract<Expr, { kind: "call" }>;

/**
 * Visits each call with a lookup of the variables in scope at that point: globals, then the
 * function's parameters, then each enclosing block, `for` and `switch`, as C scopes them.
 */
function forEachScopedCall(
  program: Program,
  visit: (call: Call, lookup: (name: string) => CType | undefined) => void,
): void {
  const scopes: Map<string, CType>[] = [new Map(program.globals.map((d) => [d.name, d.type]))];
  const lookup = (name: string) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const type = scopes[i]?.get(name);
      if (type) return type;
    }
    return undefined;
  };
  const within = (scope: Map<string, CType>, body: () => void) => {
    scopes.push(scope);
    body();
    scopes.pop();
  };
  const children = (node: object) => {
    // C types are skipped: a self-referential struct type is a cycle.
    for (const [key, child] of Object.entries(node))
      if (key !== "type" && key !== "returnType") visitNode(child);
  };
  function visitNode(node: unknown): void {
    if (Array.isArray(node)) {
      for (const child of node) visitNode(child);
      return;
    }
    if (!node || typeof node !== "object") return;
    const n = node as { kind?: unknown; decls?: VarDecl[] };
    if (n.kind === "block" || n.kind === "for" || n.kind === "switch") {
      within(new Map(), () => children(node));
      return;
    }
    if (n.kind === "decl") {
      // A name is in scope from its own declarator on, initializer included.
      for (const decl of n.decls ?? []) {
        scopes.at(-1)?.set(decl.name, decl.type);
        visitNode(decl.init);
        visitNode(decl.lengthExpr);
      }
      return;
    }
    if (n.kind === "call") visit(node as Call, lookup);
    children(node);
  }
  for (const decl of program.globals) visitNode(decl.init);
  for (const fn of program.functions.values())
    within(new Map(fn.params.map((param) => [param.name, param.type])), () =>
      within(new Map(), () => visitNode(fn.body)),
    );
}

const isFunctionPointer = (type: CType | undefined) =>
  type?.kind === "pointer" && type.to.kind === "fn";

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
  for (const [name, lcd] of program.lcds) {
    if (!headers.has("LiquidCrystal_I2C.h"))
      error(
        "unknown-type",
        `'LiquidCrystal_I2C' does not name a type (for '${name}'): add #include <LiquidCrystal_I2C.h>`,
        lcd.line,
        lcd.col,
      );
  }
  const other = profile === "standard-c" ? "arduino-esp32" : "standard-c";
  forEachScopedCall(program, (call, lookup) => {
    // A call through an expression (`ops[i](x)`, `(*cb)(x)`) is checked as it runs.
    if (call.callee === "") return;
    const notFunction = () =>
      error(
        "not-function",
        `called object '${call.callee}' is not a function or function pointer`,
        call.line,
        call.col,
      );
    const [object = "", method = ""] = call.callee.split(".");
    // A visible variable shadows any function or builtin of that name: only a function pointer calls.
    const variable = lookup(object);
    if (variable && !method) {
      if (!isFunctionPointer(variable)) notFunction();
      return;
    }
    if (variable) {
      const field =
        variable.kind === "struct" ? variable.fields.find((f) => f.name === method) : undefined;
      if (!isFunctionPointer(field?.type)) notFunction();
      return;
    }
    if (program.lcds.has(object)) {
      if (!(method in LCD_METHODS))
        error(
          "no-member",
          `'class LiquidCrystal_I2C' has no member named '${method}'`,
          call.line,
          call.col,
        );
      return;
    }
    if (profile === "arduino-esp32" && call.callee in REMOVED_LEDC) {
      error(
        "removed-api",
        `${REMOVED_LEDC[call.callee]} was removed in Arduino-ESP32 core 3.x: call ledcAttach(pin, frequency, resolution) once, then ledcWrite(pin, duty)`,
        call.line,
        call.col,
      );
      return;
    }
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
      const header = profile === "standard-c" ? HEADER_OF[call.callee] : undefined;
      if (header && !headers.has(header)) {
        error(
          "implicit-declaration",
          call.callee === "getch"
            ? STRICT_REJECT.getch
            : `implicit declaration of function '${call.callee}': add #include <${header}>`,
          call.line,
          call.col,
        );
      }
      if (object === "Wire" && !headers.has("Wire.h"))
        error(
          "undeclared",
          "'Wire' was not declared in this scope: add #include <Wire.h>",
          call.line,
          call.col,
        );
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
  // NU 303203 Compat applies to the lab manual's standard-c programs only.
  const nuCompat = request.compatMode === "nu-303203" && profile === "standard-c";
  const pre = preprocess(request.sourceCode, profile, diagnostics, nuCompat);
  const tokens = expandMacros(lex(pre.text, diagnostics), pre.macros, diagnostics);
  if (diagnostics.some((d) => d.severity === "error")) return result;
  const program = parse(tokens, diagnostics, profile === "arduino-esp32", nuCompat);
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
      nuCompat,
    },
    result,
  ).run();
}
