import type { DiagnosticItem } from "../core/port.ts";
import { type CType, convert, T } from "./types.ts";

export const UTF8 = new TextEncoder();

interface Loc {
  line: number;
  col: number;
  file?: string;
  includeLine?: number;
}

export type Token = Loc &
  (
    | { kind: "ident"; text: string }
    | { kind: "number"; text: string; value: number; type: CType }
    | { kind: "char"; text: string; value: number }
    /** `value` is a byte string: one JS char per stored byte, UTF-8 for non-ASCII text. */
    | { kind: "string"; text: string; value: string }
    | { kind: "punct"; text: string }
    | { kind: "eof"; text: "" }
  );

const PUNCTUATORS = [
  "<<=",
  ">>=",
  "...",
  "->",
  "++",
  "--",
  "<<",
  ">>",
  "<=",
  ">=",
  "==",
  "!=",
  "&&",
  "||",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "::",
  ..."+-*/%=<>!~&|^?:;,.()[]{}#",
];

const SIMPLE_ESCAPES: Record<string, number> = {
  n: 10,
  t: 9,
  r: 13,
  "0": 0,
  a: 7,
  b: 8,
  f: 12,
  v: 11,
  "\\": 92,
  "'": 39,
  '"': 34,
  "?": 63,
};

const isDigit = (c: string) => c >= "0" && c <= "9";
const isIdentStart = (c: string) => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_";
const isIdentPart = (c: string) => isIdentStart(c) || isDigit(c);
const isSpace = (c: string) =>
  c === " " || c === "\t" || c === "\r" || c === "\n" || c === "\f" || c === "\v";

/** Scans C source into tokens; positions are 1-based and survive blanked preprocessor lines. */
export function lex(
  source: string,
  diagnostics: DiagnosticItem[],
  firstLine = 1,
  file?: string,
): Token[] {
  const tokens: Token[] = [];
  const tag = file ? { file } : {};
  let i = 0;
  let line = firstLine;
  let lineStart = 0;
  const col = (at: number) => at - lineStart + 1;
  const error = (message: string, at: number, code = "syntax") =>
    diagnostics.push({ severity: "error", code, message, line, column: col(at), ...tag });
  const newline = (at: number) => {
    line++;
    lineStart = at + 1;
  };

  /** Reads one source character or escape of a literal at i as the bytes C stores (UTF-8 for raw text). */
  const readLiteralBytes = (): number[] => {
    if (source[i] !== "\\") {
      const codePoint = source.codePointAt(i) ?? 0;
      const raw = String.fromCodePoint(codePoint);
      i += raw.length;
      return [...UTF8.encode(raw)];
    }
    const e = source[i + 1] ?? "";
    if (e === "x") {
      let j = i + 2;
      let value = 0;
      while (j < source.length && "0123456789abcdefABCDEF".includes(source[j] ?? "")) {
        value = value * 16 + Number.parseInt(source[j] ?? "0", 16);
        j++;
      }
      i = j;
      return [value & 0xff];
    }
    if (e >= "0" && e <= "7" && isDigit(source[i + 2] ?? "")) {
      let j = i + 1;
      let value = 0;
      while (j < i + 4 && (source[j] ?? "") >= "0" && (source[j] ?? "") <= "7") {
        value = value * 8 + Number(source[j]);
        j++;
      }
      i = j;
      return [value & 0xff];
    }
    const simple = SIMPLE_ESCAPES[e];
    if (simple === undefined) error(`unknown escape sequence '\\${e}'`, i);
    i += 2;
    return [simple ?? e.charCodeAt(0)];
  };

  while (i < source.length) {
    const c = source[i] ?? "";
    const start = i;
    if (c === "\n") {
      newline(i);
      i++;
      continue;
    }
    if (isSpace(c)) {
      i++;
      continue;
    }
    if (c === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && source[i + 1] === "*") {
      const openLine = line;
      const openCol = col(i);
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") newline(i);
        i++;
      }
      if (i >= source.length) {
        diagnostics.push({
          severity: "error",
          code: "syntax",
          message: "unterminated comment",
          line: openLine,
          column: openCol,
          ...tag,
        });
        break;
      }
      i += 2;
      continue;
    }
    if (isIdentStart(c)) {
      while (i < source.length && isIdentPart(source[i] ?? "")) i++;
      tokens.push({ kind: "ident", text: source.slice(start, i), line, col: col(start), ...tag });
      continue;
    }
    if (isDigit(c) || (c === "." && isDigit(source[i + 1] ?? ""))) {
      const token = readNumber(source, start, line, col(start), error);
      i = start + token.text.length;
      tokens.push({ ...token, ...tag });
      continue;
    }
    if (c === "'") {
      i++;
      if (source[i] === "'" || source[i] === "\n" || i >= source.length) {
        error("empty character constant", start);
        i++;
        continue;
      }
      const bytes = readLiteralBytes();
      if (source[i] !== "'") {
        error("missing terminating ' character", start);
        while (i < source.length && source[i] !== "'" && source[i] !== "\n") i++;
      }
      i++;
      if (bytes.length > 1) {
        diagnostics.push({
          severity: "warning",
          code: "multichar",
          message: "multi-character character constant (a char holds 1 byte; use a string)",
          line,
          column: col(start),
          ...tag,
        });
      }
      // A one-byte constant is a (signed) char widened to int, so '\xff' == -1 as on GCC.
      const value =
        bytes.length === 1
          ? convert(bytes[0] ?? 0, T.char)
          : convert(
              bytes.reduce((acc, byte) => acc * 256 + byte, 0),
              T.int,
            );
      tokens.push({
        kind: "char",
        text: source.slice(start, i),
        value,
        line,
        col: col(start),
        ...tag,
      });
      continue;
    }
    if (c === '"') {
      i++;
      let value = "";
      while (i < source.length && source[i] !== '"' && source[i] !== "\n") {
        value += String.fromCharCode(...readLiteralBytes());
      }
      if (source[i] !== '"') {
        error('missing terminating " character', start);
        continue;
      }
      i++;
      tokens.push({
        kind: "string",
        text: source.slice(start, i),
        value,
        line,
        col: col(start),
        ...tag,
      });
      continue;
    }
    const punct = PUNCTUATORS.find((p) => source.startsWith(p, i));
    if (punct) {
      i += punct.length;
      tokens.push({ kind: "punct", text: punct, line, col: col(start), ...tag });
      continue;
    }
    error(`stray '${c}' in program`, start);
    i++;
  }
  tokens.push({ kind: "eof", text: "", line, col: col(i), ...tag });
  return tokens;
}

