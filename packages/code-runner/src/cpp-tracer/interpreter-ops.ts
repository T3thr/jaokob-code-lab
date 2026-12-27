import type { ExecutionProfile } from "@cp/curriculum-schema";
import type { RunGuard } from "../core/port.ts";
import type { Expr, Program } from "./ast.ts";
import { BUILTINS, LCD_METHODS, NET_OBJECT_METHODS, STRING_METHODS, VOID_PTR } from "./builtins.ts";
import type { At, Ptr } from "./interpreter-helpers.ts";
import { decodeBytes, type Slot, type Value } from "./memory.ts";
import { type CType, convert, type FunctionType, isArithmetic, promote, T, typeName, usualArithmetic } from "./types.ts";

export interface OpsHost {
  program: Program;
  profile: ExecutionProfile;
  lookup: (name: string, at: At) => Slot;
  findVar: (name: string) => Slot | undefined;
  decay: (v: Value) => Value;
  integer: (v: Value, at: At) => number;
  num: (v: Value, at: At, op: string) => Extract<Value, { k: "num" }>;
  cString: (v: Value | undefined, at: At, fn: string, limit?: number) => string;
  fail: (code: string, message: string, at: At, guard?: RunGuard | null) => never;
  warn: (code: string, message: string, at: At) => void;
}

export function ptrAdd(host: OpsHost, p: Ptr, k: number, at: At): Ptr {
  if (k === 0) return p;
  if (!p.base) return host.fail("null-dereference", "arithmetic on a NULL pointer (undefined behavior)", at);
  if (p.base.type.kind === "fn")
    return host.fail("invalid-operands", "arithmetic on a function pointer is not C", at);
  if (p.base.items && p.index === null)
    return host.fail("pointer-arithmetic", `'&${p.base.label}' points at the whole array, which the tracer cannot step; use ${p.base.label} + i`, at);
  const scalar = !p.base.items;
  const length = p.base.items?.length ?? 1;
  const index = (p.index ?? 0) + k;
  if (index < 0 || index > length) {
    host.fail("pointer-bounds", `pointer arithmetic moves to element ${index} of '${p.base.label}' (valid 0 to ${length}, where ${length} is one past the end; undefined behavior)`, at);
  }
  return { ...p, index: scalar && index === 0 ? null : index };
}

export function evalBinary(host: OpsHost, op: string, a: Value, b: Value, at: At): Value {
  if (host.profile === "arduino-esp32" && (a.k === "strval" || b.k === "strval")) {
    const toText = (v: Value): string =>
      v.k === "strval"
        ? v.value
        : v.k === "ptr" || v.k === "agg"
          ? decodeBytes(host.cString(v, at, "String"))
          : v.k === "num"
            ? String(v.n)
            : "";
    const ls = toText(a);
    const rs = toText(b);
    if (op === "+") return { k: "strval", type: T.arduinoString, value: ls + rs };
    if (op === "==") return { k: "num", type: T.bool, n: Number(ls === rs) };
    if (op === "!=") return { k: "num", type: T.bool, n: Number(ls !== rs) };
  }
  const pa = host.decay(a);
  const pb = host.decay(b);
  if (pa.k === "ptr" || pb.k === "ptr") return pointerBinary(host, op, pa, pb, at);
  const x = host.num(a, at, op);
  const y = host.num(b, at, op);
  if (op === "<<" || op === ">>") return evalShift(host, op, x, y, at);
  const type = usualArithmetic(x.type, y.type);
  const l = convert(x.n, type);
  const r = convert(y.n, type);
  const compare: Record<string, () => boolean> = {
    "==": () => l === r,
    "!=": () => l !== r,
    "<": () => l < r,
    "<=": () => l <= r,
    ">": () => l > r,
    ">=": () => l >= r,
  };
  const test = compare[op];
  if (test) return { k: "num", type: T.int, n: Number(test()) };
  if (op === "&" || op === "|" || op === "^") {
    if (type.kind !== "int")
      host.fail("invalid-operands", `invalid operands to binary '${op}' (have '${typeName(x.type)}' and '${typeName(y.type)}')`, at);
    return { k: "num", type, n: convert(op === "&" ? l & r : op === "|" ? l | r : l ^ r, type) };
  }
  return evalArithmetic(host, op, x, y, at);
}

