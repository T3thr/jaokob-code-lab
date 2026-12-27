import type { Value } from "./memory.ts";
import { type CType, convert, decode, encode, T, typeName } from "./types.ts";

type Warn = (code: string, message: string) => void;
/** Reads a C string through the interpreter, which checks lifetime and a '\0' within the object (or `limit`). */
type ReadString = (p: Extract<Value, { k: "ptr" }>, limit?: number) => string;

/** The bytes still waiting in stdin; `'\n'` left by a numeric read stays here until something eats it. */
export interface StdinQueue {
  text: string;
  pos: number;
}

const isSpace = (c: string | undefined) =>
  c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f" || c === "\v";
const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";

export function skipSpace(q: StdinQueue): void {
  while (isSpace(q.text[q.pos])) q.pos++;
}

/** strtol-style read; restores the queue and returns null when no digit matches. */
export function scanInteger(
  q: StdinQueue,
  base: 10 | 16 | 8 | 0,
  width = Number.POSITIVE_INFINITY,
): number | null {
  const start = q.pos;
  const limit = Math.min(q.text.length, start + width);
  let i = start;
  let sign = 1;
  if (q.text[i] === "-" || q.text[i] === "+") sign = q.text[i++] === "-" ? -1 : 1;
  let radix = base;
  if (
    (base === 16 || base === 0) &&
    q.text[i] === "0" &&
    (q.text[i + 1] === "x" || q.text[i + 1] === "X")
  ) {
    radix = 16;
    i += 2;
  } else if (base === 0) radix = q.text[i] === "0" ? 8 : 10;
  let value = 0;
  const digitsStart = i;
  while (i < limit) {
    const d = Number.parseInt(q.text[i] ?? "", radix);
    if (Number.isNaN(d)) break;
    value = value * radix + d;
    i++;
  }
  if (i === digitsStart) {
    q.pos = start;
    return null;
  }
  q.pos = i;
  return sign * value;
}

export function scanFloat(q: StdinQueue, width = Number.POSITIVE_INFINITY): number | null {
  const start = q.pos;
  const limit = Math.min(q.text.length, start + width);
  let i = start;
  const at = (k: number) => (k < limit ? q.text[k] : undefined);
  if (at(i) === "-" || at(i) === "+") i++;
  let digits = 0;
  for (; isDigit(at(i)); i++) digits++;
  if (at(i) === ".") {
    i++;
    for (; isDigit(at(i)); i++) digits++;
  }
  if (digits === 0) {
    q.pos = start;
    return null;
  }
  if (
    (at(i) === "e" || at(i) === "E") &&
    (isDigit(at(i + 1)) || ((at(i + 1) === "+" || at(i + 1) === "-") && isDigit(at(i + 2))))
  ) {
    i += 2;
    while (isDigit(at(i))) i++;
  }
  q.pos = i;
  return Number.parseFloat(q.text.slice(start, i));
}

/** Largest printf field width or precision (and Serial.print digits) before clamping, so one call cannot allocate unbounded text. */
export const MAX_FIELD = 1024;

/**
 * %.Nf as glibc prints it: the exact binary64 value in fixed notation, rounded half-to-even.
 * JS toFixed rounds ties up, switches to exponent form at 1e21 and throws past 100 digits.
 */
export function toFixedC(v: number, precision: number): string {
  if (Number.isNaN(v)) return "nan";
  const sign = v < 0 || Object.is(v, -0) ? "-" : "";
  if (!Number.isFinite(v)) return `${sign}inf`;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(v));
  const bits = view.getBigUint64(0);
  const exponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  // |v| = mantissa × 2^shift exactly (subnormals have no hidden bit).
  const mantissa = exponent === 0 ? fraction : fraction | (1n << 52n);
  const shift = (exponent === 0 ? 1 : exponent) - 1075;
  const scaled = mantissa * 10n ** BigInt(precision);
  let digits: bigint;
  if (shift >= 0) digits = scaled << BigInt(shift);
  else {
    const denominator = 1n << BigInt(-shift);
    digits = scaled / denominator;
    const twice = (scaled % denominator) * 2n;
    if (twice > denominator || (twice === denominator && digits % 2n === 1n)) digits++;
  }
  const text = digits.toString().padStart(precision + 1, "0");
  return sign + (precision ? `${text.slice(0, -precision)}.${text.slice(-precision)}` : text);
}

const describeArg = (v: Value): string =>
  v.k === "num"
    ? v.type.kind === "float"
      ? "double"
      : typeName(v.type)
    : v.k === "void"
      ? "void"
      : typeName(v.type);

/** Bits a varargs callee would actually see when the caller passed the wrong type (Xtensa: low word first). */
function reinterpretInt(v: Value): number {
  if (v.k !== "num") return 0;
  if (v.type.kind !== "float") return v.n;
  const bytes = encode(T.double, v.n);
  return decode(T.int, bytes.slice(0, 4));
}

