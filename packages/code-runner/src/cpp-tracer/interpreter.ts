import {
  type ExecutionStep,
  type FrameSnapshot,
  MAX_STDOUT_BYTES,
  type RunGuard,
  type RunResult,
  type StepKind,
  type StepNarration,
} from "../core/port.ts";
import type { Expr, FunctionDef, Initializer, Program, Stmt, VarDecl } from "./ast.ts";
import { VOID_PTR } from "./builtins.ts";
import { HardwareBridge } from "./interpreter-hardware.ts";
import { HeapManager } from "./interpreter-heap.ts";
import {
  type At,
  collectDirectDecls,
  type Flow,
  type Frame,
  hasLabel,
  HEAP_SNAPSHOT_CELLS,
  InputWait,
  type MachineOptions,
  MAX_CALL_DEPTH,
  MAX_HEAP_BYTES,
  narrationForStmt,
  ProgramExit,
  type Ptr,
  RunAbort,
  toBytes,
} from "./interpreter-helpers.ts";
import { evalArithmetic, evalBinary, type OpsHost, ptrAdd, staticTypeOf } from "./interpreter-ops.ts";
import { callStdlibBuiltin } from "./interpreter-stdlib.ts";
import {
  copyInto,
  decodeBytes,
  makeSlot,
  materializeUnion,
  type Slot,
  snapshotSlot,
  syncUnion,
  type Value,
  VOID,
} from "./memory.ts";
import type { StdinQueue } from "./stdio.ts";
import {
  type CType,
  convert,
  type FunctionType,
  isArithmetic,
  isCharType,
  promote,
  sizeOf,
  T,
  typeName,
} from "./types.ts";

export { HEAP_SNAPSHOT_CELLS, MAX_HEAP_BYTES, type MachineOptions };

/** Deterministic tree-walking interpreter: one step + memory snapshot per executed statement. */
export class Machine {
  readonly result: RunResult;
  private readonly program: Program;
  private readonly options: MachineOptions;
  private readonly globals = new Map<string, Slot>();
  private readonly frames: Frame[] = [];
  private readonly stdin: StdinQueue;
  private readonly keys: StdinQueue;
  private readonly strings = new Map<Expr, Slot>();
  private readonly warned = new Set<string>();
  private stdout = "";
  /** Decodes the output as it grows, so a step's length never ends inside a UTF-8 character. */
  private readonly decoder = new TextDecoder();
  private stdoutLength = 0;
  /** Set while a function's first step is still to come. */
  private entering: "call" | "isr" | null = null;
  private readonly statics = new Map<VarDecl, Slot>();
  private readonly functionSlots = new Map<string, Slot>();
  private readonly stdinStreamSlot: Slot;
  private readonly heap: HeapManager;
  private readonly hardware: HardwareBridge;
  private readonly ops: OpsHost;

  constructor(program: Program, options: MachineOptions, result: RunResult) {
    this.program = program;
    this.options = options;
    this.result = result;
    this.stdin = { text: toBytes(options.stdin), pos: 0 };
    this.keys = { text: toBytes(options.live?.keys ?? ""), pos: 0 };
    this.stdinStreamSlot = makeSlot(VOID_PTR, "stdin", true, true);
    this.stdinStreamSlot.ref = { base: this.stdinStreamSlot, index: null };
    this.ops = {
      program,
      profile: options.profile,
      lookup: (name, at) => this.lookup(name, at),
      findVar: (name) => this.findVar(name),
      decay: (v) => this.decay(v),
      integer: (v, at) => this.integer(v, at),
      num: (v, at, op) => this.num(v, at, op),
      cString: (v, at, fn, limit) => this.heap.cString(v, at, fn, limit),
      fail: (code, message, at, guard) => this.fail(code, message, at, guard),
      warn: (code, message, at) => this.warn(code, message, at),
    };
    this.heap = new HeapManager({
      fail: (code, message, at, guard) => this.fail(code, message, at, guard),
      warn: (code, message, at) => this.warn(code, message, at),
      decay: (v) => this.decay(v),
      cells: (p) => this.cells(p),
      narrate: (n) => this.narrate(n),
    });
    this.hardware = new HardwareBridge({
      program,
      options,
      result,
      eval: (e) => this.eval(e),
      integer: (v, at) => this.integer(v, at),
      num: (v, at, op) => this.num(v, at, op),
      decay: (v) => this.decay(v),
      arithmetic: (op, a, b, at) => evalArithmetic(this.ops, op, a, b, at),
      cString: (v, at, fn, limit) => this.heap.cString(v, at, fn, limit),
      formatString: (v, at) => this.formatString(v, at),
      emit: (bytes, at) => this.emit(bytes, at),
      fail: (code, message, at, guard) => this.fail(code, message, at, guard),
      warn: (code, message, at) => this.warn(code, message, at),
      teach: (code, message, at) => this.teach(code, message, at),
      narrate: (n) => this.narrate(n),
      callUser: (fn, args, at, entry) => this.callUser(fn, args, at, entry),
    });
  }

