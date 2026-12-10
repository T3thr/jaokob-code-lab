import type { ExecutionProfile } from "@cp/curriculum-schema";
import type {
  ArduinoPinMode,
  DiagnosticItem,
  FrameSnapshot,
  HardwareInputs,
  LogicLevel,
  RunGuard,
  RunResult,
} from "../core/port.ts";
import type { Expr, FunctionDef, Initializer, Program, Stmt, VarDecl } from "./ast.ts";
import {
  copyInto,
  decodeBytes,
  makeSlot,
  pointee,
  readCString,
  type Slot,
  snapshotSlot,
  type Value,
  VOID,
} from "./memory.ts";
import {
  arduinoPrint,
  formatPrintf,
  type StdinQueue,
  scanFloat,
  scanInteger,
  scanTargetType,
  skipSpace,
} from "./stdio.ts";
import {
  type CType,
  convert,
  decode,
  encode,
  isArithmetic,
  isCharType,
  promote,
  sizeOf,
  T,
  typeName,
  usualArithmetic,
} from "./types.ts";

type Flow = undefined | "break" | "continue" | { ret: Value };
type At = { line: number; col: number };
type Ptr = Extract<Value, { k: "ptr" }>;
interface Frame {
  fn: string;
  line: number;
  scopes: Map<string, Slot>[];
}

/** Calls nested deeper than this abort as a stack overflow (ESP32's loop task has an 8 KB stack). */
const MAX_CALL_DEPTH = 256;
/** stdout and Serial output stop growing here (with one warning) so a print loop cannot exhaust memory. */
export const MAX_STDOUT_BYTES = 1 << 20;
const PIN_MODES: Record<number, ArduinoPinMode> = { 1: "INPUT", 3: "OUTPUT", 5: "INPUT_PULLUP" };
// Same restrictions as @cp/circuit-sim safety-guards.ts, which this package must not import.
const SPI_FLASH_PINS: readonly number[] = [6, 7, 8, 9, 10, 11];
const INPUT_ONLY_PINS: readonly number[] = [34, 35, 36, 37, 38, 39];

/** Return types of the library functions each profile provides. */
export const BUILTINS: Record<ExecutionProfile, Record<string, CType>> = {
  "standard-c": { printf: T.int, scanf: T.int, getchar: T.int },
  "arduino-esp32": {
    pinMode: T.void,
    digitalWrite: T.void,
    digitalRead: T.int,
    delay: T.void,
    millis: T.ulong,
    "Serial.begin": T.void,
    "Serial.print": T.uint,
    "Serial.println": T.uint,
    "Serial.printf": T.uint,
  },
};

class RunAbort extends Error {
  readonly diagnostic: DiagnosticItem;
  readonly guard: RunGuard | null;
  constructor(diagnostic: DiagnosticItem, guard: RunGuard | null = null) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
    this.guard = guard;
  }
}

const toBytes = (text: string): string => String.fromCharCode(...new TextEncoder().encode(text));

export interface MachineOptions {
  profile: ExecutionProfile;
  stdin: string;
  hardware: HardwareInputs;
  maxSteps: number;
  maxLoopIterations: number;
  loopTickMs: number;
}

/** Deterministic tree-walking interpreter: one step + memory snapshot per executed statement. */
export class Machine {
  readonly result: RunResult;
  private readonly program: Program;
  private readonly options: MachineOptions;
  private readonly globals = new Map<string, Slot>();
  private readonly frames: Frame[] = [];
  private readonly stdin: StdinQueue;
  private readonly strings = new Map<Expr, Slot>();
  private readonly warned = new Set<string>();
  private readonly pins = new Map<number, { mode: ArduinoPinMode; level: LogicLevel }>();
  private stdout = "";
  private clockMs = 0;
  private serialBegun = false;

  constructor(program: Program, options: MachineOptions, result: RunResult) {
    this.program = program;
    this.options = options;
    this.result = result;
    this.stdin = { text: toBytes(options.stdin), pos: 0 };
  }

  run(): RunResult {
    try {
      for (const decl of this.program.globals) this.declareVar(decl, this.globals, true);
      let endLine: number;
      if (this.options.profile === "standard-c") {
        const main = this.program.functions.get("main") as FunctionDef;
        this.callUser(main, [], main);
        endLine = main.endLine;
      } else {
        const setup = this.program.functions.get("setup") as FunctionDef;
        const loop = this.program.functions.get("loop") as FunctionDef;
        this.callUser(setup, [], setup);
        for (let i = 0; i < this.options.maxLoopIterations; i++) {
          this.callUser(loop, [], loop);
          this.clockMs += this.options.loopTickMs;
        }
        endLine = loop.endLine;
      }
      this.step(endLine, "end");
    } catch (error) {
      if (error instanceof RangeError && error.message.includes("call stack")) {
        // Last resort behind the parser's nesting limit: report at the last traced line instead of crashing.
        const line = this.result.steps.at(-1)?.line ?? 0;
        this.result.diagnostics.push({
          severity: "error",
          code: "stack-overflow",
          message:
            "the program nests calls and expressions too deeply for the tracer (stack overflow)",
          line,
          column: 1,
        });
      } else if (error instanceof RunAbort) {
        this.result.diagnostics.push(error.diagnostic);
        this.result.terminatedByGuard = error.guard;
      } else throw error;
    }
    this.result.stdout = decodeBytes(this.stdout);
    this.result.stdinRemaining = decodeBytes(this.stdin.text.slice(this.stdin.pos));
    this.result.pinTelemetry = [...this.pins]
      .sort(([a], [b]) => a - b)
      .map(([pin, { mode, level }]) => {
        const read = mode === "OUTPUT" ? level : this.inputLevel(pin, mode);
        return { pin, mode, level: read, state: mode === "INPUT_PULLUP" ? "INPUT_PULLUP" : read };
      });
    return this.result;
  }

