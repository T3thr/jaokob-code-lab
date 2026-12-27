import { STRICT_REJECT } from "../core/nu-compat.ts";
import type { RunGuard, RunResult, StepNarration } from "../core/port.ts";
import type { Expr } from "./ast.ts";
import type { HeapManager } from "./interpreter-heap.ts";
import { type At, InputWait, type MachineOptions, ProgramExit, type Ptr } from "./interpreter-helpers.ts";
import { decodeBytes, type Slot, syncUnion, type Value, VOID } from "./memory.ts";
import { formatPrintf, scanFloat, scanInteger, scanTargetType, skipSpace, type StdinQueue } from "./stdio.ts";
import { convert, decode, encode, isArithmetic, isCharType, sizeOf, T, typeName } from "./types.ts";

export interface StdlibHost {
  options: MachineOptions;
  result: RunResult;
  stdin: StdinQueue;
  keys: StdinQueue;
  stdinStreamSlot: Slot;
  heap: HeapManager;
  eval: (e: Expr) => Value;
  integer: (v: Value, at: At) => number;
  num: (v: Value, at: At, op: string) => Extract<Value, { k: "num" }>;
  decay: (v: Value) => Value;
  deref: (v: Value, at: At) => { base: Slot; index: number | null };
  cells: (p: Ptr) => Slot[];
  formatString: (v: Value | undefined, at: At) => string;
  emit: (bytes: string, at: At) => void;
  fail: (code: string, message: string, at: At, guard?: RunGuard | null) => never;
  warn: (code: string, message: string, at: At) => void;
  narrate: (narration: StepNarration) => void;
}