function reinterpretDouble(v: Value): number {
  if (v.k !== "num") return 0;
  if (v.type.kind === "float") return v.n;
  return decode(T.double, [...encode(T.int, v.n), 0, 0, 0, 0]);
}

interface Spec {
  flags: string;
  width: number;
  precision: number | null;
  text: string;
}

function pad(body: string, spec: Spec, numeric: boolean): string {
  if (body.length >= spec.width) return body;
  if (spec.flags.includes("-")) return body.padEnd(spec.width, " ");
  if (numeric && spec.flags.includes("0") && spec.precision === null) {
    const signLength = body[0] === "-" || body[0] === "+" || body[0] === " " ? 1 : 0;
    const prefix =
      body.startsWith("0x", signLength) || body.startsWith("0X", signLength)
        ? signLength + 2
        : signLength;
    return body.slice(0, prefix) + body.slice(prefix).padStart(spec.width - prefix, "0");
  }
  return body.padStart(spec.width, " ");
}

const INT_CONVERSIONS = "diuxXoc";

/** printf for the Tier A tracer; mismatched arguments are UB, reported like gcc -Wformat. */
export function formatPrintf(fmt: string, args: Value[], warn: Warn, read: ReadString): string {
  let out = "";
  let argIndex = 0;
  let i = 0;
  while (i < fmt.length) {
    const c = fmt[i] ?? "";
    if (c !== "%") {
      out += c;
      i++;
      continue;
    }
    const start = i++;
    let flags = "";
    while ("-+ #0".includes(fmt[i] ?? "x")) flags += fmt[i++];
    let width = 0;
    if (fmt[i] === "*") {
      i++;
      const w = args[argIndex++];
      width = w?.k === "num" ? w.n : 0;
      // C11 7.21.6.1p5: a negative * width means the '-' flag plus a positive width.
      if (width < 0) {
        flags += "-";
        width = -width;
      }
    } else while (isDigit(fmt[i])) width = width * 10 + Number(fmt[i++]);
    let precision: number | null = null;
    if (fmt[i] === ".") {
      i++;
      precision = 0;
      if (fmt[i] === "*") {
        i++;
        const p = args[argIndex++];
        precision = p?.k === "num" && p.n >= 0 ? p.n : null;
      } else while (isDigit(fmt[i])) precision = precision * 10 + Number(fmt[i++]);
    }
    let length = "";
    while ("hlzjtL".includes(fmt[i] ?? "x")) length += fmt[i++];
    const conv = fmt[i++] ?? "";
    const text = fmt.slice(start, i);
    const clamp = (value: number, what: string) => {
      if (value <= MAX_FIELD) return value;
      warn(
        "printf-clamped",
        `${what} ${value} in '${text}' is above the Tier A limit of ${MAX_FIELD}; clamped to ${MAX_FIELD}`,
      );
      return MAX_FIELD;
    };
    width = clamp(width, "field width");
    if (precision !== null) precision = clamp(precision, "precision");
    const spec: Spec = { flags, width, precision, text };

    if (conv === "%") {
      out += "%";
      continue;
    }
    if (!"diuxXocsfF".includes(conv) || conv === "") {
      warn("printf-unsupported", `conversion '${spec.text}' is not supported by the Tier A tracer`);
      out += spec.text;
      continue;
    }
    const arg = args[argIndex++];
    if (!arg) {
      warn(
        "printf-missing-argument",
        `format '${spec.text}' expects a matching argument (undefined behavior)`,
      );
      continue;
    }

    if (conv === "s") {
      if (arg.k === "ptr" || arg.k === "agg") {
        const ptr =
          arg.k === "ptr" ? arg : { k: "ptr" as const, type: arg.type, base: arg.slot, index: 0 };
        if (!ptr.base)
          warn(
            "printf-null",
            `format '${spec.text}' was given a NULL pointer (undefined behavior)`,
          );
        // %.Ns reads at most N bytes, so the array needs no '\0' within them (C11 7.21.6.1p8).
        const text = ptr.base ? read(ptr, precision ?? undefined) : "(null)";
        out += pad(text, spec, false);
      } else {
        warn(
          "printf-format-mismatch",
          `format '${spec.text}' expects argument of type 'char *', but argument has type '${describeArg(arg)}'`,
        );
      }
      continue;
    }

    if (INT_CONVERSIONS.includes(conv)) {
      if (arg.k !== "num" || arg.type.kind === "float") {
        warn(
          "printf-format-mismatch",
          `format '${spec.text}' expects argument of type '${conv === "c" ? "int" : conv === "d" || conv === "i" ? (length.includes("l") ? "long" : "int") : "unsigned int"}', but argument has type '${describeArg(arg)}' (undefined behavior)`,
        );
      }
      const raw = reinterpretInt(arg);
      if (conv === "c") {
        out += pad(String.fromCharCode(raw & 0xff), spec, false);
        continue;
      }
      const width8 = length === "hh" ? 1 : length === "h" ? 2 : 4;
      const signed = conv === "d" || conv === "i";
      const n = convert(raw, { kind: "int", name: "", size: width8, signed });
      const radix = conv === "x" || conv === "X" ? 16 : conv === "o" ? 8 : 10;
      let digits = Math.abs(n).toString(radix);
      if (conv === "X") digits = digits.toUpperCase();
      if (precision !== null)
        digits = precision === 0 && n === 0 ? "" : digits.padStart(precision, "0");
      const prefix =
        flags.includes("#") && n !== 0
          ? conv === "x"
            ? "0x"
            : conv === "X"
              ? "0X"
              : conv === "o"
                ? "0"
                : ""
          : "";
      const sign =
        n < 0
          ? "-"
          : signed && flags.includes("+")
            ? "+"
            : signed && flags.includes(" ")
              ? " "
              : "";
      out += pad(sign + prefix + digits, spec, true);
      continue;
    }

    if (arg.k !== "num" || arg.type.kind !== "float") {
      warn(
        "printf-format-mismatch",
        `format '${spec.text}' expects argument of type 'double', but argument has type '${describeArg(arg)}' (undefined behavior)`,
      );
    }
    let body = toFixedC(reinterpretDouble(arg), precision ?? 6);
    if (!body.startsWith("-"))
      body = (flags.includes("+") ? "+" : flags.includes(" ") ? " " : "") + body;
    out += pad(body, spec, Number.isFinite(reinterpretDouble(arg)));
  }
  if (argIndex < args.length) {
    warn("printf-extra-arguments", "too many arguments for format");
  }
  return out;
}

