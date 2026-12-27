import { STRICT_REJECT } from "../core/nu-compat.ts";
import {
  DEFAULT_LIMITS,
  type DiagnosticItem,
  emptyResult,
  type RunRequest,
  type RunResult,
} from "../core/port.ts";
import type { Program, Stmt, VarDecl } from "./ast.ts";
import { BUILTINS, LCD_METHODS, NET_OBJECT_METHODS, STRING_METHODS } from "./builtins.ts";
import { Machine } from "./interpreter.ts";
import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { expandMacros, preprocess, spliceTokens } from "./preprocessor.ts";
import type { CType } from "./types.ts";
import { forEachScopedNode } from "./walk.ts";

/** The header a standard-c program must include before calling each library function. */
const HEADER_OF: Record<string, string> = {
  printf: "stdio.h",
  snprintf: "stdio.h",
  scanf: "stdio.h",
  getchar: "stdio.h",
  fgets: "stdio.h",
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
/** Required header for Phase 3 Arduino-ESP32 networking APIs. */
const ARDUINO_HEADER_OF: [prefix: string, header: string][] = [
  ["WiFi.", "WiFi.h"],
  ["ThingSpeak.", "ThingSpeak.h"],
  ["Blynk.", "BlynkSimpleEsp32.h"],
  ["esp_now_", "esp_now.h"],
];
/** Arduino-ESP32 core 2.x LEDC calls that core 3.x removed (arduino-esp32 migration guide 2.x → 3.0). */
const REMOVED_LEDC: Record<string, string> = {
  ledcSetup: "ledcSetup(channel, frequency, resolution)",
  ledcAttachPin: "ledcAttachPin(pin, channel)",
};

const isFunctionPointer = (type: CType | undefined) =>
  type?.kind === "pointer" && type.to.kind === "fn";

/** Rewrites identifiers matching `renames` inside a companion TU AST to isolate file-scope `static` symbols. */
function renameStaticInTu(node: unknown, renames: ReadonlyMap<string, string>): void {
  if (renames.size === 0 || !node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) renameStaticInTu(item, renames);
    return;
  }
  const n = node as Record<string, unknown>;
  if (n.kind === "ident" && typeof n.name === "string") {
    const mapped = renames.get(n.name);
    if (mapped) n.name = mapped;
  } else if (n.kind === "call" && typeof n.callee === "string") {
    const mapped = renames.get(n.callee);
    if (mapped) n.callee = mapped;
  }
  for (const [key, value] of Object.entries(n)) {
    if (key === "type" || key === "returnType") continue;
    renameStaticInTu(value, renames);
  }
}