/** Handles C stdlib/stdio/string/math/heap builtins. Returns undefined if `e.callee` belongs elsewhere. */
export function callStdlibBuiltin(host: StdlibHost, e: Extract<Expr, { kind: "call" }>): Value | undefined {
  const args = () => e.args.map((a) => host.eval(a));
  const int = (n: number): Value => ({ k: "num", type: T.int, n });
  const double = (n: number): Value => ({ k: "num", type: T.double, n });
  const number = (v: Value | undefined) => host.num(v ?? VOID, e, e.callee).n;

  switch (e.callee) {
    case "getch": {
      host.narrate({ actorFrom: "stdin", actorTo: "cpu", busKind: "io", op: "io-read", packetLabel: "getch" });
      // getch() exists only in NU 303203 Compat on standard-c, whatever names the program declares.
      if (host.options.profile !== "standard-c" || !host.options.nuCompat)
        return host.fail("implicit-declaration", STRICT_REJECT.getch, e);
      // conio getch(): the next key without echo; at end of input 0, so a trailing getch() ends cleanly.
      const queue = host.options.live ? host.keys : host.stdin;
      const before = queue.pos;
      const ended = before >= queue.text.length;
      if (ended && host.options.live) throw new InputWait("key");
      const c = ended ? 0 : queue.text.charCodeAt(queue.pos++);
      recordStdin(host, "getch", before, e, queue);
      return int(c);
    }
    case "exit":
      throw new ProgramExit(convert(host.integer(args()[0] ?? VOID, e), T.int), e);
    case "abs": {
      const [v] = args();
      if (v?.k === "num" && v.type.kind === "float" && host.options.profile === "arduino-esp32")
        return { k: "num", type: v.type, n: Math.abs(v.n) };
      const n = convert(number(v), T.int);
      if (n === -(2 ** 31))
        host.warn("signed-overflow", "abs(INT_MIN) does not fit in 'int' (undefined behavior)", e);
      return int(convert(Math.abs(n), T.int));
    }
    case "pow": {
      const [base, exponent] = args();
      return double(number(base) ** number(exponent));
    }
    case "sqrt":
      return double(Math.sqrt(number(args()[0])));
    case "fabs":
      return double(Math.abs(number(args()[0])));
    case "malloc":
      return host.heap.allocate(convert(number(args()[0]), T.sizeT), false, e);
    case "calloc": {
      const [count, size] = args().map((v) => convert(number(v), T.sizeT));
      // count × size is exact here, so an overflowing request fails like a full heap (C11 7.22.3.2).
      return host.heap.allocate((count ?? 0) * (size ?? 0), true, e);
    }
    case "free":
      host.heap.release(args()[0], e);
      return VOID;
    case "strlen":
      return { k: "num", type: T.sizeT, n: host.heap.cString(args()[0], e, "strlen").length };
    case "strcmp": {
      const [a, b] = args();
      const x = host.heap.cString(a, e, "strcmp");
      const y = host.heap.cString(b, e, "strcmp");
      let k = 0;
      while (k < x.length && x[k] === y[k]) k++;
      return int((x.charCodeAt(k) || 0) - (y.charCodeAt(k) || 0));
    }
    case "strcpy":
    case "strcat": {
      const [dst, src] = args();
      const text = host.heap.cString(src, e, e.callee);
      const at = e.callee === "strcat" ? host.heap.cString(dst, e, "strcat").length : 0;
      return host.heap.writeChars(dst, at, `${text}\0`, e);
    }
    case "strncpy": {
      const [dst, src, count] = args();
      const n = convert(number(count), T.sizeT);
      const { p, cells } = host.heap.destination(dst, e);
      host.heap.checkRoom(p, n, cells.length, e);
      const text = host.heap.cString(src, e, "strncpy", n);
      return host.heap.writeChars(dst, 0, text.padEnd(n, "\0"), e);
    }
    case "memset": {
      const [dst, value, count] = args();
      const byte = number(value) & 0xff;
      const n = convert(number(count), T.sizeT);
      host.heap.writeBytes(host.heap.region(dst, n, e, "memset"), new Array<number>(n).fill(byte), e);
      return host.decay(dst ?? VOID);
    }
    case "memcpy": {
      const [dst, src, count] = args();
      const n = convert(number(count), T.sizeT);
      const from = host.heap.region(src, n, e, "memcpy");
      host.heap.writeBytes(host.heap.region(dst, n, e, "memcpy"), host.heap.readBytes(from, n), e, from);
      return host.decay(dst ?? VOID);
    }
    case "printf": {
      const [fmt, ...rest] = args();
      host.narrate({ actorFrom: "cpu", actorTo: "stdout", busKind: "io", op: "io-write", packetLabel: "printf" });
      const bytes = formatPrintf(
        host.formatString(fmt, e),
        rest,
        (code, message) => host.warn(code, message, e),
        (ptr, limit) => host.heap.cString(ptr, e, "printf", limit),
      );
      host.emit(bytes, e);
      return int(bytes.length);
    }
    case "snprintf": {
      if (e.args.length < 3)
        return host.fail("argument-count", "snprintf() requires at least 3 arguments (dst, size, format)", e);
      const [dstVal, sizeVal, fmtVal, ...rest] = args();
      host.narrate({ actorFrom: "cpu", actorTo: "ram", busKind: "memory", op: "io-write", packetLabel: "snprintf" });
      const size = convert(number(sizeVal), T.sizeT);
      const bytes = formatPrintf(
        host.formatString(fmtVal, e),
        rest,
        (code, message) => host.warn(code, message, e),
        (ptr, limit) => host.heap.cString(ptr, e, "snprintf", limit),
      );
      // ISO C11 7.21.6.5: return untruncated byte count; when size == 0 nothing is written (dst may be NULL).
      if (size === 0) return int(bytes.length);
      const { p, cells } = host.heap.destination(dstVal, e);
      if (size > cells.length) {
        host.warn(
          "buffer-size-exceeded",
          `snprintf() size ${size} exceeds capacity ${cells.length} of '${p.base?.label}'`,
          e,
        );
      }
      host.heap.writeChars(dstVal, 0, `${bytes.slice(0, size - 1)}\0`, e);
      return int(bytes.length);
    }
    case "scanf":
      host.narrate({ actorFrom: "stdin", actorTo: "ram", busKind: "io", op: "io-read", packetLabel: "scanf" });
      return int(runScanf(host, e));
    case "getchar": {
      host.narrate({ actorFrom: "stdin", actorTo: "cpu", busKind: "io", op: "io-read", packetLabel: "getchar" });
      const before = host.stdin.pos;
      const c = stdinEnded(host) ? -1 : host.stdin.text.charCodeAt(host.stdin.pos++);
      recordStdin(host, "getchar", before, e);
      return int(c);
    }
    case "fgets": {
      host.narrate({ actorFrom: "stdin", actorTo: "ram", busKind: "io", op: "io-read", packetLabel: "fgets" });
      const [bufVal, sizeVal, streamVal] = args();
      if (streamVal?.k !== "ptr" || streamVal.base !== host.stdinStreamSlot) {
        return host.fail("fgets-stream", "fgets() only supports 'stdin' in the Tier A tracer", e);
      }
      const size = host.integer(sizeVal ?? VOID, e);
      const nullPtr: Value = { k: "ptr", type: { kind: "pointer", to: T.char }, base: null, index: null };
      if (size <= 0) return nullPtr;
      const { p, cells } = host.heap.destination(bufVal, e);
      if (size > cells.length) {
        host.fail(
          "buffer-overflow",
          `fgets() size ${size} exceeds capacity ${cells.length} of '${p.base?.label}'`,
          e,
        );
      }
      if (size === 1) {
        host.heap.writeChars(bufVal, 0, "\0", e);
        return p;
      }
      const before = host.stdin.pos;
      if (stdinEnded(host)) {
        recordStdin(host, "fgets", before, e);
        return nullPtr;
      }
      let chunk = "";
      while (chunk.length < size - 1) {
        if (host.stdin.pos >= host.stdin.text.length) {
          if (host.options.live && !host.options.live.eof) throw new InputWait("line");
          break;
        }
        const ch = host.stdin.text[host.stdin.pos++] ?? "";
        chunk += ch;
        if (ch === "\n") break;
      }
      host.heap.writeChars(bufVal, 0, `${chunk}\0`, e);
      recordStdin(host, "fgets", before, e);
      return p;
    }
    default:
      return undefined;
  }
}