  run(): RunResult {
    try {
      this.hardware.advance(0);
      for (const decl of this.program.globals) this.declareVar(decl, this.globals, true);
      let endLine: number;
      if (this.options.profile === "standard-c") {
        const main = this.program.functions.get("main") as FunctionDef;
        try {
          const status = this.callUser(main, [], main);
          this.result.exitCode = status.k === "num" ? status.n : 0;
          endLine = main.endLine;
        } catch (error) {
          if (!(error instanceof ProgramExit)) throw error;
          this.result.exitCode = error.code;
          endLine = error.at.line;
        }
        this.heap.reportLeaks();
      } else {
        const setup = this.program.functions.get("setup") as FunctionDef;
        const loop = this.program.functions.get("loop") as FunctionDef;
        this.callUser(setup, [], setup);
        for (let i = 0; i < this.options.maxLoopIterations; i++) {
          this.callUser(loop, [], loop);
          this.hardware.advance(this.options.loopTickMs);
        }
        endLine = loop.endLine;
        this.heap.reportLeaks();
      }
      this.step({ line: endLine }, "end");
    } catch (error) {
      if (error instanceof RangeError && error.message.includes("call stack")) {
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
      } else if (error instanceof InputWait) this.result.inputRequest = { kind: error.kind };
      else throw error;
    }
    this.hardware.finalizeResult();
    this.result.stdout = decodeBytes(this.stdout);
    const last = this.result.steps.at(-1);
    if (last?.event === "end") last.stdoutLength = this.result.stdout.length;
    this.result.stdinRemaining = decodeBytes(this.stdin.text.slice(this.stdin.pos));
    return this.result;
  }

  // ── diagnostics & trace ────────────────────────────────────────────────────

  private fail(code: string, message: string, at: At, guard: RunGuard | null = null): never {
    throw new RunAbort({ severity: "error", code, message, line: at.line, column: at.col }, guard);
  }

  private warn(code: string, message: string, at: At): void {
    const key = `${code}:${at.line}`;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    this.result.diagnostics.push({ severity: "warning", code, message, line: at.line, column: at.col });
  }

  private teach(code: string, message: string, at: At): void {
    if (this.warned.has(code)) return;
    this.warned.add(code);
    this.warn(code, message, at);
  }

  private emit(bytes: string, at: At): void {
    const room = MAX_STDOUT_BYTES - this.stdout.length;
    if (bytes.length > room)
      this.warn("stdout-truncated", `output passed ${MAX_STDOUT_BYTES} bytes; the rest is not shown`, at);
    const kept = bytes.slice(0, Math.max(room, 0));
    this.stdout += kept;
    this.stdoutLength += this.decoder.decode(
      Uint8Array.from(kept, (c) => c.charCodeAt(0)),
      { stream: true },
    ).length;
  }

  private narrate(narration: StepNarration): void {
    const current = this.result.steps.at(-1);
    if (!current || current.event === "end" || current.narration?.op === "isr-enter") return;
    current.narration = narration;
  }

  private step(
    at: { line: number; col?: number },
    kind: StepKind = "statement",
    stmt?: Stmt,
  ): ExecutionStep {
    const { steps } = this.result;
    if (steps.length >= this.options.maxSteps) {
      this.fail(
        "max-steps",
        `execution stopped after ${this.options.maxSteps} steps: possible infinite loop (raise maxSteps if the program is simply long)`,
        { line: at.line, col: 1 },
        "maxSteps",
      );
    }
    const frame = this.frames.at(-1);
    if (frame) frame.line = at.line;
    const entering = this.entering;
    const resolvedKind = entering ?? kind;
    const step: ExecutionStep = {
      index: steps.length,
      line: at.line,
      ...(at.col !== undefined && { col: at.col }),
      event: kind === "end" ? "end" : "statement",
      function: frame?.fn ?? "",
      depth: this.frames.length,
      clockMs: this.hardware.clockMs,
      kind: resolvedKind,
      stdoutLength: this.stdoutLength,
      ...(kind !== "end" && { narration: narrationForStmt(resolvedKind, stmt, entering) }),
    };
    steps.push(step);
    this.entering = null;
    const callStack: FrameSnapshot[] = this.frames.map((f) => ({
      function: f.fn,
      line: f.line,
      locals: f.scopes.flatMap((scope) => [...scope].map(([name, slot]) => snapshotSlot(name, slot))),
    }));
    this.result.memorySnapshots.push({
      step: steps.length - 1,
      callStack,
      globals: [...this.globals].map(([name, slot]) => snapshotSlot(name, slot)),
      ...this.heap.heapSnapshot(),
    });
    return step;
  }

