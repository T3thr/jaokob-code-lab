// Tier B (FR-P2-WASM-001): real clang 22 compiles main.c to wasm32-wasi (ILP32, like Tier A and the
// ESP32), then the WASI host runs it. No trace or memory snapshots: only output, status and diagnostics.
import { NU_COMPAT, STANDARD_HEADERS } from "../core/nu-compat.ts";
import { type DiagnosticItem, emptyResult, type RunRequest, type RunResult } from "../core/port.ts";
import { runWasi } from "./wasi-runner.ts";

/** NU 303203 Compat only: conio getch() as the next stdin byte, 0 at end of input, like Tier A. */
const CONIO_H = `#ifndef CP_NU_COMPAT_CONIO_H
#define CP_NU_COMPAT_CONIO_H
#include <stdio.h>
static inline int getch(void) {
  int c = getchar();
  return c == EOF ? 0 : c;
}
#endif
`;

export interface ClangRunOptions {
  /** Download progress of the compiler (about 104 MB the first time). */
  fetchProgress?: (event: { doneLength: number; totalLength: number }) => void;
  /** Called once the compiler is loaded, right before compiling. */
  onReady?: () => void;
}

const DIAGNOSTIC =
  /^([^:\n]+):(\d+):(\d+): (fatal error|error|warning): (.*?)(?: \[-W([\w-]+)[^\]]*\])?$/;
const TOOL_ERROR = /^(?:wasm-ld|clang): error: (.*)$/;

/** clang's gcc-style lines; notes and source excerpts are dropped, link errors have no line. */
export function parseClangDiagnostics(stderr: string): DiagnosticItem[] {
  const items: DiagnosticItem[] = [];
  for (const line of stderr.split("\n")) {
    const found = DIAGNOSTIC.exec(line);
    if (found) {
      const [, file, row, column, level, message = "", flag] = found;
      items.push({
        severity: level === "warning" ? "warning" : "error",
        code: flag ? `clang-${flag}` : "clang",
        message,
        line: Number(row),
        column: Number(column),
        ...(file && file !== "main.c" && { file }),
      });
      continue;
    }
    const tool = TOOL_ERROR.exec(line);
    if (tool)
      items.push({ severity: "error", code: "link", message: tool[1] ?? line, line: 0, column: 0 });
  }
  return items;
}

interface Spot {
  line: number;
  column: number;
  offset: number;
}

/**
 * Finds the NU 303203 idioms the way the Tier A parser sees them: #include lines and an
 * implicit-int `main(` that starts a file-level declaration, skipping comments, strings and
 * char literals, so `int` + newline + `main()`, or a `main()` inside a comment, is not one.
 */
export function scanNuIdioms(source: string): {
  includes: (Spot & { header: string; quoted: boolean })[];
  implicitMains: Spot[];
} {
  const includes: (Spot & { header: string; quoted: boolean })[] = [];
  const implicitMains: Spot[] = [];
  let line = 1;
  let lineStart = 0;
  let depth = 0;
  let previous = "";
  let atLineStart = true;
  /** Index of the next character that is not blank or inside a comment, counting newlines when `track`. */
  const skipBlank = (from: number, track: boolean): number => {
    let i = from;
    for (;;) {
      const c = source[i];
      if (c === "\n") {
        if (track) {
          line++;
          lineStart = i + 1;
          atLineStart = true;
        }
        i++;
      } else if (c === " " || c === "\t" || c === "\r" || c === "\f" || c === "\v") i++;
      else if (c === "/" && source[i + 1] === "/")
        while (i < source.length && source[i] !== "\n") i++;
      else if (c === "/" && source[i + 1] === "*") {
        i += 2;
        while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
          if (track && source[i] === "\n") {
            line++;
            lineStart = i + 1;
          }
          i++;
        }
        i += 2;
      } else return i;
    }
  };
  for (let i = skipBlank(0, true); i < source.length; i = skipBlank(i, true)) {
    const c = source[i] ?? "";
    if (c === "#" && atLineStart) {
      const end = source.indexOf("\n", i);
      const directive = /^#\s*include\s*([<"])([^>"]*)[>"]/.exec(
        source.slice(i, end < 0 ? undefined : end),
      );
      if (directive)
        includes.push({
          header: directive[2] ?? "",
          quoted: directive[1] === '"',
          line,
          column: i - lineStart + 1,
          offset: i,
        });
      i = end < 0 ? source.length : end;
      previous = "";
      continue;
    }
    atLineStart = false;
    if (c === '"' || c === "'") {
      i++;
      while (i < source.length && source[i] !== c && source[i] !== "\n")
        i += source[i] === "\\" ? 2 : 1;
      i++;
      previous = "literal";
      continue;
    }
    const word = /^[A-Za-z_]\w*/.exec(source.slice(i, i + 64))?.[0];
    if (word) {
      const startsDeclaration =
        depth === 0 && (previous === "" || previous === ";" || previous === "}");
      if (word === "main" && startsDeclaration && source[skipBlank(i + 4, false)] === "(")
        implicitMains.push({ line, column: i - lineStart + 1, offset: i });
      previous = word;
      i += word.length;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth = Math.max(0, depth - 1);
    previous = c;
    i++;
  }
  return { includes, implicitMains };
}