function stdinEnded(host: StdlibHost, need = 1): boolean {
  const left = host.stdin.text.length - host.stdin.pos;
  if (left < need && host.options.live && !host.options.live.eof) throw new InputWait("line");
  return left <= 0;
}

function recordStdin(
  host: StdlibHost,
  call: "scanf" | "getchar" | "getch" | "fgets",
  before: number,
  at: At,
  queue = host.stdin,
): void {
  host.result.stdinBufferSnapshots.push({
    step: host.result.steps.length - 1,
    line: at.line,
    call,
    before: decodeBytes(queue.text.slice(before)),
    after: decodeBytes(queue.text.slice(queue.pos)),
  });
}

function runScanf(host: StdlibHost, e: Extract<Expr, { kind: "call" }>): number {
  const [fmtExpr, ...argExprs] = e.args;
  const fmt = host.formatString(fmtExpr ? host.eval(fmtExpr) : undefined, e);
  const args = argExprs.map((a) => host.eval(a));
  args.forEach((arg, i) => {
    if (arg.k === "num") {
      const expr = argExprs[i] as Expr;
      const name = expr.kind === "ident" ? expr.name : "the variable";
      host.fail(
        "scanf-missing-address",
        `scanf argument ${i + 2} has type '${typeName(arg.type)}', but scanf needs its address: write &${name} (undefined behavior, usually a crash)`,
        expr,
      );
    }
  });
  const q = host.stdin;
  const before = q.pos;
  let assigned = 0;
  let argIndex = 0;
  let eof = false;
  let i = 0;
  while (i < fmt.length) {
    const c = fmt[i] ?? "";
    if (c === " " || c === "\t" || c === "\n") {
      skipSpace(q);
      stdinEnded(host);
      i++;
      continue;
    }
    if (c !== "%") {
      if (stdinEnded(host)) {
        eof = true;
        break;
      }
      if (q.text[q.pos] !== c) break;
      q.pos++;
      i++;
      continue;
    }
    i++;
    const suppress = fmt[i] === "*";
    if (suppress) i++;
    let width = 0;
    while ((fmt[i] ?? "") >= "0" && (fmt[i] ?? "") <= "9") width = width * 10 + Number(fmt[i++]);
    let length = "";
    while ("hlL".includes(fmt[i] ?? "x")) length += fmt[i++];
    const conv = fmt[i++] ?? "";
    if (conv !== "c") skipSpace(q);
    if (conv === "%") {
      stdinEnded(host);
      if (q.text[q.pos] !== "%") break;
      q.pos++;
      continue;
    }
    if (!"diuxofeEgGcs".includes(conv) || conv === "") {
      host.warn("scanf-unsupported", `conversion '%${length}${conv}' is not supported by the Tier A tracer`, e);
      break;
    }
    if (stdinEnded(host, conv === "c" ? width || 1 : 1)) {
      eof = true;
      break;
    }
    let value: number | string | null;
    if (conv === "c") {
      value = q.text.slice(q.pos, q.pos + (width || 1));
      q.pos += value.length;
    } else if (conv === "s") {
      const start = q.pos;
      while (
        q.pos < q.text.length &&
        !" \t\n\r\f\v".includes(q.text[q.pos] ?? "") &&
        (!width || q.pos - start < width)
      )
        q.pos++;
      value = q.text.slice(start, q.pos);
    } else if ("feEgG".includes(conv)) value = scanFloat(q, width || undefined);
    else
      value = scanInteger(
        q,
        conv === "x" ? 16 : conv === "o" ? 8 : conv === "i" ? 0 : 10,
        width || undefined,
      );
    if (value === null) break;
    if (suppress) continue;
    const arg = args[argIndex++];
    if (!arg) {
      host.warn("scanf-missing-argument", "scanf format has more conversions than arguments (undefined behavior)", e);
      break;
    }
    storeScanned(host, arg, conv, length, value, argExprs[argIndex - 1] ?? e);
    assigned++;
  }
  recordStdin(host, "scanf", before, e);
  return eof && assigned === 0 ? -1 : assigned;
}