function pointerBinary(host: OpsHost, op: string, a: Value, b: Value, at: At): Value {
  const bad = (): never =>
    host.fail("invalid-operands", `invalid operands to binary '${op}' with a pointer`, at);
  if (a.k === "ptr" && b.k === "num" && (op === "+" || op === "-"))
    return ptrAdd(host, a, op === "+" ? host.integer(b, at) : -host.integer(b, at), at);
  if (a.k === "num" && b.k === "ptr" && op === "+")
    return ptrAdd(host, b, host.integer(a, at), at);
  const nullConstant = (v: Value) => v.k === "num" && v.n === 0 && v.type.kind !== "float";
  const p = a.k === "ptr" ? a : nullConstant(a) ? ({ k: "ptr", type: VOID_PTR, base: null, index: null } as Ptr) : bad();
  const q = b.k === "ptr" ? b : nullConstant(b) ? ({ k: "ptr", type: VOID_PTR, base: null, index: null } as Ptr) : bad();
  const same = p.base === q.base;
  const offset = (r: Ptr) => r.index ?? 0;
  if (op === "==" || op === "!=")
    return { k: "num", type: T.int, n: Number((same && offset(p) === offset(q)) === (op === "==")) };
  if (!["-", "<", "<=", ">", ">="].includes(op)) return bad();
  if (!same || !p.base)
    host.fail("pointer-compare", `'${op}' on pointers into different objects is undefined behavior (both must point into one array)`, at);
  const d = offset(p) - offset(q);
  if (op === "-") return { k: "num", type: T.int, n: d };
  return { k: "num", type: T.int, n: Number(op === "<" ? d < 0 : op === "<=" ? d <= 0 : op === ">" ? d > 0 : d >= 0) };
}

export function evalArithmetic(
  host: OpsHost,
  op: string,
  a: Extract<Value, { k: "num" }>,
  b: Extract<Value, { k: "num" }>,
  at: At,
): Value {
  const type = usualArithmetic(a.type, b.type);
  const x = convert(a.n, type);
  const y = convert(b.n, type);
  if (type.kind === "float") {
    if (op === "%")
      host.fail("invalid-operands", `invalid operands to binary '%' (have '${typeName(a.type)}' and '${typeName(b.type)}')`, at);
    return { k: "num", type, n: convert(op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : x / y, type) };
  }
  if ((op === "/" || op === "%") && y === 0)
    host.fail("division-by-zero", "division by zero (undefined behavior)", at);
  if (op === "%" && type.kind === "int" && type.signed && y === -1 && x === -(2 ** (type.size * 8 - 1))) {
    host.warn("signed-overflow", `signed integer overflow: ${x} % -1 is undefined behavior because ${x} / -1 overflows '${typeName(type)}'`, at);
  }
  const exact = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : op === "/" ? Math.trunc(x / y) : x % y;
  const n = op === "*" ? convert(Math.imul(x, y), type) : convert(exact, type);
  if (type.kind === "int" && type.signed && n !== exact) {
    host.warn("signed-overflow", `signed integer overflow: ${x} ${op} ${y} does not fit in '${typeName(type)}' (undefined behavior; shown wrapped to ${n}, use an unsigned type for defined wrap-around)`, at);
  }
  return { k: "num", type, n };
}

function evalShift(host: OpsHost, op: string, a: Extract<Value, { k: "num" }>, b: Extract<Value, { k: "num" }>, at: At): Value {
  const type = promote(a.type);
  if (type.kind !== "int" || promote(b.type).kind !== "int")
    host.fail("invalid-operands", `invalid operands to binary '${op}'`, at);
  const x = convert(a.n, type);
  let count = convert(b.n, promote(b.type));
  if (count < 0 || count >= 32) {
    host.warn("shift-count", `shift count ${count} is negative or >= the width of '${typeName(type)}' (undefined behavior)`, at);
    count &= 31;
  }
  if (op === ">>") return { k: "num", type, n: Math.floor(x / 2 ** count) };
  const exact = x * 2 ** count;
  const n = convert(exact, type);
  if (type.kind === "int" && type.signed && n !== exact)
    host.warn("shift-overflow", `left shift of ${x} by ${count} overflows '${typeName(type)}' (undefined behavior)`, at);
  return { k: "num", type, n };
}