  private branch(step: ExecutionStep, cond: Expr | undefined): boolean {
    const yes = !cond || this.truthy(this.eval(cond));
    step.branch = Number(yes);
    return yes;
  }

  // ── declarations ───────────────────────────────────────────────────────────

  private declareVar(decl: VarDecl, scope: Map<string, Slot>, zeroed: boolean): void {
    if (scope.has(decl.name)) this.fail("redefinition", `redefinition of '${decl.name}'`, decl);
    if (decl.isStatic && scope !== this.globals) {
      const slot = this.statics.get(decl);
      if (slot) scope.set(decl.name, slot);
      else this.statics.set(decl, this.createVar(decl, true, scope));
      return;
    }
    this.createVar(decl, zeroed, scope);
  }

  private createVar(decl: VarDecl, zeroed: boolean, scope: Map<string, Slot>): Slot {
    let type = decl.type;
    if (type.kind === "array" && type.length < 0) {
      let length = -1;
      if (decl.lengthExpr) {
        length = this.integer(this.eval(decl.lengthExpr), decl.lengthExpr);
        if (length <= 0)
          this.fail("array-size", `size of array '${decl.name}' must be greater than zero (got ${length})`, decl);
      } else if (decl.init?.kind === "initList") length = decl.init.items.length;
      else if (decl.init?.kind === "str") length = decl.init.value.length + 1;
      if (length < 0) this.fail("array-size", `array size missing in '${decl.name}'`, decl);
      type = { ...type, length };
    }
    const slot = makeSlot(
      type,
      decl.name,
      zeroed || type.kind === "object" || type.kind === "string",
      decl.isConst,
    );
    if (decl.isStatic) this.heap.staticSlots.add(slot);
    if (type.kind === "string") slot.str = "";
    scope.set(decl.name, slot);
    if (type.kind === "object") {
      this.hardware.registerObject(decl.name, type.name, (decl.ctorArgs ?? []).map((arg) => this.eval(arg)));
    }
    if (decl.init) this.initialize(slot, decl.init);
    return slot;
  }