/** Links companion `.c` translation units into `main`, detecting duplicate symbols and unresolved externs. */
function linkCompanionUnit(
  main: Program,
  unit: Program,
  fileName: string,
  unitIndex: number,
  diagnostics: DiagnosticItem[],
): void {
  const renames = new Map<string, string>();
  const prefix = `__tu${unitIndex}_`;
  for (const fn of unit.functions.values()) {
    if (fn.isStatic && fn.body) renames.set(fn.name, `${prefix}${fn.name}`);
  }
  for (const decl of unit.globals) {
    if (decl.isStatic && !decl.isExtern) renames.set(decl.name, `${prefix}${decl.name}`);
  }
  if (renames.size > 0) {
    for (const fn of unit.functions.values()) renameStaticInTu(fn.body, renames);
    for (const decl of unit.globals) renameStaticInTu(decl.init, renames);
  }
  for (const fn of unit.functions.values()) {
    const targetName = renames.get(fn.name) ?? fn.name;
    const linkedFn = { ...fn, name: targetName, file: fn.file ?? fileName };
    if (fn.isStatic) {
      if (fn.body) main.functions.set(targetName, linkedFn);
      continue;
    }
    const existing = main.functions.get(targetName);
    if (fn.body && existing?.body) {
      diagnostics.push({
        severity: "error",
        code: "duplicate-symbol",
        message: `multiple definition of '${fn.name}' (first defined in ${existing.file ?? "main.c"}:${existing.line})`,
        line: fn.line,
        column: fn.col,
        file: fn.file ?? fileName,
      });
      continue;
    }
    if (fn.body) {
      main.functions.set(targetName, {
        ...linkedFn,
        declLine: existing?.declLine ?? 0,
      });
    } else if (!existing) {
      main.functions.set(targetName, linkedFn);
    }
  }
  const existingGlobalByName = new Map<string, VarDecl>();
  for (const g of main.globals) {
    if (!g.isStatic && !g.isExtern) existingGlobalByName.set(g.name, g);
  }
  for (const decl of unit.globals) {
    const targetName = renames.get(decl.name) ?? decl.name;
    const linkedDecl: VarDecl = { ...decl, name: targetName, file: decl.file ?? fileName };
    if (decl.isStatic) {
      main.globals.push(linkedDecl);
      continue;
    }
    if (decl.isExtern && !decl.init) {
      if (!existingGlobalByName.has(targetName) && !main.globals.some((g) => g.name === targetName))
        main.globals.push(linkedDecl);
      continue;
    }
    const prior = existingGlobalByName.get(targetName);
    if (prior) {
      diagnostics.push({
        severity: "error",
        code: "duplicate-symbol",
        message: `multiple definition of '${decl.name}' (first defined in ${prior.file ?? "main.c"}:${prior.line})`,
        line: decl.line,
        column: decl.col,
        file: decl.file ?? fileName,
      });
      continue;
    }
    // Replace any earlier extern declaration with the real definition.
    const externIdx = main.globals.findIndex((g) => g.name === targetName && g.isExtern);
    if (externIdx >= 0) main.globals.splice(externIdx, 1);
    main.globals.push(linkedDecl);
    existingGlobalByName.set(targetName, linkedDecl);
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
  const error = (code: string, message: string, line: number, column = 1, file?: string) =>
    diagnostics.push({ severity: "error", code, message, line, column, ...(file && { file }) });
  // Resolve extern globals across all linked translation units.
  const definedGlobals = new Set(
    program.globals.filter((g) => !g.isExtern || g.init !== undefined).map((g) => g.name),
  );
  program.globals = program.globals.filter((g) => {
    if (!g.isExtern || g.init !== undefined) return true;
    if (!definedGlobals.has(g.name)) {
      error("undefined-reference", `undefined reference to '${g.name}'`, g.line, g.col, g.file);
    }
    return false;
  });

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
  forEachScopedNode(program, (call, lookup) => {
    if (call.kind !== "call") return;
    // A call through an expression (`ops[i](x)`, `(*cb)(x)`) is checked as it runs.
    if (call.callee === "") return;
    const notFunction = () =>
      error(
        "not-function",
        `called object '${call.callee}' is not a function or function pointer`,
        call.line,
        call.col,
        call.file,
      );
    const [object = "", method = ""] = call.callee.split(".");
    // A visible variable shadows any function or builtin of that name: only a function pointer or object method calls.
    const variable = lookup(object);
    if (variable && !method) {
      if (!isFunctionPointer(variable)) notFunction();
      return;
    }
    if (variable) {
      if (variable.kind === "object") {
        const methods = NET_OBJECT_METHODS[variable.name];
        if (!methods || !(method in methods))
          error(
            "no-member",
            `'class ${variable.name}' has no member named '${method}'`,
            call.line,
            call.col,
            call.file,
          );
        return;
      }
      if (variable.kind === "string" && profile === "arduino-esp32") {
        if (!(method in STRING_METHODS))
          error(
            "no-member",
            `'class String' has no member named '${method}'`,
            call.line,
            call.col,
            call.file,
          );
        return;
      }
      const field =
        variable.kind === "struct" || variable.kind === "union"
          ? variable.fields.find((f) => f.name === method)
          : undefined;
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
          call.file,
        );
      return;
    }
    if (profile === "arduino-esp32" && call.callee in REMOVED_LEDC) {
      error(
        "removed-api",
        `${REMOVED_LEDC[call.callee]} was removed in Arduino-ESP32 core 3.x: call ledcAttach(pin, frequency, resolution) once, then ledcWrite(pin, duty)`,
        call.line,
        call.col,
        call.file,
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
          call.file,
        );
      // Arduino builds generate prototypes for every sketch function; plain C needs them first.
      else if (profile === "standard-c" && call.line < fn.declLine && !call.file) {
        error(
          "implicit-declaration",
          `implicit declaration of function '${fn.name}': declare a prototype before line ${call.line}`,
          call.line,
          call.col,
          call.file,
        );
      }
      if (call.args.length !== fn.params.length) {
        error(
          "argument-count",
          `too ${call.args.length < fn.params.length ? "few" : "many"} arguments to function '${fn.name}' (expected ${fn.params.length}, got ${call.args.length})`,
          call.line,
          call.col,
          call.file,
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
          call.file,
        );
      }
      if (call.callee === "analogWrite" && request.compatMode !== "nu-303203")
        error("analog-write", STRICT_REJECT.analogWrite, call.line, call.col, call.file);
      if (object === "Wire" && !headers.has("Wire.h"))
        error(
          "undeclared",
          "'Wire' was not declared in this scope: add #include <Wire.h>",
          call.line,
          call.col,
          call.file,
        );
      if (profile === "arduino-esp32") {
        const reqHeader = ARDUINO_HEADER_OF.find(([prefix]) => call.callee.startsWith(prefix));
        if (reqHeader && !headers.has(reqHeader[1])) {
          error(
            "undeclared",
            `'${call.callee}' requires #include <${reqHeader[1]}>`,
            call.line,
            call.col,
            call.file,
          );
        }
      }
      return;
    }
    if (call.callee in BUILTINS[other]) {
      error(
        "wrong-profile",
        `'${call.callee}' is only available in the ${other} profile`,
        call.line,
        call.col,
        call.file,
      );
      return;
    }
    error(
      "implicit-declaration",
      `implicit declaration of function '${call.callee}'`,
      call.line,
      call.col,
      call.file,
    );
  });

  // Function-scoped goto and label validation (ISO C11 6.8.1 / 6.8.6.1).
  for (const fn of program.functions.values()) {
    if (!fn.body) continue;
    const labels = new Map<string, number>();
    const gotos: Extract<Stmt, { kind: "goto" }>[] = [];
    const scan = (stmt: Stmt): void => {
      switch (stmt.kind) {
        case "block":
        case "switch":
          for (const inner of stmt.body) scan(inner);
          return;
        case "if":
          scan(stmt.then);
          if (stmt.otherwise) scan(stmt.otherwise);
          return;
        case "while":
        case "doWhile":
        case "for":
          scan(stmt.body);
          return;
        case "label":
          if (labels.has(stmt.name)) {
            error(
              "duplicate-label",
              `duplicate label '${stmt.name}' (first defined on line ${labels.get(stmt.name)})`,
              stmt.line,
              stmt.col,
              stmt.file,
            );
          } else {
            labels.set(stmt.name, stmt.line);
          }
          scan(stmt.stmt);
          return;
        case "goto":
          gotos.push(stmt);
          return;
        default:
          return;
      }
    };
    for (const stmt of fn.body) scan(stmt);
    for (const jump of gotos) {
      if (!labels.has(jump.label)) {
        error("undefined-label", `label '${jump.label}' used but not defined`, jump.line, jump.col, jump.file);
      }
    }
  }
}