export function staticTypeOf(host: OpsHost, e: Expr): CType {
  switch (e.kind) {
    case "num":
      return e.type;
    case "str":
      return { kind: "array", of: T.char, length: e.value.length + 1 };
    case "ident":
      return host.lookup(e.name, e).type;
    case "index": {
      const t = staticTypeOf(host, e.target);
      return t.kind === "array" ? t.of : t.kind === "pointer" ? t.to : host.fail("not-array", "subscripted value is neither array nor pointer", e);
    }
    case "member": {
      const t = staticTypeOf(host, e.target);
      const field = t.kind === "struct" || t.kind === "union" ? t.fields.find((f) => f.name === e.field) : undefined;
      return field?.type ?? host.fail("no-member", `no member named '${e.field}'`, e);
    }
    case "cast":
      return e.type;
    case "sizeofType":
    case "sizeofExpr":
      return T.sizeT;
    case "unary": {
      if (e.op === "&") return { kind: "pointer", to: staticTypeOf(host, e.operand) };
      if (e.op === "!") return T.int;
      const t = staticTypeOf(host, e.operand);
      if (e.op !== "*") return promote(t);
      return t.kind === "pointer" || t.kind === "array"
        ? t.kind === "pointer"
          ? t.to
          : t.of
        : host.fail("not-pointer", "invalid type argument of unary '*' (have a non-pointer)", e);
    }
    case "update":
      return staticTypeOf(host, e.operand);
    case "binary": {
      if (["==", "!=", "<", "<=", ">", ">=", "&&", "||"].includes(e.op)) return T.int;
      const l = staticTypeOf(host, e.left);
      if (e.op === "<<" || e.op === ">>") return promote(l);
      const r = staticTypeOf(host, e.right);
      const pointerTo = (t: CType): CType | undefined =>
        t.kind === "pointer" ? t : t.kind === "array" ? { kind: "pointer", to: t.of } : undefined;
      if (pointerTo(l) && pointerTo(r)) return T.int;
      return pointerTo(l) ?? pointerTo(r) ?? usualArithmetic(l, r);
    }
    case "assign":
      return staticTypeOf(host, e.target);
    case "ternary": {
      const t = staticTypeOf(host, e.then);
      const o = staticTypeOf(host, e.otherwise);
      return isArithmetic(t) && isArithmetic(o) ? usualArithmetic(t, o) : t;
    }
    case "call": {
      if (e.callee === "constrain" && !host.program.functions.has("constrain")) {
        const [x, lo, hi] = e.args.map((a) => staticTypeOf(host, a));
        return usualArithmetic(usualArithmetic(x ?? T.long, lo ?? T.long), hi ?? T.long);
      }
      const fnType = calleeTypeOf(host, e);
      if (fnType) return fnType.ret;
      const [objName = "", method = ""] = e.callee.split(".");
      const objSlot = host.findVar(objName);
      if (objSlot?.type.kind === "object") return NET_OBJECT_METHODS[objSlot.type.name]?.[method] ?? T.int;
      if (objSlot?.type.kind === "string" && host.profile === "arduino-esp32") return STRING_METHODS[method] ?? T.int;
      return (
        host.program.functions.get(e.callee)?.returnType ??
        BUILTINS[host.profile][e.callee] ??
        (host.program.lcds.has(objName) ? LCD_METHODS[method] : undefined) ??
        T.int
      );
    }
  }
}

function calleeTypeOf(host: OpsHost, e: Extract<Expr, { kind: "call" }>): FunctionType | undefined {
  const viaVariable = !e.target && host.findVar(e.callee);
  const viaExpression = e.target && (e.callee === "" || host.findVar(e.callee.split(".")[0] ?? ""));
  if (!viaVariable && !viaExpression) return undefined;
  let t = staticTypeOf(host, e.target ?? { kind: "ident", name: e.callee, line: e.line, col: e.col });
  if (t.kind === "pointer") t = t.to;
  return t.kind === "fn" ? t : undefined;
}
