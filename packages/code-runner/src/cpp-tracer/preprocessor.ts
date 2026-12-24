import type { ExecutionProfile } from "@cp/curriculum-schema";
import { NODEMCU_PINS, NU_COMPAT, STANDARD_HEADERS, STRICT_REJECT } from "../core/nu-compat.ts";
import type { DiagnosticItem } from "../core/port.ts";
import { lex, type Token } from "./lexer.ts";

/** Headers whose functions the tracer implements; "conio.h" is added only on standard-c in NU 303203 Compat Mode. */
export const SUPPORTED_HEADERS = [
  ...STANDARD_HEADERS,
  "Arduino.h",
  "Wire.h",
  "LiquidCrystal_I2C.h",
] as const;
const NULL_HEADERS = ["stdio.h", "stdlib.h", "string.h"];

export interface Macro {
  name: string;
  tokens: Token[];
  /** Definition line; the macro applies to tokens after it (0 = predefined). */
  line: number;
  /** Compat warning reported where the program first uses the macro. */
  note?: string;
}

export interface Preprocessed {
  /** Source with directive lines blanked so every token keeps its original line number. */
  text: string;
  /** Every definition of each name in source order, so a use sees the one in force on its line. */
  macros: Map<string, Macro[]>;
  headers: Set<string>;
  /** Every #include and #define the source writes, in order; `headers` also holds the one Arduino adds. */
  directives: { text: "#include" | "#define"; header?: string; line: number }[];
}

/** Expansion limits: a 30-level A → B B → C C chain would otherwise produce 2³⁰ tokens. */
const MAX_EXPANDED_TOKENS = 50_000;
const MAX_MACRO_DEPTH = 64;

/** Values from Arduino-ESP32 core 3.x esp32-hal-gpio.h / Print.h, auto-included like the Arduino IDE does. */
const ARDUINO_MACROS: Record<string, string> = {
  HIGH: "0x1",
  LOW: "0x0",
  INPUT: "0x01",
  OUTPUT: "0x03",
  INPUT_PULLUP: "0x05",
  LED_BUILTIN: "2",
  RISING: "0x01",
  FALLING: "0x02",
  CHANGE: "0x03",
  ONLOW: "0x04",
  ONHIGH: "0x05",
  // Places an ISR in IRAM on the real chip; the tracer has one memory, so it expands to nothing.
  IRAM_ATTR: "",
  NULL: "((void *)0)",
  DEC: "10",
  HEX: "16",
  OCT: "8",
  BIN: "2",
};

export function preprocess(
  source: string,
  profile: ExecutionProfile,
  diagnostics: DiagnosticItem[],
  nuCompat = false,
): Preprocessed {
  const macros = new Map<string, Macro[]>();
  const headers = new Set<string>();
  const directives: Preprocessed["directives"] = [];
  const define = (macro: Macro) =>
    macros.set(macro.name, [...(macros.get(macro.name) ?? []), macro]);
  const predefine = (name: string, body: string, note?: string) =>
    define({ name, tokens: lex(body, diagnostics, 0).slice(0, -1), line: 0, note });
  /** The manual's console idioms belong to its C programs, never to a sketch. */
  const consoleCompat = nuCompat && profile === "standard-c";
  if (profile === "arduino-esp32") {
    headers.add("Arduino.h");
    for (const [name, body] of Object.entries(ARDUINO_MACROS)) predefine(name, body);
    if (nuCompat)
      for (const [name, { gpio, note }] of Object.entries(NODEMCU_PINS))
        predefine(name, String(gpio), note);
  }

  let inComment = false;
  const lines = source.split("\n").map((raw, index) => {
    const line = index + 1;
    const startsInComment = inComment;
    const comment = blockComment(raw, inComment);
    inComment = comment.inComment;
    // A "#" inside a block comment is comment text; a directive ends where a trailing comment opens.
    if (startsInComment || !raw.trimStart().startsWith("#")) return raw;
    const code = comment.openAt >= 0 ? raw.slice(0, comment.openAt) : raw;
    const blank = comment.openAt >= 0 ? "/*" : "";
    const text = code.trimStart();
    const indent = raw.length - raw.trimStart().length;
    const fail = (message: string, code = "preprocessor") =>
      diagnostics.push({ severity: "error", code, message, line, column: indent + 1 });

    const body = text.slice(1).trimStart();
    const directive = readIdentifier(body);
    const rest = body.slice(directive.length);
    if (directive === "include") {
      const target = rest.trim();
      const close = target.startsWith("<") ? ">" : target.startsWith('"') ? '"' : "";
      const end = close ? target.indexOf(close, 1) : -1;
      if (end < 0) {
        fail('#include expects <FILENAME> or "FILENAME"');
        return blank;
      }
      const header = target.slice(1, end);
      const warn = (code: string, message: string) =>
        diagnostics.push({ severity: "warning", code, message, line, column: indent + 1 });
      if (header === "conio.h") {
        if (!consoleCompat) {
          fail(
            profile === "standard-c" ? STRICT_REJECT.conio : STRICT_REJECT.conioSketch,
            "unsupported-header",
          );
          return blank;
        }
        warn("nu-compat-conio", NU_COMPAT.conio);
        headers.add(header);
        directives.push({ text: "#include", header, line });
        return blank;
      }
      if (consoleCompat && close === '"' && STANDARD_HEADERS.includes(header))
        warn("nu-compat-quoted-header", NU_COMPAT.quotedHeader(header));
      if (!(SUPPORTED_HEADERS as readonly string[]).includes(header)) {
        fail(
          `'${header}' is not available in the Tier A tracer (supported: ${SUPPORTED_HEADERS.map((h) => `<${h}>`).join(", ")})`,
          "unsupported-header",
        );
        return blank;
      }
      headers.add(header);
      directives.push({ text: "#include", header, line });
      if (header === "stdio.h") predefine("EOF", "(-1)");
      if (header === "stdlib.h") {
        predefine("EXIT_SUCCESS", "0");
        predefine("EXIT_FAILURE", "1");
      }
      if (NULL_HEADERS.includes(header) && !macros.has("NULL")) predefine("NULL", "((void *)0)");
      return blank;
    }
    if (directive === "define") {
      const afterSpace = rest.trimStart();
      const name = readIdentifier(afterSpace);
      if (!name) {
        fail("macro names must be identifiers");
        return blank;
      }
      const value = afterSpace.slice(name.length);
      if (value.startsWith("(")) {
        // shortcut: object-like macros only, add parameter substitution when a lesson needs SQUARE(x)
        fail(`function-like macro '${name}' is not supported by the Tier A tracer`);
        return blank;
      }
      const tokens = lex(value, diagnostics, line).slice(0, -1);
      const previous = macros.get(name)?.at(-1);
      if (previous && previous.line > 0) {
        diagnostics.push({
          severity: "warning",
          code: "macro-redefined",
          message: `'${name}' redefined (previous definition on line ${previous.line})`,
          line,
          column: indent + 1,
        });
      }
      define({ name, tokens, line });
      directives.push({ text: "#define", line });
      return blank;
    }
    fail(`unsupported preprocessing directive '#${directive}'`);
    return blank;
  });
  return { text: lines.join("\n"), macros, headers, directives };
}