  // ── diagnostics ────────────────────────────────────────────────────────────

  private fail(code: string, message: string, at: At, guard: RunGuard | null = null): never {
    throw new RunAbort({ severity: "error", code, message, line: at.line, column: at.col }, guard);
  }

  /** Each warning is reported once per line, so a loop does not flood the console. */
  private warn(code: string, message: string, at: At): void {
    const key = `${code}:${at.line}`;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    this.result.diagnostics.push({
      severity: "warning",
      code,
      message,
      line: at.line,
      column: at.col,
    });
  }

  /** Appends program output up to MAX_STDOUT_BYTES, then drops the rest with one warning. */
  private emit(bytes: string, at: At): void {
    const room = MAX_STDOUT_BYTES - this.stdout.length;
    if (bytes.length > room) {
      this.warn(
        "stdout-truncated",
        `output passed ${MAX_STDOUT_BYTES} bytes; the rest is not shown`,
        at,
      );
    }
    this.stdout += bytes.slice(0, Math.max(room, 0));
  }

  // ── trace ──────────────────────────────────────────────────────────────────

  private step(line: number, event: "statement" | "end" = "statement"): void {
    const { steps } = this.result;
    if (steps.length >= this.options.maxSteps) {
      this.fail(
        "max-steps",
        `execution stopped after ${this.options.maxSteps} steps: possible infinite loop (raise maxSteps if the program is simply long)`,
        { line, col: 1 },
        "maxSteps",
      );
    }
    const frame = this.frames.at(-1);
    if (frame) frame.line = line;
    steps.push({
      index: steps.length,
      line,
      event,
      function: frame?.fn ?? "",
      depth: this.frames.length,
      clockMs: this.clockMs,
    });
    const callStack: FrameSnapshot[] = this.frames.map((f) => ({
      function: f.fn,
      line: f.line,
      locals: f.scopes.flatMap((scope) =>
        [...scope].map(([name, slot]) => snapshotSlot(name, slot)),
      ),
    }));
    this.result.memorySnapshots.push({
      step: steps.length - 1,
      callStack,
      globals: [...this.globals].map(([name, slot]) => snapshotSlot(name, slot)),
    });
  }

  // ── declarations ───────────────────────────────────────────────────────────

  private declareVar(decl: VarDecl, scope: Map<string, Slot>, zeroed: boolean): void {
    if (scope.has(decl.name)) this.fail("redefinition", `redefinition of '${decl.name}'`, decl);
    let type = decl.type;
    if (type.kind === "array" && type.length < 0) {
      let length = -1;
      if (decl.lengthExpr) {
        length = this.integer(this.eval(decl.lengthExpr), decl.lengthExpr);
        if (length <= 0)
          this.fail(
            "array-size",
            `size of array '${decl.name}' must be greater than zero (got ${length})`,
            decl,
          );
      } else if (decl.init?.kind === "initList") length = decl.init.items.length;
      else if (decl.init?.kind === "str") length = decl.init.value.length + 1;
      if (length < 0) this.fail("array-size", `array size missing in '${decl.name}'`, decl);
      type = { ...type, length };
    }
    const slot = makeSlot(type, decl.name, zeroed, decl.isConst);
    if (decl.init) this.initialize(slot, decl.init);
    scope.set(decl.name, slot);
  }

  private zero(slot: Slot): void {
    slot.n = 0;
    slot.init = true;
    for (const item of slot.items ?? []) this.zero(item);
    for (const field of slot.fields?.values() ?? []) this.zero(field);
  }

  private initialize(slot: Slot, init: Initializer): void {
    const { type } = slot;
    if (init.kind === "str" && type.kind === "array" && isCharType(type.of)) {
      const items = slot.items ?? [];
      if (init.value.length > items.length) {
        this.warn(
          "string-too-long",
          `initializer-string for array of '${typeName(type.of)}' is too long (${init.value.length + 1} bytes into ${items.length})`,
          init,
        );
      }
      items.forEach((item, i) => {
        item.n = convert(init.value.charCodeAt(i) || 0, type.of);
        item.init = true;
      });
      return;
    }
    if (init.kind === "initList") {
      const children =
        type.kind === "array"
          ? (slot.items ?? [])
          : type.kind === "struct"
            ? type.fields.map((f) => slot.fields?.get(f.name) as Slot)
            : [slot];
      if (init.items.length > children.length) {
        this.warn(
          "excess-initializer",
          `excess elements in ${type.kind === "struct" ? "struct" : "array"} initializer`,
          init,
        );
      }
      children.forEach((child, i) => {
        const item = init.items[i];
        if (item) this.initialize(child, item);
        else this.zero(child);
      });
      return;
    }
    this.store(slot, this.eval(init), init, true);
  }