function storeScanned(
  host: StdlibHost,
  arg: Value,
  conv: string,
  length: string,
  value: number | string,
  at: At,
): void {
  const ptr: Ptr | null =
    arg.k === "ptr"
      ? arg
      : arg.k === "agg" && arg.type.kind === "array"
        ? { k: "ptr", type: arg.type, base: arg.slot, index: 0 }
        : null;
  if (!ptr) host.fail("scanf-argument", "scanf argument must be the address of a variable", at);
  const target = scanTargetType(conv, length);
  const spec = `%${length}${conv}`;
  const { base, index } = host.deref(ptr, at);
  const firstSlot = (index === null ? base : base.items?.[index]) as Slot;

  if (typeof value === "string") {
    const bytes = conv === "s" ? `${value}\0` : value;
    const cells = host.cells({ ...ptr, base, index });
    const capacity = cells.length;
    if (firstSlot.isConst) host.fail("read-only", `scanf cannot write into read-only object '${firstSlot.label}'`, at);
    if (!isCharType(firstSlot.type)) {
      host.warn(
        "scanf-format-mismatch",
        `format '${spec}' expects argument of type 'char *', but argument has type '${typeName(firstSlot.type)} *'`,
        at,
      );
    }
    if (bytes.length > capacity) {
      host.fail(
        "buffer-overflow",
        `scanf '${spec}' wrote ${bytes.length} bytes into '${firstSlot.label}', which holds ${capacity} (buffer overflow; give %s a width such as %${capacity - 1}s)`,
        at,
      );
    }
    [...bytes].forEach((ch, k) => {
      const slot = cells[k] as Slot;
      slot.n = convert(ch.charCodeAt(0), slot.type);
      slot.init = true;
      syncUnion(slot);
    });
    return;
  }

  const slot = firstSlot;
  if (slot.isConst) host.fail("read-only", `scanf cannot write into read-only object '${slot.label}'`, at);
  if (!isArithmetic(slot.type))
    host.fail("scanf-argument", `scanf '${spec}' cannot store into '${typeName(slot.type)}'`, at);
  if (slot.type.kind === target.kind && sizeOf(slot.type) === sizeOf(target)) {
    slot.n = convert(value, slot.type);
    slot.init = true;
    syncUnion(slot);
    return;
  }
  host.warn(
    "scanf-format-mismatch",
    `format '${spec}' expects argument of type '${typeName(target)} *', but argument has type '${typeName(slot.type)} *' (undefined behavior)`,
    at,
  );
  const bytes = slot.init ? encode(slot.type, slot.n) : new Array<number>(sizeOf(slot.type)).fill(0);
  encode(target, convert(value, target)).forEach((byte, k) => {
    if (k < bytes.length) bytes[k] = byte;
  });
  slot.n = decode(slot.type, bytes);
  slot.init = true;
  syncUnion(slot);
}