/** Arduino Print::print for numbers: integers in a base, floats with Print::printFloat rounding. */
export function arduinoPrint(
  v: Value,
  option: number | undefined,
  warn: Warn,
  read: ReadString,
): string {
  if (v.k === "strval") return v.value;
  if (v.k === "ptr" || v.k === "agg")
    return read(v.k === "ptr" ? v : { k: "ptr", type: v.type, base: v.slot, index: 0 });
  if (v.k === "void") {
    warn("print-void", "cannot print a void value");
    return "";
  }
  if (v.type.kind === "float") {
    const digits = option ?? 2;
    if (digits > MAX_FIELD)
      warn(
        "print-clamped",
        `${digits} decimal places is above the Tier A limit of ${MAX_FIELD}; clamped`,
      );
    return printFloat(v.n, Math.min(digits, MAX_FIELD));
  }
  if (v.type.kind === "int" && v.type.name === "char" && option === undefined)
    return String.fromCharCode(v.n & 0xff);
  const base = option ?? 10;
  if (![2, 8, 10, 16].includes(base)) {
    warn("print-base", `unsupported print base ${base}`);
  }
  const unsigned = v.type.kind === "int" && !v.type.signed;
  if (base === 10) return String(unsigned ? v.n >>> 0 : v.n);
  return (v.n >>> 0).toString(base).toUpperCase();
}

export function printFloat(value: number, digits: number): string {
  if (Number.isNaN(value)) return "nan";
  if (!Number.isFinite(value)) return "inf";
  if (value > 4294967040.0 || value < -4294967040.0) return "ovf";
  let n = value;
  let out = "";
  if (n < 0) {
    out = "-";
    n = -n;
  }
  let rounding = 0.5;
  for (let i = 0; i < digits; i++) rounding /= 10;
  n += rounding;
  const intPart = Math.floor(n) >>> 0;
  let remainder = n - intPart;
  out += String(intPart);
  if (digits > 0) out += ".";
  for (let i = 0; i < digits; i++) {
    remainder *= 10;
    const digit = Math.floor(remainder);
    out += String(digit);
    remainder -= digit;
  }
  return out;
}

/** The pointee type scanf writes for a conversion, e.g. %lf → double, %hhd → char. */
export function scanTargetType(conv: string, length: string): CType {
  if ("fFeEgG".includes(conv)) return length === "l" || length === "L" ? T.double : T.float;
  if (conv === "c" || conv === "s") return T.char;
  const signed = conv === "d" || conv === "i";
  if (length === "hh")
    return signed
      ? { kind: "int", name: "signed char", size: 1, signed }
      : { kind: "int", name: "unsigned char", size: 1, signed };
  if (length === "h")
    return { kind: "int", name: signed ? "short" : "unsigned short", size: 2, signed };
  if (length === "l") return signed ? T.long : T.ulong;
  return signed ? T.int : T.uint;
}