  // ── statements ─────────────────────────────────────────────────────────────

  private scope(): Map<string, Slot> {
    const frame = this.frames.at(-1);
    return frame?.scopes.at(-1) ?? this.globals;
  }

  private withScope<R>(body: () => R): R {
    const frame = this.frames.at(-1) as Frame;
    frame.scopes.push(new Map());
    try {
      return body();
    } finally {
      frame.scopes.pop();
    }
  }

  private execBlock(stmts: Stmt[]): Flow {
    return this.withScope(() => {
      for (const s of stmts) {
        const flow = this.exec(s);
        if (flow) return flow;
      }
      return undefined;
    });
  }

  private exec(s: Stmt): Flow {
    switch (s.kind) {
      case "block":
        return this.execBlock(s.body);
      case "empty":
      case "case":
      case "default":
        return undefined;
      case "decl":
        this.step(s.line);
        for (const d of s.decls) this.declareVar(d, this.scope(), false);
        return undefined;
      case "expr":
        this.step(s.line);
        this.eval(s.expr);
        return undefined;
      case "if":
        this.step(s.line);
        if (this.truthy(this.eval(s.cond))) return this.exec(s.then);
        return s.otherwise ? this.exec(s.otherwise) : undefined;
      case "while":
        for (;;) {
          this.step(s.line);
          if (!this.truthy(this.eval(s.cond))) return undefined;
          const flow = this.exec(s.body);
          if (flow === "break") return undefined;
          if (flow && flow !== "continue") return flow;
        }
      case "doWhile":
        for (;;) {
          const flow = this.exec(s.body);
          if (flow === "break") return undefined;
          if (flow && flow !== "continue") return flow;
          this.step(s.condLine);
          if (!this.truthy(this.eval(s.cond))) return undefined;
        }
      case "for":
        return this.withScope(() => {
          if (s.init?.kind === "decl")
            for (const d of s.init.decls) this.declareVar(d, this.scope(), false);
          else if (s.init?.kind === "expr") this.eval(s.init.expr);
          for (;;) {
            this.step(s.line);
            if (s.cond && !this.truthy(this.eval(s.cond))) return undefined;
            const flow = this.exec(s.body);
            if (flow === "break") return undefined;
            if (flow && flow !== "continue") return flow;
            if (s.update) this.eval(s.update);
          }
        });
      case "switch": {
        this.step(s.line);
        const value = this.integer(this.eval(s.expr), s.expr);
        let start = s.body.findIndex(
          (c) => c.kind === "case" && this.integer(this.eval(c.value), c.value) === value,
        );
        if (start < 0) start = s.body.findIndex((c) => c.kind === "default");
        if (start < 0) return undefined;
        // Execution falls through every later case label until a break, as in C.
        return this.withScope(() => {
          for (const c of s.body.slice(start)) {
            const flow = this.exec(c);
            if (flow === "break") return undefined;
            if (flow) return flow;
          }
          return undefined;
        });
      }
      case "break":
      case "continue":
        this.step(s.line);
        return s.kind;
      case "return":
        this.step(s.line);
        return { ret: s.value ? this.eval(s.value) : VOID };
    }
  }

  // ── expressions ────────────────────────────────────────────────────────────

  private lookup(name: string, at: At): Slot {
    const frame = this.frames.at(-1);
    for (const scope of [...(frame?.scopes ?? [])].reverse()) {
      const slot = scope.get(name);
      if (slot) return slot;
    }
    const global = this.globals.get(name);
    if (global) return global;
    return this.fail("undeclared", `'${name}' undeclared (first use in this function)`, at);
  }

  private rvalue(slot: Slot, at: At): Value {
    const { type } = slot;
    if (type.kind === "array" || type.kind === "struct") return { k: "agg", type, slot };
    if (type.kind === "pointer") {
      const ref =
        slot.ref ?? this.fail("uninitialized", `pointer '${slot.label}' is used uninitialized`, at);
      return { k: "ptr", type, base: ref.base, index: ref.index };
    }
    if (!slot.init) {
      this.warn(
        "uninitialized",
        `'${slot.label}' is used uninitialized (its value is indeterminate; 0 shown here)`,
        at,
      );
    }
    return { k: "num", type, n: slot.n };
  }

  private truthy(v: Value): boolean {
    return v.k === "num" ? v.n !== 0 : v.k !== "void";
  }

  private integer(v: Value, at: At): number {
    if (v.k !== "num" || v.type.kind === "float")
      this.fail("not-integer", "expected an integer value", at);
    return v.n;
  }

  private num(v: Value, at: At, op: string): Extract<Value, { k: "num" }> {
    if (v.k === "num") return v;
    return this.fail(
      "invalid-operands",
      v.k === "void"
        ? `void value not ignored as it ought to be (operator '${op}')`
        : `invalid operands to '${op}': arrays and pointers arrive with Stage 4`,
      at,
    );
  }