function readNumber(
  source: string,
  start: number,
  line: number,
  col: number,
  error: (message: string, at: number, code?: string) => void,
): Extract<Token, { kind: "number" }> {
  let i = start;
  const at = (k: number) => source[k] ?? "";
  let radix = 10;
  if (at(i) === "0" && (at(i + 1) === "x" || at(i + 1) === "X")) radix = 16;
  else if (at(i) === "0" && (at(i + 1) === "b" || at(i + 1) === "B")) radix = 2;
  let isFloat = false;
  if (radix !== 10) {
    i += 2;
    const digitsStart = i;
    while (i < source.length && Number.isInteger(Number.parseInt(at(i), radix))) i++;
    if (i === digitsStart)
      error(`invalid ${radix === 16 ? "hexadecimal" : "binary"} literal`, start);
  } else {
    while (isDigit(at(i))) i++;
    if (at(i) === ".") {
      isFloat = true;
      i++;
      while (isDigit(at(i))) i++;
    }
    if (
      (at(i) === "e" || at(i) === "E") &&
      (isDigit(at(i + 1)) || ((at(i + 1) === "+" || at(i + 1) === "-") && isDigit(at(i + 2))))
    ) {
      isFloat = true;
      i += 2;
      while (isDigit(at(i))) i++;
    }
  }
  const body = source.slice(start, i);
  let suffix = "";
  while (isIdentPart(at(i))) suffix += source[i++];
  const text = source.slice(start, i);
  const lower = suffix.toLowerCase();

  if (isFloat) {
    if (lower !== "" && lower !== "f")
      error(`invalid suffix "${suffix}" on floating constant`, start);
    const type = lower === "f" ? T.float : T.double;
    return { kind: "number", text, value: Number.parseFloat(body), type, line, col };
  }
  const digits = radix === 10 ? body : body.slice(2);
  const octal = radix === 10 && body.length > 1 && body.startsWith("0");
  const badOctal = octal ? [...body].find((d) => d === "8" || d === "9") : undefined;
  if (badOctal)
    error(`invalid digit "${badOctal}" in octal constant (a leading 0 means base 8)`, start);
  const value = digits === "" ? 0 : Number.parseInt(digits, octal ? 8 : radix);
  const unsigned = lower.includes("u");
  const longCount = lower.split("l").length - 1;
  if (!["", "u", "l", "ul", "lu"].includes(lower)) {
    error(
      longCount === 2
        ? "long long is not supported by the Tier A tracer (32-bit types only)"
        : `invalid suffix "${suffix}" on integer constant`,
      start,
    );
  }
  // C11 6.4.4.1: decimal literals stay signed unless suffixed; hex/octal/binary may become unsigned.
  let type: CType;
  if (value <= 0x7fffffff && !unsigned) type = longCount ? T.long : T.int;
  else if (value <= 0xffffffff && (unsigned || radix !== 10 || octal))
    type = longCount ? T.ulong : T.uint;
  else {
    error("integer constant is too large for a 32-bit type", start, "range");
    type = T.long;
  }
  return { kind: "number", text, value, type, line, col };
}