/** The same NU 303203 warnings Tier A gives, in the same order: headers first, then main. */
function nuCompatWarnings(source: string): DiagnosticItem[] {
  const { includes, implicitMains } = scanNuIdioms(source);
  const warn = (code: string, message: string, at: Spot): DiagnosticItem => ({
    severity: "warning",
    code,
    message,
    line: at.line,
    column: at.column,
  });
  return [
    ...includes.flatMap((inc) =>
      inc.header === "conio.h"
        ? [warn("nu-compat-conio", NU_COMPAT.conio, inc)]
        : inc.quoted && STANDARD_HEADERS.includes(inc.header)
          ? [warn("nu-compat-quoted-header", NU_COMPAT.quotedHeader(inc.header), inc)]
          : [],
    ),
    ...implicitMains.map((at) => warn("nu-compat-implicit-main", NU_COMPAT.implicitMain, at)),
  ];
}

/**
 * Compat Mode gives clang an `int` before each implicit-int `main(` only, on the same line, so
 * any other function without a return type is still rejected, as Tier A rejects it.
 */
function withExplicitMain(source: string): string {
  let out = source;
  for (const { offset } of scanNuIdioms(source).implicitMains.reverse())
    out = `${out.slice(0, offset)}int ${out.slice(offset)}`;
  return out;
}

export async function runClangCpp(
  request: RunRequest,
  options: ClangRunOptions = {},
): Promise<RunResult> {
  const result = emptyResult(request);
  const fail = (code: string, message: string) => {
    result.diagnostics.push({ severity: "error", code, message, line: 0, column: 0 });
    return result;
  };
  if (request.executionProfile !== "standard-c")
    return fail(
      "profile",
      "the Clang WASM engine compiles standard-c only: it targets wasm32-wasi, not the ESP32, so sketches run on the Tier A tracer",
    );
  const nuCompat = request.compatMode === "nu-303203";
  let clang: typeof import("@yowasp/clang");
  try {
    clang = await import("@yowasp/clang");
    // Loads (or reads from Cache Storage) the compiler resources before the timed compile starts.
    await clang.commands.clang(
      undefined,
      {},
      { fetchProgress: options.fetchProgress ?? (() => {}) },
    );
  } catch (error) {
    return fail(
      "clang-unavailable",
      `the Clang WASM compiler could not be loaded (${error instanceof Error ? error.message : String(error)}); check the connection or use the Tier A tracer`,
    );
  }
  options.onReady?.();

  const files: Record<string, string> = {};
  const extraSources: string[] = [];
  for (const [name, content] of Object.entries(request.files ?? {})) {
    if (name === "main.c") continue;
    files[name] = content;
    if (name.endsWith(".c")) extraSources.push(name);
  }
  extraSources.sort();
  files["main.c"] = nuCompat ? withExplicitMain(request.sourceCode) : request.sourceCode;
  if (nuCompat) files["conio.h"] = CONIO_H;
  // -I. lets #include <conio.h> and local headers resolve from the virtual project directory.
  const hasIncludes = nuCompat || Object.keys(request.files ?? {}).length > 0;
  const args = [
    "-std=c11",
    ...(request.strictWarnings ? ["-Wall", "-Wextra"] : []),
    ...(hasIncludes ? ["-I."] : []),
    "main.c",
    ...extraSources,
    "-o",
    "a.wasm",
  ];
  let stderr = "";
  const decoder = new TextDecoder();
  const sink = (bytes: Uint8Array | null) => {
    if (bytes) stderr += decoder.decode(bytes, { stream: true });
  };
  let output: Record<string, unknown> = {};
  try {
    output = (await clang.commands.clang(args, files, {
      stdout: sink,
      stderr: sink,
      decodeASCII: false,
    })) as Record<string, unknown>;
  } catch (error) {
    // A failed compile or link ends clang with Exit(1); its messages are already in stderr.
    if (!(error instanceof clang.Exit)) throw error;
  }
  if (nuCompat) result.diagnostics.push(...nuCompatWarnings(request.sourceCode));
  result.diagnostics.push(...parseClangDiagnostics(stderr));
  const wasm = output["a.wasm"];
  if (!(wasm instanceof Uint8Array)) {
    if (!result.diagnostics.some((d) => d.severity === "error"))
      fail("clang", stderr.trim() || "clang produced no program");
    return result;
  }

  const run = await runWasi(wasm, { stdin: request.stdin ?? "" });
  result.stdout = run.stdout;
  result.stdinRemaining = run.stdinRemaining;
  // A trapped program never exited, so it has no exit status.
  if (!run.trap) result.exitCode = run.exitCode;
  if (run.truncated)
    result.diagnostics.push({
      severity: "warning",
      code: "stdout-truncated",
      message: "output passed the 1 MiB limit; the rest is not shown",
      line: 0,
      column: 0,
    });
  if (run.trap)
    fail(
      "runtime-trap",
      `the program crashed at run time (${run.trap}): typically an out-of-bounds access, a NULL dereference or runaway recursion`,
    );
  return result;
}