  /** Array element or struct field the expression names, as a pointer-like reference. */
  private reference(e: Expr): { base: Slot; index: number | null } {
    if (e.kind === "ident") return { base: this.lookup(e.name, e), index: null };
    if (e.kind === "member") {
      const owner = this.location(e.target);
      const field = owner.fields?.get(e.field);
      if (!field) {
        return this.fail(
          "no-member",
          owner.type.kind === "struct"
            ? `'${typeName(owner.type)}' has no member named '${e.field}'`
            : `request for member '${e.field}' in something not a struct`,
          e,
        );
      }
      return { base: field, index: null };
    }
    if (e.kind === "index") {
      const target = e.target.kind === "str" ? this.stringSlot(e.target) : this.location(e.target);
      let base = target;
      let offset = 0;
      if (target.type.kind === "pointer" && target.ref) {
        base = target.ref.base;
        offset = target.ref.index ?? 0;
      } else if (target.type.kind !== "array") {
        this.fail("not-array", "subscripted value is neither array nor pointer", e);
      }
      const index = this.integer(this.eval(e.index), e.index);
      const length = base.items?.length ?? 0;
      const at = offset + index;
      if (at < 0 || at >= length) {
        this.fail(
          "array-bounds",
          `index ${index} is out of bounds for '${base.label}' (valid indexes 0 to ${length - 1}; undefined behavior)`,
          e,
        );
      }
      return { base, index: at };
    }
    return this.fail(
      "not-lvalue",
      "lvalue required (expected a variable, array element or struct member)",
      e,
    );
  }

  private location(e: Expr): Slot {
    const ref = this.reference(e);
    return (ref.index === null ? ref.base : ref.base.items?.[ref.index]) as Slot;
  }

  private stringSlot(e: Extract<Expr, { kind: "str" }>): Slot {
    let slot = this.strings.get(e);
    if (!slot) {
      slot = makeSlot(
        { kind: "array", of: T.char, length: e.value.length + 1 },
        JSON.stringify(decodeBytes(e.value)),
        true,
        true,
      );
      this.initialize(slot, e);
      this.strings.set(e, slot);
    }
    return slot;
  }

  /** Writes a value into an object; `initializing` lets a const object receive its initializer. */
  private store(slot: Slot, v: Value, at: At, initializing = false): void {
    if (slot.isConst && !initializing)
      this.fail("read-only", `assignment of read-only variable '${slot.label}'`, at);
    const { type } = slot;
    if (type.kind === "array")
      this.fail("assign-array", `assignment to expression with array type '${typeName(type)}'`, at);
    if (type.kind === "struct") {
      if (v.k !== "agg" || v.type !== type)
        this.fail(
          "incompatible",
          `incompatible types when assigning to type '${typeName(type)}'`,
          at,
        );
      copyInto(slot, v.slot);
      return;
    }
    if (type.kind === "pointer") {
      if (v.k === "agg" && v.type.kind === "array") slot.ref = { base: v.slot, index: 0 };
      else if (v.k === "ptr") slot.ref = { base: v.base, index: v.index };
      else
        this.fail("incompatible", `incompatible types when assigning to '${typeName(type)}'`, at);
      slot.init = true;
      return;
    }
    if (v.k !== "num") {
      this.fail(
        "incompatible",
        `incompatible types when assigning to type '${typeName(type)}' from type '${v.k === "void" ? "void" : typeName(v.type)}'`,
        at,
      );
    }
    slot.n = convert(v.n, type);
    slot.init = true;
  }

  private eval(e: Expr): Value {
    switch (e.kind) {
      case "num":
        return { k: "num", type: e.type, n: e.value };
      case "str": {
        const slot = this.stringSlot(e);
        return { k: "agg", type: slot.type, slot };
      }
      case "ident":
        return this.rvalue(this.lookup(e.name, e), e);
      case "index":
      case "member":
        return this.rvalue(this.location(e), e);
      case "unary":
        return this.unary(e);
      case "update": {
        const slot = this.location(e.operand);
        const old = this.num(this.rvalue(slot, e), e, e.op);
        if (!isArithmetic(old.type))
          this.fail("invalid-operands", `invalid operand to '${e.op}'`, e);
        const next = this.arithmetic(
          e.op === "++" ? "+" : "-",
          old,
          { k: "num", type: T.int, n: 1 },
          e,
        );
        this.store(slot, next, e);
        return e.prefix ? this.rvalue(slot, e) : old;
      }
      case "binary": {
        if (e.op === "&&" || e.op === "||") {
          const left = this.truthy(this.eval(e.left));
          const value =
            e.op === "&&"
              ? left && this.truthy(this.eval(e.right))
              : left || this.truthy(this.eval(e.right));
          return { k: "num", type: T.int, n: Number(value) };
        }
        return this.binary(e.op, this.eval(e.left), this.eval(e.right), e);
      }
      case "assign": {
        const slot = this.location(e.target);
        if (slot.isConst)
          this.fail("read-only", `assignment of read-only variable '${slot.label}'`, e);
        const value =
          e.op === "="
            ? this.eval(e.value)
            : this.binary(e.op.slice(0, -1), this.rvalue(slot, e), this.eval(e.value), e);
        this.store(slot, value, e);
        return this.rvalue(slot, e);
      }
      case "ternary": {
        const v = this.eval(this.truthy(this.eval(e.cond)) ? e.then : e.otherwise);
        // C11 6.5.15p5: the result has the common type of both arms, so 1 ? 1 : 2.0 is double 1.0.
        const common = this.staticType(e);
        return v.k === "num" && isArithmetic(common)
          ? { k: "num", type: common, n: convert(v.n, common) }
          : v;
      }
      case "call":
        return this.call(e);
      case "cast": {
        const v = this.eval(e.operand);
        if (e.type.kind === "void") return VOID;
        if (v.k !== "num" || !isArithmetic(e.type)) {
          return this.fail("invalid-cast", `cannot convert to type '${typeName(e.type)}' here`, e);
        }
        return { k: "num", type: e.type, n: convert(v.n, e.type) };
      }
      case "sizeofType":
        return { k: "num", type: T.sizeT, n: sizeOf(e.type) };
      case "sizeofExpr":
        return { k: "num", type: T.sizeT, n: sizeOf(this.staticType(e.operand)) };
    }
  }