/**
 * Replaces macro names with the definition in force on the use line, never re-expanding a macro
 * inside itself, and stops with a located error once expansion grows past the limits.
 */
export function expandMacros(
  tokens: Token[],
  macros: Map<string, Macro[]>,
  diagnostics: DiagnosticItem[],
): Token[] {
  const out: Token[] = [];
  const noted = new Set<Macro>();
  let expanded = 0;
  let stopped = false;
  const stop = (use: Token, message: string) => {
    stopped = true;
    diagnostics.push({
      severity: "error",
      code: "macro-expansion",
      message,
      line: use.line,
      column: use.col,
    });
  };
  const expand = (token: Token, active: ReadonlySet<string>, use: Token) => {
    if (stopped) return;
    const history = token.kind === "ident" ? macros.get(token.text) : undefined;
    const macro = history?.findLast((m) => m.line < use.line);
    if (!macro || active.has(macro.name)) {
      if (active.size > 0 && ++expanded > MAX_EXPANDED_TOKENS) {
        stop(
          use,
          `macro expansion of '${use.text}' produced more than ${MAX_EXPANDED_TOKENS} tokens`,
        );
        return;
      }
      out.push(token);
      return;
    }
    if (active.size >= MAX_MACRO_DEPTH) {
      stop(use, `macro '${use.text}' expands more than ${MAX_MACRO_DEPTH} macros deep`);
      return;
    }
    if (macro.note && !noted.has(macro)) {
      noted.add(macro);
      diagnostics.push({
        severity: "warning",
        code: "nu-compat-pin-alias",
        message: macro.note,
        line: use.line,
        column: use.col,
      });
    }
    const inside = new Set(active).add(macro.name);
    for (const part of macro.tokens) expand({ ...part, line: use.line, col: use.col }, inside, use);
  };
  for (const token of tokens) expand(token, new Set(), token);
  return out;
}

/** Tracks block comments across lines, skipping string and char literals and line comments. */
function blockComment(line: string, inComment: boolean): { inComment: boolean; openAt: number } {
  let open = inComment;
  let openAt = -1;
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (open) {
      if (c === "*" && line[i + 1] === "/") {
        open = false;
        i++;
      }
    } else if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "/" && line[i + 1] === "/") break;
    else if (c === "/" && line[i + 1] === "*") {
      open = true;
      openAt = i;
      i++;
    }
  }
  return { inComment: open, openAt: open ? openAt : -1 };
}

function readIdentifier(text: string): string {
  let end = 0;
  while (end < text.length) {
    const c = text[end] ?? "";
    const ok =
      (c >= "a" && c <= "z") ||
      (c >= "A" && c <= "Z") ||
      c === "_" ||
      (end > 0 && c >= "0" && c <= "9");
    if (!ok) break;
    end++;
  }
  return text.slice(0, end);
}