  private zero(slot: Slot): void {
    if (slot.type.kind === "union" && slot.unionBytes && slot.unionInit) {
      slot.unionBytes.fill(0);
      slot.unionInit.fill(1);
      materializeUnion(slot);
      syncUnion(slot);
      return;
    }
    slot.n = 0;
    slot.init = true;
    slot.ref = null;
    for (const item of slot.items ?? []) this.zero(item);
    for (const field of slot.fields?.values() ?? []) this.zero(field);
    syncUnion(slot);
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
        syncUnion(item);
      });
      return;
    }
    if (init.kind === "initList") {
      if (type.kind === "union") {
        // ISO C11 6.7.9p17: initialize the first member (allowing brace elision) and zero-fill the rest.
        this.zero(slot);
        if (init.items.length > 1)
          this.warn("excess-initializer", "excess elements in union initializer", init);
        const first = type.fields[0];
        if (init.items[0] && first) {
          const firstSlot = slot.fields?.get(first.name) as Slot;
          const item = init.items[0];
          const elided =
            item.kind !== "initList" &&
            item.kind !== "str" &&
            (firstSlot.type.kind === "array" || firstSlot.type.kind === "struct" || firstSlot.type.kind === "union");
          this.initialize(
            firstSlot,
            elided ? { kind: "initList", items: [item], line: item.line, col: item.col } : item,
          );
        }
        return;
      }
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

  // ── scopes & statements (with scope-safe goto) ────────────────────────────

  private scope(): Map<string, Slot> {
    return this.frames.at(-1)?.scopes.at(-1) ?? this.globals;
  }

  private withScope<R>(body: () => R): R {
    const frame = this.frames.at(-1) as Frame;
    frame.scopes.push(new Map());
    try {
      return body();
    } finally {
      this.heap.endScope(frame.scopes.pop());
    }
  }

  private execSeq(stmts: Stmt[], start: number, seek: string | undefined, catchBreak: boolean): Flow {
    return this.withScope(() => {
      const currentScope = this.scope();
      const declaredAt: string[][] = stmts.map(() => []);
      let i = start;
      let target = seek;
      for (;;) {
        if (target !== undefined) {
          const label = target;
          const dest = stmts.findIndex((s) => hasLabel(s, label));
          if (dest < 0) return { goto: label };
          i = dest;
        }
        if (i >= stmts.length) return undefined;
        const stmt = stmts[i] as Stmt;
        const passSeek = target;
        target = undefined;
        const flow = this.exec(stmt, passSeek);
        const names: string[] = [];
        collectDirectDecls(stmt, names);
        if (passSeek === undefined || names.length) declaredAt[i] = names;
        if (catchBreak && flow === "break") return undefined;
        if (flow && typeof flow === "object" && "goto" in flow) {
          const dest = stmts.findIndex((s) => hasLabel(s, flow.goto));
          if (dest < 0) return flow;
          if (dest <= i) {
            for (let k = dest; k <= i; k++) {
              for (const name of declaredAt[k] ?? []) {
                const slot = currentScope.get(name);
                if (slot) this.heap.killLocal(name, slot);
                currentScope.delete(name);
              }
              declaredAt[k] = [];
            }
          }
          i = dest;
          target = flow.goto;
          continue;
        }
        if (flow) return flow;
        i++;
      }
    });
  }

  private execBlock(stmts: Stmt[], seek?: string): Flow {
    return this.execSeq(stmts, 0, seek, false);
  }

  private exec(s: Stmt, seek?: string): Flow {
    switch (s.kind) {
      case "block":
        return this.execBlock(s.body, seek);
      case "empty":
      case "case":
      case "default":
        return undefined;
      case "label":
        return this.exec(s.stmt, seek === s.name ? undefined : seek);
      case "goto":
        this.step(s, "statement", s);
        return { goto: s.label };
      case "decl":
        this.step(s, "statement", s);
        for (const d of s.decls) this.declareVar(d, this.scope(), false);
        return undefined;
      case "expr":
        this.step(s, "statement", s);
        this.eval(s.expr);
        return undefined;
      case "if": {
        let target = seek;
        for (;;) {
          let flow: Flow;
          if (target !== undefined) {
            const label = target;
            target = undefined;
            if (hasLabel(s.then, label)) flow = this.exec(s.then, label);
            else if (s.otherwise && hasLabel(s.otherwise, label)) flow = this.exec(s.otherwise, label);
            else return { goto: label };
          } else if (this.branch(this.step(s, "branch", s), s.cond)) {
            flow = this.exec(s.then);
          } else {
            flow = s.otherwise ? this.exec(s.otherwise) : undefined;
          }
          if (flow && typeof flow === "object" && "goto" in flow && hasLabel(s, flow.goto)) {
            target = flow.goto;
            continue;
          }
          return flow;
        }
      }
      case "while": {
        let target = seek;
        for (;;) {
          let flow: Flow;
          if (target !== undefined) {
            const label = target;
            target = undefined;
            flow = this.exec(s.body, label);
          } else {
            if (!this.branch(this.step(s, "loop", s), s.cond)) return undefined;
            flow = this.exec(s.body);
          }
          if (flow === "break") return undefined;
          if (flow && typeof flow === "object" && "goto" in flow) {
            if (hasLabel(s.body, flow.goto)) {
              target = flow.goto;
              continue;
            }
            return flow;
          }
          if (flow && flow !== "continue") return flow;
        }
      }
      case "doWhile": {
        let target = seek;
        for (;;) {
          const passSeek = target;
          target = undefined;
          const flow = this.exec(s.body, passSeek);
          if (flow === "break") return undefined;
          if (flow && typeof flow === "object" && "goto" in flow) {
            if (hasLabel(s.body, flow.goto)) {
              target = flow.goto;
              continue;
            }
            return flow;
          }
          if (flow && flow !== "continue") return flow;
          const step = this.step({ line: s.condLine, col: s.condCol }, "loop", s);
          if (!this.branch(step, s.cond)) return undefined;
        }
      }
      case "for":
        return this.withScope(() => {
          let target = seek;
          if (target === undefined) {
            if (s.init?.kind === "decl")
              for (const d of s.init.decls) this.declareVar(d, this.scope(), false);
            else if (s.init?.kind === "expr") this.eval(s.init.expr);
          }
          for (;;) {
            let flow: Flow;
            if (target !== undefined) {
              const label = target;
              target = undefined;
              flow = this.exec(s.body, label);
            } else {
              if (!this.branch(this.step(s, "loop", s), s.cond)) return undefined;
              flow = this.exec(s.body);
            }
            if (flow === "break") return undefined;
            if (flow && typeof flow === "object" && "goto" in flow) {
              if (hasLabel(s.body, flow.goto)) {
                target = flow.goto;
                continue;
              }
              return flow;
            }
            if (flow && flow !== "continue") return flow;
            if (s.update) this.eval(s.update);
          }
        });
      case "switch": {
        let start = -1;
        if (seek === undefined) {
          const step = this.step(s, "branch", s);
          const value = this.integer(this.eval(s.expr), s.expr);
          start = s.body.findIndex(
            (c) => c.kind === "case" && this.integer(this.eval(c.value), c.value) === value,
          );
          if (start < 0) start = s.body.findIndex((c) => c.kind === "default");
          step.branch =
            start < 0
              ? -1
              : s.body.slice(0, start).filter((c) => c.kind === "case" || c.kind === "default").length;
          if (start < 0) return undefined;
        }
        return this.execSeq(s.body, start, seek, true);
      }
      case "break":
      case "continue":
        this.step(s, "statement", s);
        return s.kind;
      case "return":
        (this.frames.at(-1) as Frame).returnStep = this.step(s, "return", s);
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
    if (
      name === "stdin" &&
      this.options.profile === "standard-c" &&
      this.options.headers?.has("stdio.h")
    ) {
      return this.stdinStreamSlot;
    }
    const fn = this.program.functions.get(name);
    if (fn) return this.functionSlot(fn);
    return this.fail("undeclared", `'${name}' undeclared (first use in this function)`, at);
  }

  private findVar(name: string): Slot | undefined {
    for (const scope of [...(this.frames.at(-1)?.scopes ?? [])].reverse()) {
      const slot = scope.get(name);
      if (slot) return slot;
    }
    return this.globals.get(name);
  }

  private functionSlot(fn: FunctionDef): Slot {
    let slot = this.functionSlots.get(fn.name);
    if (!slot) {
      const type: FunctionType = { kind: "fn", ret: fn.returnType, params: fn.params.map((p) => p.type) };
      slot = makeSlot(type, fn.name, true, true);
      this.functionSlots.set(fn.name, slot);
    }
    return slot;
  }

  private rvalue(slot: Slot, at: At): Value {
    this.heap.live(slot, at);
    const { type } = slot;
    if (type.kind === "string") return { k: "strval", type, value: slot.str ?? "" };
    if (type.kind === "object" || type.kind === "array" || type.kind === "struct" || type.kind === "union")
      return { k: "agg", type, slot };
    if (type.kind === "fn")
      return { k: "ptr", type: { kind: "pointer", to: type }, base: slot, index: null };
    if (type.kind === "pointer") {
      if (!slot.ref && !slot.init)
        this.fail("uninitialized", `pointer '${slot.label}' is used uninitialized`, at);
      return { k: "ptr", type, base: slot.ref?.base ?? null, index: slot.ref?.index ?? null };
    }
    if (!slot.init)
      this.warn("uninitialized", `'${slot.label}' is used uninitialized (its value is indeterminate; 0 shown here)`, at);
    return { k: "num", type, n: slot.n };
  }

  private truthy(v: Value): boolean {
    if (v.k === "ptr") return v.base !== null;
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
        : `invalid operands to '${op}' (have '${typeName(v.type)}')`,
      at,
    );
  }

  private reference(e: Expr): { base: Slot; index: number | null } {
    if (e.kind === "ident") return { base: this.lookup(e.name, e), index: null };
    if (e.kind === "member") {
      const owner = this.location(e.target);
      const field = owner.fields?.get(e.field);
      if (!field) {
        return this.fail(
          "no-member",
          owner.type.kind === "struct" || owner.type.kind === "union"
            ? `'${typeName(owner.type)}' has no member named '${e.field}'`
            : `request for member '${e.field}' in something not a struct or union`,
          e,
        );
      }
      return { base: field, index: null };
    }
    if (e.kind === "unary" && e.op === "*") return this.deref(this.eval(e.operand), e);
    if (e.kind === "index") {
      const target = this.decay(this.eval(e.target));
      if (target.k !== "ptr")
        return this.fail("not-array", "subscripted value is neither array nor pointer", e);
      const index = this.integer(this.eval(e.index), e.index);
      const base = target.base;
      const length = base?.items ? base.items.length : 1;
      const at = (target.index ?? 0) + index;
      if (base && (at < 0 || at >= length)) {
        this.fail(
          "array-bounds",
          `index ${index} is out of bounds for '${base.label}' (valid indexes 0 to ${length - 1}; undefined behavior)`,
          e,
        );
      }
      return this.deref({ ...target, index: base?.items ? at : null }, e);
    }
    return this.fail("not-lvalue", "lvalue required (expected a variable, array element or struct member)", e);
  }

  private location(e: Expr): Slot {
    const ref = this.reference(e);
    return (ref.index === null ? ref.base : ref.base.items?.[ref.index]) as Slot;
  }

  private deref(v: Value, at: At): { base: Slot; index: number | null } {
    const p = this.decay(v);
    if (p.k !== "ptr")
      return this.fail("not-pointer", "invalid type argument of unary '*' (have a non-pointer)", at);
    if (!p.base)
      return this.fail("null-dereference", "dereferencing a NULL pointer (undefined behavior; the real board crashes with a LoadProhibited panic)", at);
    this.heap.live(p.base, at);
    if (!p.base.items && p.index !== null)
      this.fail("array-bounds", `the pointer one past '${p.base.label}' cannot be dereferenced (undefined behavior)`, at);
    const length = p.base.items?.length ?? 0;
    if (p.index !== null && (p.index < 0 || p.index >= length)) {
      this.fail("array-bounds", `pointer to '${p.base.label}[${p.index}]' is past the end (valid indexes 0 to ${length - 1}; undefined behavior)`, at);
    }
    return { base: p.base, index: p.index };
  }

  private cells(p: Ptr): Slot[] {
    if (!p.base) return [];
    if (p.base.items) return p.base.items.slice(p.index ?? 0);
    return p.index ? [] : [p.base];
  }

  private decay(v: Value): Value {
    if (v.k !== "agg" || v.type.kind !== "array") return v;
    return { k: "ptr", type: { kind: "pointer", to: v.type.of }, base: v.slot, index: 0 };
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

  private store(slot: Slot, v: Value, at: At, initializing = false): void {
    this.heap.live(slot, at);
    if (slot.isConst && !initializing)
      this.fail("read-only", `assignment of read-only variable '${slot.label}'`, at);
    const { type } = slot;
    if (type.kind === "object") {
      slot.init = true;
      return;
    }
    if (type.kind === "string") {
      if (v.k === "strval") slot.str = v.value;
      else if (v.k === "agg" || v.k === "ptr") slot.str = decodeBytes(this.heap.cString(v, at, "String"));
      else if (v.k === "num") slot.str = String(v.n);
      slot.init = true;
      return;
    }
    if (type.kind === "array")
      this.fail("assign-array", `assignment to expression with array type '${typeName(type)}'`, at);
    if (type.kind === "struct" || type.kind === "union") {
      if (v.k !== "agg" || v.type !== type)
        this.fail("incompatible", `incompatible types when assigning to type '${typeName(type)}'`, at);
      copyInto(slot, v.slot);
      return;
    }
    if (type.kind === "pointer") {
      const p = this.toPointer(v, type, at);
      slot.ref = p.base ? { base: p.base, index: p.index } : null;
      slot.init = true;
      syncUnion(slot);
      return;
    }
    if (type.kind === "bool" && v.k === "ptr") {
      slot.n = Number(v.base !== null);
      slot.init = true;
      syncUnion(slot);
      return;
    }
    if (v.k !== "num") {
      this.fail("incompatible", `incompatible types when assigning to type '${typeName(type)}' from type '${v.k === "void" ? "void" : typeName(v.type)}'`, at);
    }
    slot.n = convert(v.n, type);
    slot.init = true;
    syncUnion(slot);
  }

  private toPointer(v: Value, to: CType, at: At): Ptr {
    const target = to.kind === "pointer" ? to.to : T.void;
    if (v.k === "num") {
      if (v.n === 0 && v.type.kind !== "float")
        return { k: "ptr", type: to, base: null, index: null };
      return this.fail("int-conversion", `assignment to '${typeName(to)}' from '${typeName(v.type)}' makes a pointer from an integer (only 0 or NULL converts)`, at);
    }
    const p = this.decay(v);
    if (p.k !== "ptr")
      return this.fail("incompatible", `incompatible types when assigning to '${typeName(to)}'`, at);
    const from = p.type.kind === "pointer" ? p.type.to : T.void;
    const block = p.base ? this.heap.getBlock(p.base) : undefined;
    if (block && !block.typed && target.kind !== "void" && p.base)
      this.heap.typeBlock(p.base, block, target, at);
    else if (from.kind !== "void" && target.kind !== "void" && typeName(from) !== typeName(target)) {
      this.warn("incompatible-pointer-types", `'${typeName(p.type)}' stored into '${typeName(to)}': the pointed-to types differ (the tracer keeps reading the object as '${typeName(from)}')`, at);
    }
    return { ...p, type: to };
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
        return e.op === "*" ? this.rvalue(this.location(e), e) : this.unary(e);
      case "update": {
        const slot = this.location(e.operand);
        const current = this.rvalue(slot, e);
        if (current.k === "ptr") {
          this.store(slot, ptrAdd(this.ops, current, e.op === "++" ? 1 : -1, e), e);
          return e.prefix ? this.rvalue(slot, e) : current;
        }
        const old = this.num(current, e, e.op);
        if (!isArithmetic(old.type))
          this.fail("invalid-operands", `invalid operand to '${e.op}'`, e);
        const next = evalArithmetic(this.ops, e.op === "++" ? "+" : "-", old, { k: "num", type: T.int, n: 1 }, e);
        this.store(slot, next, e);
        return e.prefix ? this.rvalue(slot, e) : old;
      }
      case "binary": {
        if (e.op === "&&" || e.op === "||") {
          const left = this.truthy(this.eval(e.left));
          const value = e.op === "&&" ? left && this.truthy(this.eval(e.right)) : left || this.truthy(this.eval(e.right));
          return { k: "num", type: T.int, n: Number(value) };
        }
        return evalBinary(this.ops, e.op, this.eval(e.left), this.eval(e.right), e);
      }
      case "assign": {
        const slot = this.location(e.target);
        if (slot.isConst)
          this.fail("read-only", `assignment of read-only variable '${slot.label}'`, e);
        const value =
          e.op === "="
            ? this.eval(e.value)
            : evalBinary(this.ops, e.op.slice(0, -1), this.rvalue(slot, e), this.eval(e.value), e);
        this.store(slot, value, e);
        return this.rvalue(slot, e);
      }
      case "ternary": {
        const v = this.eval(this.truthy(this.eval(e.cond)) ? e.then : e.otherwise);
        const common = staticTypeOf(this.ops, e);
        return v.k === "num" && isArithmetic(common)
          ? { k: "num", type: common, n: convert(v.n, common) }
          : v;
      }
      case "call":
        return this.call(e);
      case "cast": {
        const v = this.eval(e.operand);
        if (e.type.kind === "void") return VOID;
        if (e.type.kind === "pointer") return this.toPointer(v, e.type, e);
        if (v.k !== "num" || !isArithmetic(e.type))
          return this.fail("invalid-cast", `cannot convert to type '${typeName(e.type)}' here`, e);
        return { k: "num", type: e.type, n: convert(v.n, e.type) };
      }
      case "sizeofType":
        return { k: "num", type: T.sizeT, n: sizeOf(e.type) };
      case "sizeofExpr":
        return { k: "num", type: T.sizeT, n: sizeOf(staticTypeOf(this.ops, e.operand)) };
    }
  }

  private unary(e: Extract<Expr, { kind: "unary" }>): Value {
    if (e.op === "&" && e.operand.kind === "unary" && e.operand.op === "*")
      return this.decay(this.eval(e.operand.operand));
    if (e.op === "&" && e.operand.kind === "index") {
      const target = this.decay(this.eval(e.operand.target));
      if (target.k === "ptr" && target.base?.items) {
        const offset = this.integer(this.eval(e.operand.index), e.operand.index);
        return ptrAdd(this.ops, target, offset, e);
      }
    }
    if (e.op === "&") {
      const ref = this.reference(e.operand);
      const target = (ref.index === null ? ref.base : ref.base.items?.[ref.index]) as Slot;
      return { k: "ptr", type: { kind: "pointer", to: target.type }, base: ref.base, index: ref.index };
    }
    const operand = this.decay(this.eval(e.operand));
    if (e.op === "!" && operand.k === "ptr")
      return { k: "num", type: T.int, n: Number(!operand.base) };
    const v = this.num(operand, e, e.op);
    if (e.op === "!") return { k: "num", type: T.int, n: Number(v.n === 0) };
    const type = promote(v.type);
    if (e.op === "+") return { k: "num", type, n: convert(v.n, type) };
    if (e.op === "-") return evalArithmetic(this.ops, "-", { k: "num", type, n: 0 }, v, e);
    if (type.kind !== "int")
      this.fail("invalid-operands", "wrong type argument to bit-complement", e);
    return { k: "num", type, n: convert(~v.n, type) };
  }

  // ── calls ──────────────────────────────────────────────────────────────────

  private call(e: Extract<Expr, { kind: "call" }>): Value {
    const [objName = "", method = ""] = e.callee.split(".");
    const objSlot = objName && method ? this.findVar(objName) : undefined;
    if (objSlot?.type.kind === "object") {
      return this.hardware.callObjectMethod(objName, objSlot.type.name, method, e.args.map((a) => this.eval(a)), e);
    }
    if (objSlot?.type.kind === "string" && this.options.profile === "arduino-esp32") {
      return this.hardware.stringMethod(objSlot, method, e);
    }
    const fn = this.pointedFunction(e) ?? this.program.functions.get(e.callee);
    if (fn) return this.callUser(fn, e.args.map((a) => this.eval(a)), e);
    return this.builtin(e);
  }

  private pointedFunction(e: Extract<Expr, { kind: "call" }>): FunctionDef | undefined {
    let callee: Value;
    if (!e.target) {
      const slot = this.findVar(e.callee);
      if (!slot) return undefined;
      callee = this.rvalue(slot, e);
    } else if (e.callee === "" || this.findVar(e.callee.split(".")[0] ?? "")) {
      callee = this.eval(e.target);
    } else return undefined;
    const p = this.decay(callee);
    if (p.k !== "ptr" || (p.base && p.base.type.kind !== "fn"))
      return this.fail("not-function", "called object is not a function or function pointer", e);
    if (!p.base)
      return this.fail("null-dereference", "calling a NULL function pointer (undefined behavior; the real board crashes)", e);
    const fn = this.program.functions.get(p.base.label) as FunctionDef;
    if (e.args.length !== fn.params.length) {
      this.fail("argument-count", `too ${e.args.length < fn.params.length ? "few" : "many"} arguments to function '${fn.name}' through a pointer (expected ${fn.params.length}, got ${e.args.length})`, e);
    }
    return fn;
  }

  private callUser(fn: FunctionDef, args: Value[], at: At, entry: "call" | "isr" = "call"): Value {
    if (!fn.body) return this.fail("undefined-reference", `undefined reference to '${fn.name}'`, at);
    if (this.frames.length >= MAX_CALL_DEPTH)
      this.fail("stack-overflow", `stack overflow: more than ${MAX_CALL_DEPTH} nested calls (missing base case?)`, at);
    const params = new Map<string, Slot>();
    fn.params.forEach((param, i) => {
      const slot = makeSlot(param.type, param.name, false);
      this.store(slot, args[i] ?? VOID, at, true);
      params.set(param.name, slot);
    });
    const frame: Frame = { fn: fn.name, line: fn.line, scopes: [params] };
    this.frames.push(frame);
    const outer = this.entering;
    this.entering = entry;
    let flow: Flow;
    try {
      flow = this.execBlock(fn.body);
    } finally {
      this.entering = outer;
      this.heap.endScope(this.frames.pop()?.scopes[0]);
    }
    const value = flow && typeof flow === "object" && "ret" in flow ? flow.ret : VOID;
    const { returnType } = fn;
    if (returnType.kind === "void") return VOID;
    if (value.k === "void") {
      if (fn.name !== "main")
        this.warn("missing-return", `control reaches end of non-void function '${fn.name}' (undefined behavior)`, { line: fn.endLine, col: 1 });
      return { k: "num", type: returnType, n: 0 };
    }
    const result = makeSlot(returnType, `${fn.name}()`, false);
    this.store(result, value, at, true);
    if (frame.returnStep) frame.returnStep.returns = snapshotSlot("", result).value;
    return this.rvalue(result, at);
  }

  private builtin(e: Extract<Expr, { kind: "call" }>): Value {
    const stdlib = callStdlibBuiltin(
      {
        options: this.options,
        result: this.result,
        stdin: this.stdin,
        keys: this.keys,
        stdinStreamSlot: this.stdinStreamSlot,
        heap: this.heap,
        eval: (expr) => this.eval(expr),
        integer: (v, at) => this.integer(v, at),
        num: (v, at, op) => this.num(v, at, op),
        decay: (v) => this.decay(v),
        deref: (v, at) => this.deref(v, at),
        cells: (p) => this.cells(p),
        formatString: (v, at) => this.formatString(v, at),
        emit: (bytes, at) => this.emit(bytes, at),
        fail: (code, message, at, guard) => this.fail(code, message, at, guard),
        warn: (code, message, at) => this.warn(code, message, at),
        narrate: (n) => this.narrate(n),
      },
      e,
    );
    if (stdlib !== undefined) return stdlib;
    return this.hardware.callBuiltin(e);
  }

  private formatString(v: Value | undefined, at: At): string {
    if ((v?.k === "agg" && v.type.kind === "array") || v?.k === "ptr")
      return this.heap.cString(v, at, "printf");
    return this.fail("format-not-string", "format argument is not a string literal", at);
  }
}