/** Synchronous Tier A run for headless Node/Vitest and the worker body: preprocess → lex → parse → link → check → trace. */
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
  const nuCompat = request.compatMode === "nu-303203";
  const sketch = profile === "arduino-esp32";
  const files = request.files;
  const pre = preprocess(request.sourceCode, profile, diagnostics, nuCompat, { files });
  const mainExpanded = expandMacros(lex(pre.text, diagnostics), pre.macros, diagnostics);
  const tokens = spliceTokens(mainExpanded, pre.headerChunks);
  if (diagnostics.some((d) => d.severity === "error")) return result;
  const program = parse(tokens, diagnostics, sketch, nuCompat && !sketch);
  if (!program) return result;

  // Compile and link companion `.c` translation units in deterministic sorted order.
  const companionC = Object.keys(files ?? {})
    .filter((name) => name.endsWith(".c") && name !== "main.c")
    .sort();
  let tuIndex = 0;
  for (const name of companionC) {
    const tuPre = preprocess(files?.[name] ?? "", profile, diagnostics, nuCompat, {
      files,
      fileName: name,
    });
    const tuExpanded = expandMacros(
      lex(tuPre.text, diagnostics, 1, name),
      tuPre.macros,
      diagnostics,
    );
    const tuTokens = spliceTokens(tuExpanded, tuPre.headerChunks);
    if (diagnostics.some((d) => d.severity === "error")) return result;
    const tuProgram = parse(tuTokens, diagnostics, sketch, nuCompat && !sketch);
    if (!tuProgram) return result;
    for (const h of tuPre.headers) pre.headers.add(h);
    linkCompanionUnit(program, tuProgram, name, ++tuIndex, diagnostics);
  }
  if (diagnostics.some((d) => d.severity === "error")) return result;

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
      live: request.live,
      headers: pre.headers,
    },
    result,
  ).run();
}