  private unary(e: Extract<Expr, { kind: "unary" }>): Value {
    if (e.op === "&") {
      const ref = this.reference(e.operand);
      const target = (ref.index === null ? ref.base : ref.base.items?.[ref.index]) as Slot;
      return {
        k: "ptr",
        type: { kind: "pointer", to: target.type },
        base: ref.base,
        index: ref.index,
      };
    }
    const v = this.num(this.eval(e.operand), e, e.op);
    if (e.op === "!") return { k: "num", type: T.int, n: Number(v.n === 0) };
    const type = promote(v.type);
    if (e.op === "+") return { k: "num", type, n: convert(v.n, type) };
    if (e.op === "-") return this.arithmetic("-", { k: "num", type, n: 0 }, v, e);
    if (type.kind !== "int")
      this.fail("invalid-operands", "wrong type argument to bit-complement", e);
    return { k: "num", type, n: convert(~v.n, type) };
  }

  private binary(op: string, a: Value, b: Value, at: At): Value {
    const x = this.num(a, at, op);
    const y = this.num(b, at, op);
    if (op === "<<" || op === ">>") return this.shift(op, x, y, at);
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
        this.fail(
          "invalid-operands",
          `invalid operands to binary '${op}' (have '${typeName(x.type)}' and '${typeName(y.type)}')`,
          at,
        );
      const bits = op === "&" ? l & r : op === "|" ? l | r : l ^ r;
      return { k: "num", type, n: convert(bits, type) };
    }
    return this.arithmetic(op, x, y, at);
  }

  /** + - * / % with C semantics: unsigned wraps modulo 2ⁿ, signed overflow is reported as UB. */
  private arithmetic(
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
        this.fail(
          "invalid-operands",
          `invalid operands to binary '%' (have '${typeName(a.type)}' and '${typeName(b.type)}')`,
          at,
        );
      const r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : x / y;
      return { k: "num", type, n: convert(r, type) };
    }
    if ((op === "/" || op === "%") && y === 0)
      this.fail("division-by-zero", "division by zero (undefined behavior)", at);
    if (
      op === "%" &&
      type.kind === "int" &&
      type.signed &&
      y === -1 &&
      x === -(2 ** (type.size * 8 - 1))
    ) {
      // The quotient INT_MIN / -1 overflows, so C11 6.5.5p6 makes the remainder undefined too.
      this.warn(
        "signed-overflow",
        `signed integer overflow: ${x} % -1 is undefined behavior because ${x} / -1 overflows '${typeName(type)}'`,
        at,
      );
    }
    const exact =
      op === "+"
        ? x + y
        : op === "-"
          ? x - y
          : op === "*"
            ? x * y
            : op === "/"
              ? Math.trunc(x / y)
              : x % y;
    const n = op === "*" ? convert(Math.imul(x, y), type) : convert(exact, type);
    if (type.kind === "int" && type.signed && n !== exact) {
      this.warn(
        "signed-overflow",
        `signed integer overflow: ${x} ${op} ${y} does not fit in '${typeName(type)}' (undefined behavior; shown wrapped to ${n}, use an unsigned type for defined wrap-around)`,
        at,
      );
    }
    return { k: "num", type, n };
  }

  private shift(
    op: string,
    a: Extract<Value, { k: "num" }>,
    b: Extract<Value, { k: "num" }>,
    at: At,
  ): Value {
    const type = promote(a.type);
    if (type.kind !== "int" || promote(b.type).kind !== "int") {
      this.fail("invalid-operands", `invalid operands to binary '${op}'`, at);
    }
    const x = convert(a.n, type);
    let count = convert(b.n, promote(b.type));
    if (count < 0 || count >= 32) {
      this.warn(
        "shift-count",
        `shift count ${count} is negative or >= the width of '${typeName(type)}' (undefined behavior)`,
        at,
      );
      count &= 31;
    }
    if (op === ">>") return { k: "num", type, n: Math.floor(x / 2 ** count) };
    const exact = x * 2 ** count;
    const n = convert(exact, type);
    if (type.kind === "int" && type.signed && n !== exact) {
      this.warn(
        "shift-overflow",
        `left shift of ${x} by ${count} overflows '${typeName(type)}' (undefined behavior)`,
        at,
      );
    }
    return { k: "num", type, n };
  }

  /** Type of an expression without evaluating it, as sizeof requires (C11 6.5.3.4). */
  private staticType(e: Expr): CType {
    switch (e.kind) {
      case "num":
        return e.type;
      case "str":
        return { kind: "array", of: T.char, length: e.value.length + 1 };
      case "ident":
        return this.lookup(e.name, e).type;
      case "index": {
        const t = this.staticType(e.target);
        return t.kind === "array"
          ? t.of
          : t.kind === "pointer"
            ? t.to
            : this.fail("not-array", "subscripted value is neither array nor pointer", e);
      }
      case "member": {
        const t = this.staticType(e.target);
        const field = t.kind === "struct" ? t.fields.find((f) => f.name === e.field) : undefined;
        return field?.type ?? this.fail("no-member", `no member named '${e.field}'`, e);
      }
      case "cast":
        return e.type;
      case "sizeofType":
      case "sizeofExpr":
        return T.sizeT;
      case "unary":
        if (e.op === "&") return { kind: "pointer", to: this.staticType(e.operand) };
        return e.op === "!" ? T.int : promote(this.staticType(e.operand));
      case "update":
        return this.staticType(e.operand);
      case "binary": {
        if (["==", "!=", "<", "<=", ">", ">=", "&&", "||"].includes(e.op)) return T.int;
        const l = this.staticType(e.left);
        if (e.op === "<<" || e.op === ">>") return promote(l);
        return usualArithmetic(l, this.staticType(e.right));
      }
      case "assign":
        return this.staticType(e.target);
      case "ternary": {
        const t = this.staticType(e.then);
        const o = this.staticType(e.otherwise);
        return isArithmetic(t) && isArithmetic(o) ? usualArithmetic(t, o) : t;
      }
      case "call":
        return (
          this.program.functions.get(e.callee)?.returnType ??
          BUILTINS[this.options.profile][e.callee] ??
          T.int
        );
    }
  }

  // ── calls ──────────────────────────────────────────────────────────────────

  private call(e: Extract<Expr, { kind: "call" }>): Value {
    const fn = this.program.functions.get(e.callee);
    if (fn)
      return this.callUser(
        fn,
        e.args.map((a) => this.eval(a)),
        e,
      );
    return this.builtin(e);
  }

  private callUser(fn: FunctionDef, args: Value[], at: At): Value {
    if (!fn.body)
      return this.fail("undefined-reference", `undefined reference to '${fn.name}'`, at);
    if (this.frames.length >= MAX_CALL_DEPTH) {
      this.fail(
        "stack-overflow",
        `stack overflow: more than ${MAX_CALL_DEPTH} nested calls (missing base case?)`,
        at,
      );
    }
    const params = new Map<string, Slot>();
    fn.params.forEach((param, i) => {
      const slot = makeSlot(param.type, param.name, false);
      this.store(slot, args[i] ?? VOID, at, true);
      params.set(param.name, slot);
    });
    this.frames.push({ fn: fn.name, line: fn.line, scopes: [params] });
    let flow: Flow;
    try {
      flow = this.execBlock(fn.body);
    } finally {
      this.frames.pop();
    }
    const value = flow && typeof flow === "object" ? flow.ret : VOID;
    const { returnType } = fn;
    if (returnType.kind === "void") return VOID;
    if (value.k === "void") {
      if (fn.name !== "main") {
        this.warn(
          "missing-return",
          `control reaches end of non-void function '${fn.name}' (undefined behavior)`,
          { line: fn.endLine, col: 1 },
        );
      }
      return { k: "num", type: returnType, n: 0 };
    }
    // Returning copies the value into the function's return type, like initializing a new object.
    const result = makeSlot(returnType, `${fn.name}()`, false);
    this.store(result, value, at, true);
    return this.rvalue(result, at);
  }

  private builtin(e: Extract<Expr, { kind: "call" }>): Value {
    const args = () => e.args.map((a) => this.eval(a));
    const int = (n: number): Value => ({ k: "num", type: T.int, n });
    switch (e.callee) {
      case "printf": {
        const [fmt, ...rest] = args();
        const bytes = formatPrintf(this.formatString(fmt, e), rest, (code, message) =>
          this.warn(code, message, e),
        );
        this.emit(bytes, e);
        // printf returns the bytes written; the output is a byte string, so Thai text counts 3 per letter.
        return int(bytes.length);
      }
      case "scanf":
        return int(this.scanf(e));
      case "getchar": {
        const before = this.stdin.pos;
        const c =
          this.stdin.pos < this.stdin.text.length
            ? this.stdin.text.charCodeAt(this.stdin.pos++)
            : -1;
        this.recordStdin("getchar", before, e);
        return int(c);
      }
      case "pinMode": {
        const [pinValue, modeValue] = args();
        const pin = this.pin(pinValue, e);
        const mode =
          PIN_MODES[this.integer(modeValue ?? VOID, e)] ??
          this.fail("pin-mode", "unsupported pin mode (use INPUT, OUTPUT or INPUT_PULLUP)", e);
        const latched = this.siliconMode(pin, mode, e);
        if (latched) this.pins.set(pin, { mode: latched, level: "LOW" });
        this.result.pinCommands.push({
          op: "pinMode",
          pin,
          mode,
          atMs: this.clockMs,
          step: this.result.steps.length - 1,
        });
        return VOID;
      }
      case "digitalWrite": {
        const [pinValue, levelValue] = args();
        const pin = this.pin(pinValue, e);
        const level: LogicLevel = this.integer(levelValue ?? VOID, e) ? "HIGH" : "LOW";
        const state = this.pins.get(pin);
        if (state?.mode !== "OUTPUT" && this.siliconMode(pin, "OUTPUT", e) === "OUTPUT") {
          this.warn(
            "pin-not-output",
            `digitalWrite(${pin}, ...) before pinMode(${pin}, OUTPUT): the pin does not drive a load on the real board`,
            e,
          );
        }
        if (!SPI_FLASH_PINS.includes(pin))
          this.pins.set(pin, { mode: state?.mode ?? "INPUT", level });
        this.result.pinCommands.push({
          op: "digitalWrite",
          pin,
          level,
          atMs: this.clockMs,
          step: this.result.steps.length - 1,
        });
        return VOID;
      }
      case "digitalRead": {
        const pin = this.pin(args()[0], e);
        if (!this.siliconMode(pin, "INPUT", e)) return int(0);
        const state = this.pins.get(pin);
        if (!state)
          this.warn("pin-mode-missing", `digitalRead(${pin}) before pinMode(${pin}, ...)`, e);
        const mode = state?.mode ?? "INPUT";
        if (!state) this.pins.set(pin, { mode, level: "LOW" });
        if (mode === "INPUT" && this.externalLevel(pin) === undefined) {
          this.warn(
            "floating-input",
            `GPIO ${pin} is a floating INPUT: nothing drives it, so real reads are random (use INPUT_PULLUP or an external resistor)`,
            e,
          );
        }
        return int(
          mode === "OUTPUT"
            ? Number(state?.level === "HIGH")
            : Number(this.inputLevel(pin, mode) === "HIGH"),
        );
      }
      case "delay": {
        const ms = this.integer(args()[0] ?? VOID, e);
        this.clockMs += convert(ms, T.ulong);
        return VOID;
      }
      case "millis":
        return {
          k: "num",
          type: T.ulong,
          n: convert((this.options.hardware.startMillis ?? 0) + this.clockMs, T.ulong),
        };
      case "Serial.begin":
        args();
        this.serialBegun = true;
        return VOID;
      case "Serial.print":
      case "Serial.println":
      case "Serial.printf": {
        const values = args();
        let text: string;
        if (e.callee === "Serial.printf") {
          const [fmt, ...rest] = values;
          text = formatPrintf(this.formatString(fmt, e), rest, (code, message) =>
            this.warn(code, message, e),
          );
        } else {
          const option = values[1]?.k === "num" ? values[1].n : undefined;
          text = values[0]
            ? arduinoPrint(values[0], option, (code, message) => this.warn(code, message, e))
            : "";
          if (e.callee === "Serial.println") text += "\r\n";
        }
        if (!this.serialBegun) {
          this.warn(
            "serial-not-begun",
            "Serial used before Serial.begin(): the real board drops this output",
            e,
          );
          return { k: "num", type: T.uint, n: 0 };
        }
        this.emit(text, e);
        return { k: "num", type: T.uint, n: text.length };
      }
    }
    return this.fail("implicit-declaration", `implicit declaration of function '${e.callee}'`, e);
  }

  /**
   * The mode the silicon actually takes, checked before any pin state changes: flash pins never
   * latch (null) and input-only pins 34–39 stay a plain INPUT with no output driver or pull-up.
   */
  private siliconMode(pin: number, mode: ArduinoPinMode, at: At): ArduinoPinMode | null {
    if (SPI_FLASH_PINS.includes(pin)) {
      this.warn(
        "spi-flash-pin",
        `GPIO ${pin} is wired to the internal SPI flash: never use it (the real board hangs or resets); the tracer ignores this call`,
        at,
      );
      return null;
    }
    if (INPUT_ONLY_PINS.includes(pin) && mode !== "INPUT") {
      this.warn(
        "input-only-pin",
        `GPIO ${pin} is input-only with no output driver or pull-up: ${mode} has no effect, it stays a plain INPUT`,
        at,
      );
      return "INPUT";
    }
    return mode;
  }

  private formatString(v: Value | undefined, at: At): string {
    if (v?.k === "agg" && v.type.kind === "array")
      return readCString({ k: "ptr", type: v.type, base: v.slot, index: 0 });
    if (v?.k === "ptr") return readCString(v);
    return this.fail("format-not-string", "format argument is not a string literal", at);
  }

  private pin(v: Value | undefined, at: At): number {
    const pin = this.integer(v ?? VOID, at);
    if (pin < 0 || pin > 39)
      this.fail("pin-range", `GPIO ${pin} does not exist on the ESP32 (valid 0 to 39)`, at);
    return pin;
  }

  /** Level an outside circuit drives onto the pin right now, from pinLevels then timed pinEvents. */
  private externalLevel(pin: number): LogicLevel | undefined {
    let level = this.options.hardware.pinLevels?.[pin];
    for (const event of this.options.hardware.pinEvents ?? []) {
      if (event.pin === pin && event.atMs <= this.clockMs) level = event.level;
    }
    return level;
  }

  /** INPUT_PULLUP idles HIGH (3.3 V) and reads LOW only while a button shorts it to GND. */
  private inputLevel(pin: number, mode: ArduinoPinMode): LogicLevel {
    return this.externalLevel(pin) ?? (mode === "INPUT_PULLUP" ? "HIGH" : "LOW");
  }

  // ── scanf ──────────────────────────────────────────────────────────────────

  private recordStdin(call: "scanf" | "getchar", before: number, at: At): void {
    this.result.stdinBufferSnapshots.push({
      step: this.result.steps.length - 1,
      line: at.line,
      call,
      before: decodeBytes(this.stdin.text.slice(before)),
      after: decodeBytes(this.stdin.text.slice(this.stdin.pos)),
    });
  }

  /** ISO C scanf over the stdin queue: %c reads the very next byte, a space in the format skips whitespace. */
  private scanf(e: Extract<Expr, { kind: "call" }>): number {
    const [fmtExpr, ...argExprs] = e.args;
    const fmt = this.formatString(fmtExpr ? this.eval(fmtExpr) : undefined, e);
    const args = argExprs.map((a) => this.eval(a));
    args.forEach((arg, i) => {
      if (arg.k === "num") {
        const expr = argExprs[i] as Expr;
        const name = expr.kind === "ident" ? expr.name : "the variable";
        this.fail(
          "scanf-missing-address",
          `scanf argument ${i + 2} has type '${typeName(arg.type)}', but scanf needs its address: write &${name} (undefined behavior, usually a crash)`,
          expr,
        );
      }
    });
    const q = this.stdin;
    const before = q.pos;
    let assigned = 0;
    let argIndex = 0;
    let eof = false;
    let i = 0;
    const atEnd = () => q.pos >= q.text.length;
    while (i < fmt.length) {
      const c = fmt[i] ?? "";
      if (c === " " || c === "\t" || c === "\n") {
        skipSpace(q);
        i++;
        continue;
      }
      if (c !== "%") {
        if (atEnd()) {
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
        if (q.text[q.pos] !== "%") break;
        q.pos++;
        continue;
      }
      if (!"diuxofeEgGcs".includes(conv) || conv === "") {
        this.warn(
          "scanf-unsupported",
          `conversion '%${length}${conv}' is not supported by the Tier A tracer`,
          e,
        );
        break;
      }
      if (atEnd()) {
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
        this.warn(
          "scanf-missing-argument",
          "scanf format has more conversions than arguments (undefined behavior)",
          e,
        );
        break;
      }
      this.storeScanned(arg, conv, length, value, argExprs[argIndex - 1] ?? e);
      assigned++;
    }
    this.recordStdin("scanf", before, e);
    return eof && assigned === 0 ? -1 : assigned;
  }

  private storeScanned(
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
    if (!ptr) this.fail("scanf-argument", "scanf argument must be the address of a variable", at);
    const target = scanTargetType(conv, length);
    const spec = `%${length}${conv}`;

    if (typeof value === "string") {
      const bytes = conv === "s" ? `${value}\0` : value;
      const base = ptr.index === null ? null : ptr.base;
      const first = ptr.index ?? 0;
      const capacity = base ? (base.items?.length ?? 0) - first : 1;
      const firstSlot = pointee(ptr) as Slot;
      if (firstSlot.isConst) this.readOnlyScan(firstSlot, at);
      if (!isCharType(firstSlot.type)) {
        this.warn(
          "scanf-format-mismatch",
          `format '${spec}' expects argument of type 'char *', but argument has type '${typeName(firstSlot.type)} *'`,
          at,
        );
      }
      if (bytes.length > capacity) {
        this.fail(
          "buffer-overflow",
          `scanf '${spec}' wrote ${bytes.length} bytes into '${firstSlot.label}', which holds ${capacity} (buffer overflow; give %s a width such as %${capacity - 1}s)`,
          at,
        );
      }
      [...bytes].forEach((ch, k) => {
        const slot = (base ? base.items?.[first + k] : firstSlot) as Slot;
        slot.n = convert(ch.charCodeAt(0), slot.type);
        slot.init = true;
      });
      return;
    }

    const slot = pointee(ptr) as Slot;
    if (slot.isConst) this.readOnlyScan(slot, at);
    if (!isArithmetic(slot.type))
      this.fail("scanf-argument", `scanf '${spec}' cannot store into '${typeName(slot.type)}'`, at);
    if (slot.type.kind === target.kind && sizeOf(slot.type) === sizeOf(target)) {
      slot.n = convert(value, slot.type);
      slot.init = true;
      return;
    }
    // Wrong pointee type: scanf still writes sizeof(target) bytes at the address, so reinterpret them.
    this.warn(
      "scanf-format-mismatch",
      `format '${spec}' expects argument of type '${typeName(target)} *', but argument has type '${typeName(slot.type)} *' (undefined behavior)`,
      at,
    );
    const bytes = slot.init
      ? encode(slot.type, slot.n)
      : new Array<number>(sizeOf(slot.type)).fill(0);
    encode(target, convert(value, target)).forEach((byte, k) => {
      if (k < bytes.length) bytes[k] = byte;
    });
    slot.n = decode(slot.type, bytes);
    slot.init = true;
  }

  private readOnlyScan(slot: Slot, at: At): never {
    return this.fail("read-only", `scanf cannot write into read-only object '${slot.label}'`, at);
  }
}
