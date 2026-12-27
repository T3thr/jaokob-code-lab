import type { ExecutionProfile } from "@cp/curriculum-schema";
import {
  type ArduinoPinMode,
  type DiagnosticItem,
  type ExecutionStep,
  type FrameSnapshot,
  type HardwareEvent,
  type HardwareInputs,
  type HeapBlockSnapshot,
  type InputKind,
  type InterruptMode,
  type LogicLevel,
  MAX_STDOUT_BYTES,
  type MemorySnapshot,
  type PinEvent,
  type RunGuard,
  type RunRequest,
  type RunResult,
  type StepKind,
} from "../core/port.ts";
import { NU_A0_GPIO, NU_COMPAT, NU_PWM, STRICT_REJECT } from "../core/nu-compat.ts";
import type { Expr, FunctionDef, Initializer, LcdDevice, Program, Stmt, VarDecl } from "./ast.ts";
import { BUILTINS, LCD_METHODS, NET_OBJECT_METHODS, STRING_METHODS, VOID_PTR } from "./builtins.ts";
import {
  copyInto,
  decodeBytes,
  makeSlot,
  type Slot,
  snapshotSlot,
  type Value,
  VOID,
} from "./memory.ts";
import { type NetHost, VirtualNetwork } from "./network.ts";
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
  type FunctionType,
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
  /** The return statement that ended it, which then learns the value the caller got. */
  returnStep?: ExecutionStep;
}

/** Calls nested deeper than this abort as a stack overflow (ESP32's loop task has an 8 KB stack). */
const MAX_CALL_DEPTH = 256;
const PIN_MODES: Record<number, ArduinoPinMode> = { 1: "INPUT", 3: "OUTPUT", 5: "INPUT_PULLUP" };
// Same restrictions as @cp/circuit-sim safety-guards.ts, which this package must not import.
const SPI_FLASH_PINS: readonly number[] = [6, 7, 8, 9, 10, 11];
const INPUT_ONLY_PINS: readonly number[] = [34, 35, 36, 37, 38, 39];
/** ESP32 pins wired to ADC1 (32–39) or ADC2 (0, 2, 4, 12–15, 25–27), per the TRM IO_MUX table. */
const ADC_PINS: readonly number[] = [
  0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 37, 38, 39,
];
const ADC2_PINS: readonly number[] = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27];
const INTERRUPT_MODES: Record<number, InterruptMode> = {
  1: "RISING",
  2: "FALLING",
  3: "CHANGE",
  4: "ONLOW",
  5: "ONHIGH",
};
/** Live malloc/calloc bytes; past this malloc returns NULL, the way a full heap does. */
export const MAX_HEAP_BYTES = 64 * 1024;
/**
 * Heap scalars one memory snapshot shows, so a 10,000-step trace of a full heap still fits in memory and
 * inside the run's time limit. Every block counts as at least HEAP_BLOCK_COST, which allows 64 blocks.
 */
export const HEAP_SNAPSHOT_CELLS = 256;
const HEAP_BLOCK_COST = 4;
/** exit(code): unwinds every frame and ends the run cleanly (C11 7.22.4.4). */
class ProgramExit extends Error {
  readonly code: number;
  readonly at: At;
  constructor(code: number, at: At) {
    super(`exit(${code})`);
    this.code = code;
    this.at = at;
  }
}

/** One live malloc/calloc block: a typed array once a pointer type claims it, unsigned char bytes before. */
interface HeapBlock {
  bytes: number;
  line: number;
  zeroed: boolean;
  typed: boolean;
  /** The last snapshot and the contents it shows; steps that did not write the block share it. */
  shown?: { contents: unknown[]; block: HeapBlockSnapshot };
}

/** What an object stores, flattened: equal lists mean equal snapshots. */
function contentsOf(slot: Slot, out: unknown[] = []): unknown[] {
  if (slot.items) for (const item of slot.items) contentsOf(item, out);
  else if (slot.fields) for (const field of slot.fields.values()) contentsOf(field, out);
  else out.push(slot.n, slot.init, slot.ref?.base, slot.ref?.index);
  return out;
}

/** Scalars one object of a type holds, without walking an object. */
function scalarsIn(type: CType): number {
  if (type.kind === "array") return type.length * scalarsIn(type.of);
  if (type.kind === "struct") return type.fields.reduce((sum, f) => sum + scalarsIn(f.type), 0);
  return 1;
}

/** The object with its inner arrays cut once `room` scalars are used up; each keeps one element. */
function trimmed(slot: Slot, room: { cells: number }): Slot {
  if (slot.items) {
    const items: Slot[] = [];
    for (const item of slot.items) {
      if (room.cells <= 0 && items.length > 0) break;
      items.push(trimmed(item, room));
    }
    return { ...slot, items };
  }
  if (slot.fields)
    return {
      ...slot,
      fields: new Map([...slot.fields].map(([name, field]) => [name, trimmed(field, room)])),
    };
  room.cells--;
  return slot;
}

/** Whether a pin going from one level to another triggers the interrupt mode. */
function triggers(mode: InterruptMode, from: LogicLevel, to: LogicLevel): boolean {
  if (from === to) return false;
  // shortcut: ONLOW/ONHIGH fire once when the level arrives, re-fire while it holds when a lesson uses a level interrupt
  return (
    mode === "CHANGE" ||
    (to === "HIGH"
      ? mode === "RISING" || mode === "ONHIGH"
      : mode === "FALLING" || mode === "ONLOW")
  );
}

class RunAbort extends Error {
  readonly diagnostic: DiagnosticItem;
  readonly guard: RunGuard | null;
  constructor(diagnostic: DiagnosticItem, guard: RunGuard | null = null) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
    this.guard = guard;
  }
}

/** A live program needs input nobody has typed yet. */
class InputWait extends Error {
  readonly kind: InputKind;
  constructor(kind: InputKind) {
    super(`waiting for a ${kind}`);
    this.kind = kind;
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
  /** NU 303203 Compat: getch() on standard-c; the 10-bit A0 and analogWrite() on arduino-esp32. */
  nuCompat: boolean;
  live?: RunRequest["live"];
  headers?: Set<string>;
}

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
  private readonly pins = new Map<number, { mode: ArduinoPinMode; level: LogicLevel }>();
  private stdout = "";
  /** Decodes the output as it grows, so a step's length never ends inside a UTF-8 character. */
  private readonly decoder = new TextDecoder();
  private stdoutLength = 0;
  /** Set while a function's first step is still to come. */
  private entering: "call" | "isr" | null = null;
  private clockMs = 0;
  /** Timed level changes in time order; `nextPinEvent` is the first one still ahead of the clock. */
  private readonly pinEvents: PinEvent[];
  private nextPinEvent = 0;
  private readonly externalLevels = new Map<number, LogicLevel>();
  private readonly interrupts = new Map<number, { handler: FunctionDef; mode: InterruptMode }>();
  /** Pins whose edge waits for the running ISR; one entry per pin, like the GPIO status register. */
  private readonly pendingInterrupts = new Set<number>();
  private inIsr = false;
  private serialBegun = false;
  private readonly serialIn: StdinQueue;
  /** Live blocks only: free() drops a block here, so its memory can be reclaimed. */
  private readonly heap = new Map<Slot, HeapBlock>();
  /** Freed blocks, kept weakly for the double-free message. */
  private readonly freed = new WeakMap<Slot, { line: number; freedLine: number }>();
  private heapSeq = 0;
  private heapBytes = 0;
  /** Objects whose lifetime ended (scope exit or free) and why touching them is undefined behavior. */
  private readonly dead = new WeakMap<Slot, { code: string; message: string }>();
  private readonly statics = new Map<VarDecl, Slot>();
  private readonly staticSlots = new WeakSet<Slot>();
  private readonly functionSlots = new Map<string, Slot>();
  private readonly ledc = new Map<number, number>();
  /** Pins whose LEDC channel analogWrite() set up; pinMode() and ledcAttach() take the pin back. */
  private readonly analogWritePins = new Set<number>();
  private readonly lcdsBegun = new Set<string>();
  private wireAddress: number | null = null;
  private readonly events: HardwareEvent[] = [];
  private readonly network: VirtualNetwork;
  private readonly stdinStreamSlot: Slot;
  private prngState = 1;

  constructor(program: Program, options: MachineOptions, result: RunResult) {
    this.program = program;
    this.options = options;
    this.result = result;
    this.stdin = { text: toBytes(options.stdin), pos: 0 };
    this.keys = { text: toBytes(options.live?.keys ?? ""), pos: 0 };
    this.serialIn = { text: toBytes(options.hardware.serialInput ?? ""), pos: 0 };
    this.network = new VirtualNetwork(
      options.hardware.blynkInputs ?? [],
      options.hardware.httpRequests ?? [],
    );
    this.stdinStreamSlot = makeSlot(VOID_PTR, "stdin", true, true);
    this.stdinStreamSlot.ref = { base: this.stdinStreamSlot, index: null };
    this.pinEvents = [...(options.hardware.pinEvents ?? [])].sort((a, b) => a.atMs - b.atMs);
    for (const [pin, level] of Object.entries(options.hardware.pinLevels ?? {}))
      this.externalLevels.set(Number(pin), level);
  }

  run(): RunResult {
    try {
      this.advance(0);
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
        this.reportLeaks();
      } else {
        const setup = this.program.functions.get("setup") as FunctionDef;
        const loop = this.program.functions.get("loop") as FunctionDef;
        this.callUser(setup, [], setup);
        for (let i = 0; i < this.options.maxLoopIterations; i++) {
          this.callUser(loop, [], loop);
          this.advance(this.options.loopTickMs);
        }
        endLine = loop.endLine;
        this.reportLeaks();
      }
      this.step({ line: endLine }, "end");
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
      } else if (error instanceof InputWait) this.result.inputRequest = { kind: error.kind };
      else throw error;
    }
    if (this.events.length) this.result.hardwareEvents = this.events;
    if (this.network.events.length) this.result.networkEvents = this.network.events;
    this.result.stdout = decodeBytes(this.stdout);
    // A UTF-8 character the program left unfinished only shows (as U+FFFD) once the output is complete.
    const last = this.result.steps.at(-1);
    if (last?.event === "end") last.stdoutLength = this.result.stdout.length;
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

  /** A compat lesson: reported where the sketch first needs it, then never again in the run. */
  private teach(code: string, message: string, at: At): void {
    if (this.warned.has(code)) return;
    this.warned.add(code);
    this.warn(code, message, at);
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
    const kept = bytes.slice(0, Math.max(room, 0));
    this.stdout += kept;
    this.stdoutLength += this.decoder.decode(
      Uint8Array.from(kept, (c) => c.charCodeAt(0)),
      { stream: true },
    ).length;
  }

  // ── trace ──────────────────────────────────────────────────────────────────

  private step({ line, col }: { line: number; col?: number }, kind: StepKind = "statement"): ExecutionStep {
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
    const step: ExecutionStep = {
      index: steps.length,
      line,
      ...(col !== undefined && { col }),
      event: kind === "end" ? "end" : "statement",
      function: frame?.fn ?? "",
      depth: this.frames.length,
      clockMs: this.clockMs,
      kind: this.entering ?? kind,
      stdoutLength: this.stdoutLength,
    };
    steps.push(step);
    this.entering = null;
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
      ...this.heapSnapshot(),
    });
    return step;
  }

  /** Evaluates the condition the step stands on and writes down which way it went. */
  private branch(step: ExecutionStep, cond: Expr | undefined): boolean {
    const yes = !cond || this.truthy(this.eval(cond));
    step.branch = Number(yes);
    return yes;
  }

  /** Live blocks in allocation order, up to HEAP_SNAPSHOT_CELLS; nothing at all for an empty heap. */
  private heapSnapshot(): Pick<MemorySnapshot, "heap" | "heapOmitted"> {
    if (this.heap.size === 0) return {};
    const heap: HeapBlockSnapshot[] = [];
    let room = HEAP_SNAPSHOT_CELLS;
    for (const [slot, block] of this.heap) {
      if (room <= 0) break;
      const cells = slot.type.kind === "array" ? scalarsIn(slot.type.of) || 1 : 1;
      const fits = Math.floor(room / cells);
      // A block with no room for one element counts as left out, never as an empty one; the first block
      // has nothing before it to blame, so it always shows, trimmed to the cap.
      if (fits < 1 && heap.length > 0) break;
      const items =
        fits < 1
          ? (slot.items?.slice(0, 1) ?? []).map((item) => trimmed(item, { cells: room }))
          : (slot.items?.slice(0, fits) ?? []);
      room -= Math.max(HEAP_BLOCK_COST, items.length * cells);
      const contents = contentsOf({ ...slot, items });
      const last = block.shown;
      if (
        last?.block.typed !== block.typed ||
        last.contents.length !== contents.length ||
        last.contents.some((value, i) => !Object.is(value, contents[i]))
      ) {
        block.shown = {
          contents,
          block: {
            label: slot.label,
            allocLine: block.line,
            bytes: block.bytes,
            typed: block.typed,
            snapshot: snapshotSlot(slot.label, { ...slot, items }),
          },
        };
      }
      if (block.shown) heap.push(block.shown.block);
    }
    const heapOmitted = this.heap.size - heap.length;
    return heapOmitted ? { heap, heapOmitted } : { heap };
  }

  // ── declarations ───────────────────────────────────────────────────────────

  private declareVar(decl: VarDecl, scope: Map<string, Slot>, zeroed: boolean): void {
    if (scope.has(decl.name)) this.fail("redefinition", `redefinition of '${decl.name}'`, decl);
    if (decl.isStatic && scope !== this.globals) {
      // A static local is created zeroed and initialized once, then the same object every call.
      const slot = this.statics.get(decl);
      if (slot) scope.set(decl.name, slot);
      else this.statics.set(decl, this.createVar(decl, true, scope));
      return;
    }
    this.createVar(decl, zeroed, scope);
  }

  /** The name is in scope from its declarator on, so `int *a = malloc(n * sizeof *a)` works. */
  private createVar(decl: VarDecl, zeroed: boolean, scope: Map<string, Slot>): Slot {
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
    const slot = makeSlot(type, decl.name, zeroed || type.kind === "object" || type.kind === "string", decl.isConst);
    if (decl.isStatic) this.staticSlots.add(slot);
    if (type.kind === "string") slot.str = "";
    scope.set(decl.name, slot);
    if (type.kind === "object") {
      const ctorValues = (decl.ctorArgs ?? []).map((arg) => this.eval(arg));
      this.network.registerObject(decl.name, type.name, ctorValues);
    }
    if (decl.init) this.initialize(slot, decl.init);
    return slot;
  }

  private zero(slot: Slot): void {
    slot.n = 0;
    slot.init = true;
    slot.ref = null;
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
      this.endScope(frame.scopes.pop());
    }
  }

  /** Objects of a closed scope die with it, so a pointer kept past the scope is caught as dangling. */
  private endScope(scope: Map<string, Slot> | undefined): void {
    for (const [name, slot] of scope ?? []) {
      if (this.staticSlots.has(slot)) continue;
      this.kill(slot, {
        code: "dangling-pointer",
        message: `'${name}' no longer exists: its scope ended (dangling pointer, undefined behavior)`,
      });
    }
  }

  private kill(slot: Slot, reason: { code: string; message: string }): void {
    this.dead.set(slot, reason);
    for (const item of slot.items ?? []) this.kill(item, reason);
    for (const field of slot.fields?.values() ?? []) this.kill(field, reason);
  }

  private live(slot: Slot, at: At): void {
    const reason = this.dead.get(slot);
    if (reason) this.fail(reason.code, reason.message, at);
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
        this.step(s);
        for (const d of s.decls) this.declareVar(d, this.scope(), false);
        return undefined;
      case "expr":
        this.step(s);
        this.eval(s.expr);
        return undefined;
      case "if":
        if (this.branch(this.step(s, "branch"), s.cond)) return this.exec(s.then);
        return s.otherwise ? this.exec(s.otherwise) : undefined;
      case "while":
        for (;;) {
          if (!this.branch(this.step(s, "loop"), s.cond)) return undefined;
          const flow = this.exec(s.body);
          if (flow === "break") return undefined;
          if (flow && flow !== "continue") return flow;
        }
      case "doWhile":
        for (;;) {
          const flow = this.exec(s.body);
          if (flow === "break") return undefined;
          if (flow && flow !== "continue") return flow;
          const step = this.step({ line: s.condLine, col: s.condCol }, "loop");
          if (!this.branch(step, s.cond)) return undefined;
        }
      case "for":
        return this.withScope(() => {
          if (s.init?.kind === "decl")
            for (const d of s.init.decls) this.declareVar(d, this.scope(), false);
          else if (s.init?.kind === "expr") this.eval(s.init.expr);
          for (;;) {
            if (!this.branch(this.step(s, "loop"), s.cond)) return undefined;
            const flow = this.exec(s.body);
            if (flow === "break") return undefined;
            if (flow && flow !== "continue") return flow;
            if (s.update) this.eval(s.update);
          }
        });
      case "switch": {
        const step = this.step(s, "branch");
        const value = this.integer(this.eval(s.expr), s.expr);
        let start = s.body.findIndex(
          (c) => c.kind === "case" && this.integer(this.eval(c.value), c.value) === value,
        );
        if (start < 0) start = s.body.findIndex((c) => c.kind === "default");
        step.branch =
          start < 0
            ? -1
            : s.body.slice(0, start).filter((c) => c.kind === "case" || c.kind === "default").length;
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
        this.step(s);
        return s.kind;
      case "return":
        (this.frames.at(-1) as Frame).returnStep = this.step(s, "return");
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

  /** The variable a name refers to here, or undefined when it names a function or nothing. */
  private findVar(name: string): Slot | undefined {
    for (const scope of [...(this.frames.at(-1)?.scopes ?? [])].reverse()) {
      const slot = scope.get(name);
      if (slot) return slot;
    }
    return this.globals.get(name);
  }

  /** A function as an object a pointer can address (`cb = onPress;`, `&onPress`). */
  private functionSlot(fn: FunctionDef): Slot {
    let slot = this.functionSlots.get(fn.name);
    if (!slot) {
      const type: FunctionType = {
        kind: "fn",
        ret: fn.returnType,
        params: fn.params.map((p) => p.type),
      };
      slot = makeSlot(type, fn.name, true, true);
      this.functionSlots.set(fn.name, slot);
    }
    return slot;
  }

  private rvalue(slot: Slot, at: At): Value {
    this.live(slot, at);
    const { type } = slot;
    if (type.kind === "string") return { k: "strval", type, value: slot.str ?? "" };
    if (type.kind === "object") return { k: "agg", type, slot };
    if (type.kind === "array" || type.kind === "struct") return { k: "agg", type, slot };
    if (type.kind === "fn")
      return { k: "ptr", type: { kind: "pointer", to: type }, base: slot, index: null };
    if (type.kind === "pointer") {
      if (!slot.ref && !slot.init)
        this.fail("uninitialized", `pointer '${slot.label}' is used uninitialized`, at);
      return { k: "ptr", type, base: slot.ref?.base ?? null, index: slot.ref?.index ?? null };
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
    if (e.kind === "unary" && e.op === "*") return this.deref(this.eval(e.operand), e);
    if (e.kind === "index") {
      const target = this.decay(this.eval(e.target));
      if (target.k !== "ptr")
        return this.fail("not-array", "subscripted value is neither array nor pointer", e);
      const index = this.integer(this.eval(e.index), e.index);
      // p[i] is *(p + i) (C11 6.5.2.1p2); a pointer to a single object counts as an array of one.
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

  /** The object `*p` names; NULL, one-past-the-end and freed or out-of-scope targets abort. */
  private deref(v: Value, at: At): { base: Slot; index: number | null } {
    const p = this.decay(v);
    if (p.k !== "ptr")
      return this.fail(
        "not-pointer",
        "invalid type argument of unary '*' (have a non-pointer)",
        at,
      );
    if (!p.base)
      return this.fail(
        "null-dereference",
        "dereferencing a NULL pointer (undefined behavior; the real board crashes with a LoadProhibited panic)",
        at,
      );
    this.live(p.base, at);
    if (!p.base.items && p.index !== null)
      this.fail(
        "array-bounds",
        `the pointer one past '${p.base.label}' cannot be dereferenced (undefined behavior)`,
        at,
      );
    const length = p.base.items?.length ?? 0;
    if (p.index !== null && (p.index < 0 || p.index >= length)) {
      this.fail(
        "array-bounds",
        `pointer to '${p.base.label}[${p.index}]' is past the end (valid indexes 0 to ${length - 1}; undefined behavior)`,
        at,
      );
    }
    return { base: p.base, index: p.index };
  }

  /** The objects from p to the end of its array; a single object counts as an array of one. */
  private cells(p: Ptr): Slot[] {
    if (!p.base) return [];
    if (p.base.items) return p.base.items.slice(p.index ?? 0);
    return p.index ? [] : [p.base];
  }

  /** Arrays used as values decay to a pointer to their first element (C11 6.3.2.1p3). */
  private decay(v: Value): Value {
    if (v.k !== "agg" || v.type.kind !== "array") return v;
    return { k: "ptr", type: { kind: "pointer", to: v.type.of }, base: v.slot, index: 0 };
  }

  /** p + k in elements of the array p points into; only 0 to one past the end may be formed. */
  private ptrAdd(p: Ptr, k: number, at: At): Ptr {
    if (k === 0) return p;
    if (!p.base)
      return this.fail("null-dereference", "arithmetic on a NULL pointer (undefined behavior)", at);
    if (p.base.type.kind === "fn")
      return this.fail("invalid-operands", "arithmetic on a function pointer is not C", at);
    if (p.base.items && p.index === null)
      return this.fail(
        "pointer-arithmetic",
        `'&${p.base.label}' points at the whole array, which the tracer cannot step; use ${p.base.label} + i`,
        at,
      );
    // A single object is an array of one (C11 6.5.6p7): &x + 1 is its one-past pointer.
    const scalar = !p.base.items;
    const length = p.base.items?.length ?? 1;
    const index = (p.index ?? 0) + k;
    if (index < 0 || index > length) {
      this.fail(
        "pointer-bounds",
        `pointer arithmetic moves to element ${index} of '${p.base.label}' (valid 0 to ${length}, where ${length} is one past the end; undefined behavior)`,
        at,
      );
    }
    return { ...p, index: scalar && index === 0 ? null : index };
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
    this.live(slot, at);
    if (slot.isConst && !initializing)
      this.fail("read-only", `assignment of read-only variable '${slot.label}'`, at);
    const { type } = slot;
    if (type.kind === "object") {
      slot.init = true;
      return;
    }
    if (type.kind === "string") {
      if (v.k === "strval") slot.str = v.value;
      else if (v.k === "agg" || v.k === "ptr") slot.str = decodeBytes(this.cString(v, at, "String"));
      else if (v.k === "num") slot.str = String(v.n);
      slot.init = true;
      return;
    }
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
      const p = this.toPointer(v, type, at);
      slot.ref = p.base ? { base: p.base, index: p.index } : null;
      slot.init = true;
      return;
    }
    if (type.kind === "bool" && v.k === "ptr") {
      slot.n = Number(v.base !== null);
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

  /**
   * Converts a value to pointer type `to` as assignment, initialization, argument passing and casts
   * do: 0 becomes NULL, an untyped heap block takes the pointee type, other integers are rejected.
   */
  private toPointer(v: Value, to: CType, at: At): Ptr {
    const target = to.kind === "pointer" ? to.to : T.void;
    if (v.k === "num") {
      if (v.n === 0 && v.type.kind !== "float")
        return { k: "ptr", type: to, base: null, index: null };
      return this.fail(
        "int-conversion",
        `assignment to '${typeName(to)}' from '${typeName(v.type)}' makes a pointer from an integer (only 0 or NULL converts)`,
        at,
      );
    }
    const p = this.decay(v);
    if (p.k !== "ptr")
      return this.fail(
        "incompatible",
        `incompatible types when assigning to '${typeName(to)}'`,
        at,
      );
    const from = p.type.kind === "pointer" ? p.type.to : T.void;
    const block = p.base ? this.heap.get(p.base) : undefined;
    if (block && !block.typed && target.kind !== "void" && p.base)
      this.typeBlock(p.base, block, target, at);
    else if (
      from.kind !== "void" &&
      target.kind !== "void" &&
      typeName(from) !== typeName(target)
    ) {
      this.warn(
        "incompatible-pointer-types",
        `'${typeName(p.type)}' stored into '${typeName(to)}': the pointed-to types differ (the tracer keeps reading the object as '${typeName(from)}')`,
        at,
      );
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
          this.store(slot, this.ptrAdd(current, e.op === "++" ? 1 : -1, e), e);
          return e.prefix ? this.rvalue(slot, e) : current;
        }
        const old = this.num(current, e, e.op);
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
        if (e.type.kind === "pointer") return this.toPointer(v, e.type, e);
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
    // &*p is p and &a[i] is a + i: neither dereferences, so one past the end is fine (C11 6.5.3.2p3).
    if (e.op === "&" && e.operand.kind === "unary" && e.operand.op === "*")
      return this.decay(this.eval(e.operand.operand));
    if (e.op === "&" && e.operand.kind === "index") {
      const target = this.decay(this.eval(e.operand.target));
      if (target.k === "ptr" && target.base?.items) {
        const offset = this.integer(this.eval(e.operand.index), e.operand.index);
        return this.ptrAdd(target, offset, e);
      }
    }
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
    const operand = this.decay(this.eval(e.operand));
    if (e.op === "!" && operand.k === "ptr")
      return { k: "num", type: T.int, n: Number(!operand.base) };
    const v = this.num(operand, e, e.op);
    if (e.op === "!") return { k: "num", type: T.int, n: Number(v.n === 0) };
    const type = promote(v.type);
    if (e.op === "+") return { k: "num", type, n: convert(v.n, type) };
    if (e.op === "-") return this.arithmetic("-", { k: "num", type, n: 0 }, v, e);
    if (type.kind !== "int")
      this.fail("invalid-operands", "wrong type argument to bit-complement", e);
    return { k: "num", type, n: convert(~v.n, type) };
  }

  private binary(op: string, a: Value, b: Value, at: At): Value {
    if (
      this.options.profile === "arduino-esp32" &&
      (a.k === "strval" || b.k === "strval")
    ) {
      const toText = (v: Value): string =>
        v.k === "strval"
          ? v.value
          : v.k === "ptr" || v.k === "agg"
            ? decodeBytes(this.cString(v, at, "String"))
            : v.k === "num"
              ? String(v.n)
              : "";
      const ls = toText(a);
      const rs = toText(b);
      if (op === "+") return { k: "strval", type: T.arduinoString, value: ls + rs };
      if (op === "==") return { k: "num", type: T.bool, n: Number(ls === rs) };
      if (op === "!=") return { k: "num", type: T.bool, n: Number(ls !== rs) };
    }
    const pa = this.decay(a);
    const pb = this.decay(b);
    if (pa.k === "ptr" || pb.k === "ptr") return this.pointerBinary(op, pa, pb, at);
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

  /** p ± k, k + p, p - q and comparisons; relational order needs both pointers in one array. */
  private pointerBinary(op: string, a: Value, b: Value, at: At): Value {
    const bad = (): never =>
      this.fail("invalid-operands", `invalid operands to binary '${op}' with a pointer`, at);
    if (a.k === "ptr" && b.k === "num" && (op === "+" || op === "-"))
      return this.ptrAdd(a, op === "+" ? this.integer(b, at) : -this.integer(b, at), at);
    if (a.k === "num" && b.k === "ptr" && op === "+")
      return this.ptrAdd(b, this.integer(a, at), at);
    const nullConstant = (v: Value) => v.k === "num" && v.n === 0 && v.type.kind !== "float";
    const p =
      a.k === "ptr"
        ? a
        : nullConstant(a)
          ? ({ k: "ptr", type: VOID_PTR, base: null, index: null } as Ptr)
          : bad();
    const q =
      b.k === "ptr"
        ? b
        : nullConstant(b)
          ? ({ k: "ptr", type: VOID_PTR, base: null, index: null } as Ptr)
          : bad();
    const same = p.base === q.base;
    const offset = (r: Ptr) => r.index ?? 0;
    if (op === "==" || op === "!=")
      return {
        k: "num",
        type: T.int,
        n: Number((same && offset(p) === offset(q)) === (op === "==")),
      };
    if (!["-", "<", "<=", ">", ">="].includes(op)) return bad();
    if (!same || !p.base)
      this.fail(
        "pointer-compare",
        `'${op}' on pointers into different objects is undefined behavior (both must point into one array)`,
        at,
      );
    const d = offset(p) - offset(q);
    if (op === "-") return { k: "num", type: T.int, n: d };
    const test = op === "<" ? d < 0 : op === "<=" ? d <= 0 : op === ">" ? d > 0 : d >= 0;
    return { k: "num", type: T.int, n: Number(test) };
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
      case "unary": {
        if (e.op === "&") return { kind: "pointer", to: this.staticType(e.operand) };
        if (e.op === "!") return T.int;
        const t = this.staticType(e.operand);
        if (e.op !== "*") return promote(t);
        return t.kind === "pointer" || t.kind === "array"
          ? t.kind === "pointer"
            ? t.to
            : t.of
          : this.fail("not-pointer", "invalid type argument of unary '*' (have a non-pointer)", e);
      }
      case "update":
        return this.staticType(e.operand);
      case "binary": {
        if (["==", "!=", "<", "<=", ">", ">=", "&&", "||"].includes(e.op)) return T.int;
        const l = this.staticType(e.left);
        if (e.op === "<<" || e.op === ">>") return promote(l);
        const r = this.staticType(e.right);
        const pointerTo = (t: CType): CType | undefined =>
          t.kind === "pointer" ? t : t.kind === "array" ? { kind: "pointer", to: t.of } : undefined;
        if (pointerTo(l) && pointerTo(r)) return T.int;
        const p = pointerTo(l) ?? pointerTo(r);
        return p ?? usualArithmetic(l, r);
      }
      case "assign":
        return this.staticType(e.target);
      case "ternary": {
        const t = this.staticType(e.then);
        const o = this.staticType(e.otherwise);
        return isArithmetic(t) && isArithmetic(o) ? usualArithmetic(t, o) : t;
      }
      case "call": {
        if (e.callee === "constrain" && !this.program.functions.has("constrain")) {
          const [x, lo, hi] = e.args.map((a) => this.staticType(a));
          return usualArithmetic(usualArithmetic(x ?? T.long, lo ?? T.long), hi ?? T.long);
        }
        const fnType = this.calleeType(e);
        if (fnType) return fnType.ret;
        const [objName = "", method = ""] = e.callee.split(".");
        const objSlot = this.findVar(objName);
        if (objSlot?.type.kind === "object")
          return NET_OBJECT_METHODS[objSlot.type.name]?.[method] ?? T.int;
        if (objSlot?.type.kind === "string" && this.options.profile === "arduino-esp32")
          return STRING_METHODS[method] ?? T.int;
        return (
          this.program.functions.get(e.callee)?.returnType ??
          BUILTINS[this.options.profile][e.callee] ??
          (this.program.lcds.has(objName) ? LCD_METHODS[method] : undefined) ??
          T.int
        );
      }
    }
  }

  /** The function type behind a call through a function pointer variable or expression. */
  private calleeType(e: Extract<Expr, { kind: "call" }>): FunctionType | undefined {
    const viaVariable = !e.target && this.findVar(e.callee);
    const viaExpression =
      e.target && (e.callee === "" || this.findVar(e.callee.split(".")[0] ?? ""));
    if (!viaVariable && !viaExpression) return undefined;
    let t = this.staticType(
      e.target ?? { kind: "ident", name: e.callee, line: e.line, col: e.col },
    );
    if (t.kind === "pointer") t = t.to;
    return t.kind === "fn" ? t : undefined;
  }

  // ── calls ──────────────────────────────────────────────────────────────────

  private netHost(): NetHost {
    return {
      clockMs: () => this.clockMs,
      stepIndex: () => Math.max(0, this.result.steps.length - 1),
      warn: (code, message, at) => this.warn(code, message, at),
      pushHardwareEvent: (event) => this.events.push(event),
      cStringOf: (v, at, fn) => decodeBytes(this.cString(v, at, fn)),
      integerOf: (v, at) => this.integer(v ?? VOID, at),
      numberOf: (v, at, fn) => this.num(v ?? VOID, at, fn).n,
      callByName: (name, args, at) => {
        const fn = this.program.functions.get(name);
        if (fn?.body) return this.callUser(fn, args, at);
        return VOID;
      },
      callPointer: (v, args, at) => {
        if (v?.k !== "ptr" || !v.base) return;
        const fn = this.program.functions.get(v.base.label);
        if (fn?.body) this.callUser(fn, args, at);
      },
      driveDigitalPin: (pin, level) => {
        const state = this.pins.get(pin);
        this.pins.set(pin, { mode: state?.mode ?? "OUTPUT", level });
        this.result.pinCommands.push({
          op: "pinMode",
          pin,
          mode: "OUTPUT",
          atMs: this.clockMs,
          step: Math.max(0, this.result.steps.length - 1),
        });
        this.result.pinCommands.push({
          op: "digitalWrite",
          pin,
          level,
          atMs: this.clockMs,
          step: Math.max(0, this.result.steps.length - 1),
        });
      },
      driveAnalogPin: (pin, duty10) => {
        this.attachPwm(pin, NU_PWM.frequency, NU_PWM.resolutionBits, { line: 0, col: 0 });
        this.events.push({ device: "ledc", op: "write", pin, duty: duty10, ...this.when() });
      },
      blynkHandler: (vpin) => {
        const name = this.program.blynkHandlers.get(vpin);
        return name ? this.program.functions.get(name) : undefined;
      },
      readBytesLen: (v) => {
        if (!v) return 0;
        if (v.k === "agg") return sizeOf(v.type);
        if (v.k === "ptr" && v.base) return sizeOf(v.base.type);
        return 0;
      },
      makeTxInfo: () => {
        const slot = makeSlot({ kind: "array", of: T.uint8, length: 6 }, "tx_info", true, true);
        return { k: "ptr", type: VOID_PTR, base: slot, index: 0 };
      },
    };
  }

  private stringMethod(slot: Slot, method: string, e: At): Value {
    const value = slot.str ?? "";
    if (method === "length") return { k: "num", type: T.uint, n: value.length };
    if (method === "toInt") return { k: "num", type: T.long, n: Math.trunc(Number.parseInt(value, 10) || 0) };
    if (method === "toFloat") return { k: "num", type: T.float, n: Math.fround(Number.parseFloat(value) || 0) };
    if (method === "c_str") {
      const bytes = toBytes(value);
      const buf = makeSlot({ kind: "array", of: T.char, length: bytes.length + 1 }, "c_str", true, true);
      buf.items?.forEach((cell, i) => {
        cell.n = convert(bytes.charCodeAt(i) || 0, T.char);
        cell.init = true;
      });
      return { k: "ptr", type: { kind: "pointer", to: T.char }, base: buf, index: 0 };
    }
    return this.fail("no-member", `'class String' has no member named '${method}'`, e);
  }

  private call(e: Extract<Expr, { kind: "call" }>): Value {
    const [objName = "", method = ""] = e.callee.split(".");
    const objSlot = objName && method ? this.findVar(objName) : undefined;
    if (objSlot?.type.kind === "object") {
      return this.network.callMethod(
        objName,
        objSlot.type.name,
        method,
        e.args.map((a) => this.eval(a)),
        e,
        this.netHost(),
      );
    }
    if (objSlot?.type.kind === "string" && this.options.profile === "arduino-esp32") {
      return this.stringMethod(objSlot, method, e);
    }
    const fn = this.pointedFunction(e) ?? this.program.functions.get(e.callee);
    if (fn)
      return this.callUser(
        fn,
        e.args.map((a) => this.eval(a)),
        e,
      );
    return this.builtin(e);
  }

  /** The function a call through a function pointer reaches (`cb(x)`, `(*cb)(x)`, `ops[i](a, b)`). */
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
      return this.fail(
        "null-dereference",
        "calling a NULL function pointer (undefined behavior; the real board crashes)",
        e,
      );
    const fn = this.program.functions.get(p.base.label) as FunctionDef;
    if (e.args.length !== fn.params.length) {
      this.fail(
        "argument-count",
        `too ${e.args.length < fn.params.length ? "few" : "many"} arguments to function '${fn.name}' through a pointer (expected ${fn.params.length}, got ${e.args.length})`,
        e,
      );
    }
    return fn;
  }

  private callUser(fn: FunctionDef, args: Value[], at: At, entry: "call" | "isr" = "call"): Value {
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
    const frame: Frame = { fn: fn.name, line: fn.line, scopes: [params] };
    this.frames.push(frame);
    const outer = this.entering;
    this.entering = entry;
    let flow: Flow;
    try {
      flow = this.execBlock(fn.body);
    } finally {
      // An empty body took no step, so its mark must not land on the caller's next one.
      this.entering = outer;
      this.endScope(this.frames.pop()?.scopes[0]);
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
    if (frame.returnStep) frame.returnStep.returns = snapshotSlot("", result).value;
    return this.rvalue(result, at);
  }

  private builtin(e: Extract<Expr, { kind: "call" }>): Value {
    const args = () => e.args.map((a) => this.eval(a));
    const int = (n: number): Value => ({ k: "num", type: T.int, n });
    const bool = (ok: boolean): Value => ({ k: "num", type: T.bool, n: Number(ok) });
    const double = (n: number): Value => ({ k: "num", type: T.double, n });
    const number = (v: Value | undefined) => this.num(v ?? VOID, e, e.callee).n;
    switch (e.callee) {
      case "getch": {
        // getch() exists only in NU 303203 Compat on standard-c, whatever names the program declares.
        if (this.options.profile !== "standard-c" || !this.options.nuCompat)
          return this.fail("implicit-declaration", STRICT_REJECT.getch, e);
        // conio getch(): the next key without echo; at end of input 0, so a trailing getch() ends cleanly.
        const queue = this.options.live ? this.keys : this.stdin;
        const before = queue.pos;
        const ended = before >= queue.text.length;
        if (ended && this.options.live) throw new InputWait("key");
        const c = ended ? 0 : queue.text.charCodeAt(queue.pos++);
        this.recordStdin("getch", before, e, queue);
        return int(c);
      }
      case "exit":
        throw new ProgramExit(convert(this.integer(args()[0] ?? VOID, e), T.int), e);
      case "abs": {
        const [v] = args();
        if (v?.k === "num" && v.type.kind === "float" && this.options.profile === "arduino-esp32")
          return { k: "num", type: v.type, n: Math.abs(v.n) };
        const n = convert(number(v), T.int);
        if (n === -(2 ** 31))
          this.warn(
            "signed-overflow",
            "abs(INT_MIN) does not fit in 'int' (undefined behavior)",
            e,
          );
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
        return this.allocate(convert(number(args()[0]), T.sizeT), false, e);
      case "calloc": {
        const [count, size] = args().map((v) => convert(number(v), T.sizeT));
        // count × size is exact here, so an overflowing request fails like a full heap (C11 7.22.3.2).
        return this.allocate((count ?? 0) * (size ?? 0), true, e);
      }
      case "free":
        this.release(args()[0], e);
        return VOID;
      case "strlen":
        return { k: "num", type: T.sizeT, n: this.cString(args()[0], e, "strlen").length };
      case "strcmp": {
        const [a, b] = args();
        const x = this.cString(a, e, "strcmp");
        const y = this.cString(b, e, "strcmp");
        let k = 0;
        while (k < x.length && x[k] === y[k]) k++;
        return int((x.charCodeAt(k) || 0) - (y.charCodeAt(k) || 0));
      }
      case "strcpy":
      case "strcat": {
        const [dst, src] = args();
        const text = this.cString(src, e, e.callee);
        const at = e.callee === "strcat" ? this.cString(dst, e, "strcat").length : 0;
        return this.writeChars(dst, at, `${text}\0`, e);
      }
      case "strncpy": {
        const [dst, src, count] = args();
        const n = convert(number(count), T.sizeT);
        // The destination must hold all n bytes before anything is read or padded.
        const { p, cells } = this.destination(dst, e);
        this.checkRoom(p, n, cells.length, e);
        // strncpy reads at most n bytes and pads the rest with '\0'; it adds no '\0' when src is longer.
        const text = this.cString(src, e, "strncpy", n);
        return this.writeChars(dst, 0, text.padEnd(n, "\0"), e);
      }
      case "memset": {
        const [dst, value, count] = args();
        const byte = number(value) & 0xff;
        const n = convert(number(count), T.sizeT);
        this.writeBytes(this.region(dst, n, e, "memset"), new Array<number>(n).fill(byte), e);
        return this.decay(dst ?? VOID);
      }
      case "memcpy": {
        const [dst, src, count] = args();
        const n = convert(number(count), T.sizeT);
        const from = this.region(src, n, e, "memcpy");
        this.writeBytes(this.region(dst, n, e, "memcpy"), this.readBytes(from, n), e, from);
        return this.decay(dst ?? VOID);
      }
      case "printf": {
        const [fmt, ...rest] = args();
        const bytes = formatPrintf(
          this.formatString(fmt, e),
          rest,
          (code, message) => this.warn(code, message, e),
          (ptr, limit) => this.cString(ptr, e, "printf", limit),
        );
        this.emit(bytes, e);
        // printf returns the bytes written; the output is a byte string, so Thai text counts 3 per letter.
        return int(bytes.length);
      }
      case "scanf":
        return int(this.scanf(e));
      case "getchar": {
        const before = this.stdin.pos;
        const c = this.stdinEnded() ? -1 : this.stdin.text.charCodeAt(this.stdin.pos++);
        this.recordStdin("getchar", before, e);
        return int(c);
      }
      case "fgets": {
        const [bufVal, sizeVal, streamVal] = args();
        if (
          streamVal?.k !== "ptr" ||
          streamVal.base !== this.stdinStreamSlot
        ) {
          return this.fail("fgets-stream", "fgets() only supports 'stdin' in the Tier A tracer", e);
        }
        const size = this.integer(sizeVal ?? VOID, e);
        const nullPtr: Value = { k: "ptr", type: { kind: "pointer", to: T.char }, base: null, index: null };
        if (size <= 0) return nullPtr;
        const { p, cells } = this.destination(bufVal, e);
        if (size > cells.length) {
          this.fail(
            "buffer-overflow",
            `fgets() size ${size} exceeds capacity ${cells.length} of '${p.base?.label}'`,
            e,
          );
        }
        if (size === 1) {
          this.writeChars(bufVal, 0, "\0", e);
          return p;
        }
        const before = this.stdin.pos;
        if (this.stdinEnded()) {
          this.recordStdin("fgets", before, e);
          return nullPtr;
        }
        let chunk = "";
        while (chunk.length < size - 1) {
          if (this.stdin.pos >= this.stdin.text.length) {
            if (this.options.live && !this.options.live.eof) throw new InputWait("line");
            break;
          }
          const ch = this.stdin.text[this.stdin.pos++] ?? "";
          chunk += ch;
          if (ch === "\n") break;
        }
        this.writeChars(bufVal, 0, `${chunk}\0`, e);
        this.recordStdin("fgets", before, e);
        return p;
      }
      case "randomSeed": {
        const [seedVal] = args();
        this.prngState = convert(number(seedVal), T.uint) >>> 0 || 1;
        return VOID;
      }
      case "random": {
        const vals = args();
        if (vals.length < 1 || vals.length > 2)
          return this.fail("argument-count", "random() takes 1 or 2 arguments (max) or (min, max)", e);
        const min = vals.length === 2 ? this.integer(vals[0] ?? VOID, e) : 0;
        const max = this.integer((vals.length === 2 ? vals[1] : vals[0]) ?? VOID, e);
        if (min >= max) return { k: "num", type: T.long, n: min };
        this.prngState = (Math.imul(this.prngState, 1664525) + 1013904223) >>> 0;
        return { k: "num", type: T.long, n: min + (this.prngState % (max - min)) };
      }
      case "String": {
        const [v] = args();
        if (!v || v.k === "void") return { k: "strval", type: T.arduinoString, value: "" };
        if (v.k === "strval") return v;
        if (v.k === "num") {
          const text = v.type.kind === "float" ? String(Number.parseFloat(v.n.toPrecision(6))) : String(v.n);
          return { k: "strval", type: T.arduinoString, value: text };
        }
        return { k: "strval", type: T.arduinoString, value: decodeBytes(this.cString(v, e, "String")) };
      }
      case "pinMode": {
        const [pinValue, modeValue] = args();
        const pin = this.pin(pinValue, e);
        const mode =
          PIN_MODES[this.integer(modeValue ?? VOID, e)] ??
          this.fail("pin-mode", "unsupported pin mode (use INPUT, OUTPUT or INPUT_PULLUP)", e);
        const latched = this.siliconMode(pin, mode, e);
        if (latched) this.pins.set(pin, { mode: latched, level: "LOW" });
        this.analogWritePins.delete(pin);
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
        this.advance(convert(ms, T.ulong));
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
          text = formatPrintf(
            this.formatString(fmt, e),
            rest,
            (code, message) => this.warn(code, message, e),
            (ptr, limit) => this.cString(ptr, e, e.callee, limit),
          );
        } else {
          const option = values[1]?.k === "num" ? values[1].n : undefined;
          text = values[0]
            ? arduinoPrint(
                values[0],
                option,
                (code, message) => this.warn(code, message, e),
                (ptr) => this.cString(ptr, e, e.callee),
              )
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
      case "Serial.available":
      case "Serial.read": {
        const q = this.serialIn;
        if (!this.serialBegun)
          this.warn(
            "serial-not-begun",
            "Serial used before Serial.begin(): the real board receives nothing",
            e,
          );
        if (e.callee === "Serial.available")
          return int(this.serialBegun ? q.text.length - q.pos : 0);
        return int(this.serialBegun && q.pos < q.text.length ? q.text.charCodeAt(q.pos++) : -1);
      }
      case "ledcAttach": {
        const [pinValue, freqValue, bitsValue] = args();
        const pin = this.pin(pinValue, e);
        const frequency = this.integer(freqValue ?? VOID, e);
        const resolutionBits = this.integer(bitsValue ?? VOID, e);
        return bool(this.attachPwm(pin, frequency, resolutionBits, e));
      }
      case "analogWrite": {
        if (!this.options.nuCompat) return this.fail("analog-write", STRICT_REJECT.analogWrite, e);
        const [pinValue, dutyValue] = args();
        const pin = this.pin(pinValue, e);
        const value = this.integer(dutyValue ?? VOID, e);
        this.teach("nu-compat-analog-write", NU_COMPAT.analogWrite, e);
        const duty = Math.min(NU_PWM.maxDuty, Math.max(0, value));
        if (duty !== value)
          this.warn(
            "nu-compat-pwm-range",
            `analogWrite(${pin}, ${value}) is outside 0 to ${NU_PWM.maxDuty}, so the duty is clamped to ${duty}`,
            e,
          );
        if (!this.analogWritePins.has(pin)) {
          if (!this.attachPwm(pin, NU_PWM.frequency, NU_PWM.resolutionBits, e)) return VOID;
          this.analogWritePins.add(pin);
        }
        this.events.push({ device: "ledc", op: "write", pin, duty, ...this.when() });
        return VOID;
      }
      case "ledcWrite": {
        const [pinValue, dutyValue] = args();
        const pin = this.pin(pinValue, e);
        const duty = convert(this.integer(dutyValue ?? VOID, e), T.uint);
        const bits = this.ledc.get(pin);
        if (bits === undefined) {
          this.warn(
            "ledc-not-attached",
            `ledcWrite(${pin}, ...) before ledcAttach(${pin}, frequency, resolution): core 3.x returns false and the pin stays idle`,
            e,
          );
          return bool(false);
        }
        if (duty > 2 ** bits)
          this.warn(
            "ledc-duty",
            `duty ${duty} is above ${2 ** bits}, the full scale of ${bits}-bit PWM`,
            e,
          );
        this.events.push({ device: "ledc", op: "write", pin, duty, ...this.when() });
        return bool(true);
      }
      case "analogRead": {
        const pin = this.pin(args()[0], e);
        const u16 = (n: number): Value => ({ k: "num", type: T.uint16, n });
        this.events.push({ device: "adc", op: "read", pin, ...this.when() });
        if (this.network.wifiActive && ADC2_PINS.includes(pin)) {
          this.warn(
            "adc2-wifi-conflict",
            `analogRead() on GPIO ${pin} (ADC2) conflicts with active Wi-Fi radio: move the sensor to ADC1 (GPIO 32 to 39, e.g. GPIO 34)`,
            e,
          );
          return u16(0);
        }
        if (!ADC_PINS.includes(pin)) {
          this.warn(
            "not-adc-pin",
            `GPIO ${pin} has no ADC channel, so analogRead returns 0 (use ADC1 on GPIO 32 to 39, e.g. GPIO 34)`,
            e,
          );
          return u16(0);
        }
        const nuA0 = this.options.nuCompat && pin === NU_A0_GPIO;
        if (nuA0) this.teach("nu-compat-adc10", NU_COMPAT.adc10, e);
        const raw = this.options.hardware.analogLevels?.[pin];
        if (raw === undefined) {
          this.warn(
            "floating-adc",
            `nothing drives GPIO ${pin}: a floating ADC pin reads noise on the real board (the tracer returns 0)`,
            e,
          );
          return u16(0);
        }
        const level = Number.isFinite(raw) ? Math.min(4095, Math.max(0, Math.round(raw))) : 0;
        return u16(nuA0 ? Math.round((level * 1023) / 4095) : level);
      }
      case "map": {
        // Arduino-ESP32 core 3.x WMath.cpp: integer math in long, and -1 when the input range is empty.
        const [x, inMin, inMax, outMin, outMax] = args().map(
          (v): Extract<Value, { k: "num" }> => ({
            k: "num",
            type: T.long,
            n: convert(number(v), T.long),
          }),
        );
        if (!x || !inMin || !inMax || !outMin || !outMax)
          return this.fail("argument-count", "map() takes 5 arguments", e);
        const run = this.arithmetic("-", inMax, inMin, e) as Extract<Value, { k: "num" }>;
        if (run.n === 0) {
          this.warn(
            "map-range",
            "map() input range is empty (in_min == in_max), so it returns -1",
            e,
          );
          return { k: "num", type: T.long, n: -1 };
        }
        const rise = this.arithmetic("-", outMax, outMin, e) as Extract<Value, { k: "num" }>;
        const delta = this.arithmetic("-", x, inMin, e) as Extract<Value, { k: "num" }>;
        const scaled = this.arithmetic("*", delta, rise, e) as Extract<Value, { k: "num" }>;
        return this.arithmetic(
          "+",
          this.arithmetic("/", scaled, run, e) as Extract<Value, { k: "num" }>,
          outMin,
          e,
        );
      }
      case "constrain": {
        // Arduino.h defines constrain as a macro, so the result keeps the arguments' common type.
        const [x, low, high] = args().map((v) => this.num(v, e, "constrain"));
        if (!x || !low || !high)
          return this.fail("argument-count", "constrain() takes 3 arguments", e);
        const type = usualArithmetic(usualArithmetic(x.type, low.type), high.type);
        const pick = x.n < low.n ? low : x.n > high.n ? high : x;
        return { k: "num", type, n: convert(pick.n, type) };
      }
      case "digitalPinToInterrupt":
        return int(this.pin(args()[0], e));
      case "attachInterrupt": {
        const [pinValue, handlerValue, modeValue] = args();
        const pin = this.pin(pinValue, e);
        const handler = this.decay(handlerValue ?? VOID);
        if (handler.k !== "ptr" || handler.base?.type.kind !== "fn")
          return this.fail(
            "interrupt-handler",
            "attachInterrupt needs a function as its handler, e.g. attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING)",
            e,
          );
        const isr = handler.base.type;
        if (isr.ret.kind !== "void" || isr.params.length > 0)
          return this.fail(
            "interrupt-handler",
            `an interrupt handler must be 'void ${handler.base.label}(void)': the core calls it with no arguments and drops any result (this one is '${typeName(isr)}')`,
            e,
          );
        const mode =
          INTERRUPT_MODES[this.integer(modeValue ?? VOID, e)] ??
          this.fail(
            "interrupt-mode",
            "the interrupt mode must be RISING, FALLING, CHANGE, ONLOW or ONHIGH",
            e,
          );
        this.interrupts.set(pin, {
          handler: this.program.functions.get(handler.base.label) as FunctionDef,
          mode,
        });
        this.events.push({
          device: "interrupt",
          op: "attach",
          pin,
          handler: handler.base.label,
          mode,
          ...this.when(),
        });
        return VOID;
      }
      case "Wire.begin":
        args();
        this.events.push({ device: "wire", op: "begin", ...this.when() });
        return bool(true);
      case "Wire.beginTransmission": {
        const address = this.integer(args()[0] ?? VOID, e);
        this.wireAddress = address;
        this.events.push({ device: "wire", op: "beginTransmission", address, ...this.when() });
        return VOID;
      }
      case "Wire.write": {
        if (this.wireAddress === null)
          this.warn(
            "wire-no-transmission",
            "Wire.write() outside Wire.beginTransmission(...) ... Wire.endTransmission()",
            e,
          );
        const value = this.integer(args()[0] ?? VOID, e) & 0xff;
        this.events.push({ device: "wire", op: "write", value, ...this.when() });
        return { k: "num", type: T.sizeT, n: 1 };
      }
      case "Wire.endTransmission": {
        args();
        // Only a declared LCD backpack answers on the bus; any other address gets no ACK (status 2).
        const known = [...this.program.lcds.values()].some(
          (lcd) => lcd.address === this.wireAddress,
        );
        const status = known ? 0 : 2;
        this.wireAddress = null;
        this.events.push({ device: "wire", op: "endTransmission", status, ...this.when() });
        return { k: "num", type: T.uint8, n: status };
      }
    }
    const [object = "", method = ""] = e.callee.split(".");
    const lcd = this.program.lcds.get(object);
    if (lcd) return this.lcdCall(e, object, method, lcd);
    const netVal = this.network.callGlobal(
      e.callee,
      e.args.map((a) => this.eval(a)),
      e,
      this.netHost(),
    );
    if (netVal !== undefined) return netVal;
    return this.fail("implicit-declaration", `implicit declaration of function '${e.callee}'`, e);
  }

  /** ledcAttach(): gives the pin an LEDC channel, or warns and returns false. */
  private attachPwm(pin: number, frequency: number, resolutionBits: number, e: At): boolean {
    if (SPI_FLASH_PINS.includes(pin) || INPUT_ONLY_PINS.includes(pin)) {
      this.warn(
        "ledc-pin",
        `GPIO ${pin} has no output driver for PWM (${SPI_FLASH_PINS.includes(pin) ? "it is wired to the SPI flash" : "it is input-only"}); ledcAttach returns false`,
        e,
      );
      return false;
    }
    // The LEDC timer counts an 80 MHz APB clock, so frequency × 2^bits cannot exceed it.
    if (
      resolutionBits < 1 ||
      resolutionBits > 20 ||
      frequency <= 0 ||
      frequency * 2 ** resolutionBits > 80_000_000
    ) {
      this.warn(
        "ledc-config",
        `ledcAttach(${pin}, ${frequency}, ${resolutionBits}) cannot be configured: use 1 to 20 bits with frequency × 2^bits at most 80 MHz (e.g. 5000 Hz at 12 bits); it returns false`,
        e,
      );
      return false;
    }
    this.ledc.set(pin, resolutionBits);
    this.analogWritePins.delete(pin);
    this.events.push({
      device: "ledc",
      op: "attach",
      pin,
      frequency,
      resolutionBits,
      ...this.when(),
    });
    return true;
  }

  /** Virtual time and step of a hardware event, like PinCommand's. */
  private when(): { atMs: number; step: number } {
    return { atMs: this.clockMs, step: this.result.steps.length - 1 };
  }

  private lcdCall(
    e: Extract<Expr, { kind: "call" }>,
    name: string,
    method: string,
    lcd: LcdDevice,
  ): Value {
    const values = e.args.map((a) => this.eval(a));
    const { address } = lcd;
    switch (method) {
      case "init":
      case "begin":
        this.lcdsBegun.add(name);
        this.events.push({ device: "lcd", op: method, address, ...this.when() });
        return VOID;
      case "backlight":
      case "clear":
        this.events.push({ device: "lcd", op: method, address, ...this.when() });
        return VOID;
      case "setCursor": {
        const [column = 0, row = 0] = values.map((v) => this.integer(v, e));
        if (column < 0 || column >= lcd.columns || row < 0 || row >= lcd.rows)
          this.warn(
            "lcd-cursor",
            `setCursor(${column}, ${row}) is outside the ${lcd.columns}×${lcd.rows} display (columns 0 to ${lcd.columns - 1}, rows 0 to ${lcd.rows - 1})`,
            e,
          );
        this.events.push({ device: "lcd", op: "setCursor", address, column, row, ...this.when() });
        return VOID;
      }
      case "print": {
        const option = values[1]?.k === "num" ? values[1].n : undefined;
        const text = values[0]
          ? arduinoPrint(
              values[0],
              option,
              (code, message) => this.warn(code, message, e),
              (ptr) => this.cString(ptr, e, `${name}.print`),
            )
          : "";
        if (!this.lcdsBegun.has(name))
          this.warn(
            "lcd-not-initialized",
            `${name}.print() before ${name}.init() or ${name}.begin(): the real LCD shows nothing`,
            e,
          );
        this.events.push({
          device: "lcd",
          op: "print",
          address,
          text: decodeBytes(text),
          ...this.when(),
        });
        return { k: "num", type: T.sizeT, n: text.length };
      }
    }
    return this.fail("no-member", `'class LiquidCrystal_I2C' has no member named '${method}'`, e);
  }

  // ── heap and <string.h> ────────────────────────────────────────────────────

  private allocate(bytes: number, zeroed: boolean, at: At): Value {
    const none: Value = { k: "ptr", type: VOID_PTR, base: null, index: null };
    if (bytes === 0) {
      this.warn(
        "malloc-zero",
        "allocating 0 bytes gives a pointer you may not dereference; the tracer returns NULL",
        at,
      );
      return none;
    }
    if (this.heapBytes + bytes > MAX_HEAP_BYTES) {
      this.warn(
        "heap-exhausted",
        `allocating ${bytes} bytes would pass the ${MAX_HEAP_BYTES}-byte tracer heap, so it returns NULL (always check the result against NULL)`,
        at,
      );
      return none;
    }
    const label = `heap#${++this.heapSeq}`;
    const slot = makeSlot({ kind: "array", of: T.uchar, length: bytes }, label, zeroed);
    this.heap.set(slot, { bytes, line: at.line, zeroed, typed: false });
    this.heapBytes += bytes;
    return { k: "ptr", type: VOID_PTR, base: slot, index: 0 };
  }

  /** A heap block becomes an array of the first pointee type that claims it (int *p = malloc(...)). */
  private typeBlock(slot: Slot, block: HeapBlock, target: CType, at: At): void {
    const size = sizeOf(target);
    const count = Math.floor(block.bytes / size);
    if (count < 1)
      this.fail(
        "heap-too-small",
        `the ${block.bytes}-byte block from line ${block.line} is too small for one '${typeName(target)}' (${size} bytes)`,
        at,
      );
    if (block.bytes % size)
      this.warn(
        "heap-size",
        `${block.bytes} bytes is not a whole number of '${typeName(target)}' (${size} bytes each); ${count} fit`,
        at,
      );
    // Bytes memset/memcpy already put into the untyped block carry over into the typed elements.
    const written = (slot.items ?? []).map((cell) => (cell.init ? cell.n & 0xff : null));
    const typed = makeSlot({ kind: "array", of: target, length: count }, slot.label, block.zeroed);
    slot.type = typed.type;
    slot.items = typed.items;
    block.typed = true;
    if (written.some((byte) => byte !== null))
      this.writeBytes(this.leaves([slot]).leaves, written, at);
  }

  private release(v: Value | undefined, at: At): void {
    const p = this.decay(v ?? VOID);
    if (p.k !== "ptr") this.fail("invalid-free", "free() needs a pointer", at);
    if (!p.base) return; // free(NULL) does nothing (C11 7.22.3.3).
    const block = this.heap.get(p.base);
    if (!block) {
      const gone = this.freed.get(p.base);
      if (gone)
        this.fail(
          "double-free",
          `double free of the block allocated on line ${gone.line}, already freed on line ${gone.freedLine} (undefined behavior; the real board aborts)`,
          at,
        );
      this.fail(
        "invalid-free",
        `free() of '${p.base.label}', which malloc/calloc did not return (undefined behavior; the real board aborts)`,
        at,
      );
    }
    if ((p.index ?? 0) !== 0)
      this.fail(
        "invalid-free",
        "free() needs the exact pointer malloc returned, not one moved by pointer arithmetic",
        at,
      );
    this.heap.delete(p.base);
    this.freed.set(p.base, { line: block.line, freedLine: at.line });
    this.heapBytes -= block.bytes;
    this.kill(p.base, {
      code: "use-after-free",
      message: `'${p.base.label}' (allocated on line ${block.line}) was freed on line ${at.line} (use after free, undefined behavior)`,
    });
  }

  private reportLeaks(): void {
    const byLine = new Map<number, { bytes: number; count: number }>();
    for (const block of this.heap.values()) {
      const leak = byLine.get(block.line) ?? { bytes: 0, count: 0 };
      leak.bytes += block.bytes;
      leak.count++;
      byLine.set(block.line, leak);
    }
    for (const [line, { bytes, count }] of byLine)
      this.warn(
        "memory-leak",
        `${bytes} bytes from ${count} allocation${count > 1 ? "s" : ""} on line ${line} were never freed (memory leak)`,
        { line, col: 1 },
      );
  }

  /** The bytes of a NUL-terminated string (at most `limit`); running off the object without a '\0' aborts. */
  private cString(
    v: Value | undefined,
    at: At,
    fn: string,
    limit = Number.POSITIVE_INFINITY,
  ): string {
    if (v?.k === "strval") return toBytes(v.value).slice(0, limit);
    const p = this.decay(v ?? VOID);
    if (p.k !== "ptr") return this.fail("not-string", `${fn}() needs a char pointer or array`, at);
    if (!p.base)
      return this.fail(
        "null-dereference",
        `${fn}() was given a NULL pointer (undefined behavior)`,
        at,
      );
    this.live(p.base, at);
    const cells = this.cells(p);
    let out = "";
    for (const cell of cells) {
      if (out.length >= limit) return out;
      const byte = cell.n & 0xff;
      if (byte === 0) return out;
      out += String.fromCharCode(byte);
    }
    if (out.length >= limit) return out;
    return this.fail(
      "missing-nul",
      `'${p.base.label}' has no '\\0' before its end, so ${fn}() reads past it (undefined behavior)`,
      at,
    );
  }

  /** The char objects a destination pointer reaches; NULL, freed and out-of-scope targets abort. */
  private destination(v: Value | undefined, at: At): { p: Ptr; cells: Slot[] } {
    const p = this.decay(v ?? VOID);
    if (p.k !== "ptr" || !p.base)
      return this.fail("null-dereference", "the destination is not a valid char pointer", at);
    this.live(p.base, at);
    return { p, cells: this.cells(p) };
  }

  private checkRoom(p: Ptr, needed: number, room: number, at: At): void {
    if (needed > room)
      this.fail(
        "buffer-overflow",
        `writing ${needed} bytes (including '\\0') into '${p.base?.label}', which has room for ${room} (buffer overflow; use a bigger array or strncpy with sizeof)`,
        at,
      );
  }

  /** Writes bytes into a char array at `offset` from the pointer, refusing to overflow it. */
  private writeChars(v: Value | undefined, offset: number, bytes: string, at: At): Value {
    const { p, cells } = this.destination(v, at);
    this.checkRoom(p, offset + bytes.length, cells.length, at);
    [...bytes].forEach((ch, k) => {
      const cell = cells[offset + k] as Slot;
      if (cell.isConst) this.fail("read-only", `cannot write into read-only '${cell.label}'`, at);
      cell.n = convert(ch.charCodeAt(0), cell.type);
      cell.init = true;
    });
    return p;
  }

  /** The scalar and pointer objects covering `n` bytes from a pointer, with their byte offsets. */
  private region(
    v: Value | undefined,
    n: number,
    at: At,
    fn: string,
  ): { slot: Slot; offset: number }[] {
    const p = this.decay(v ?? VOID);
    if (p.k !== "ptr") return this.fail("not-pointer", `${fn}() needs a pointer`, at);
    if (!p.base)
      return this.fail(
        "null-dereference",
        `${fn}() was given a NULL pointer (undefined behavior)`,
        at,
      );
    this.live(p.base, at);
    const { leaves, total } = this.leaves(
      p.base.items && p.index === null ? [p.base] : this.cells(p),
    );
    if (n > total)
      this.fail(
        "buffer-overflow",
        `${fn}() touches ${n} bytes from '${p.base.label}', which has ${total} (buffer overflow; compare the length with sizeof first)`,
        at,
      );
    return leaves.filter((leaf) => leaf.offset < n);
  }

  /** The scalar and pointer objects inside `objects` laid end to end, with their byte offsets. */
  private leaves(objects: Slot[]): { leaves: { slot: Slot; offset: number }[]; total: number } {
    const leaves: { slot: Slot; offset: number }[] = [];
    let total = 0;
    const walk = (slot: Slot, offset: number) => {
      const { type } = slot;
      if (type.kind === "array")
        for (const [i, item] of (slot.items ?? []).entries())
          walk(item, offset + i * sizeOf(type.of));
      else if (type.kind === "struct")
        for (const f of type.fields) walk(slot.fields?.get(f.name) as Slot, offset + f.offset);
      else leaves.push({ slot, offset });
    };
    for (const object of objects) {
      walk(object, total);
      total += sizeOf(object.type);
    }
    return { leaves, total };
  }

  /** Object bytes of a region; null marks an indeterminate byte or a pointer's address. */
  private readBytes(leaves: { slot: Slot; offset: number }[], n: number): (number | null)[] {
    const bytes = new Array<number | null>(n).fill(null);
    for (const { slot, offset } of leaves) {
      if (!slot.init || slot.type.kind === "pointer") continue;
      encode(slot.type, slot.n).forEach((byte, k) => {
        if (offset + k < n) bytes[offset + k] = byte;
      });
    }
    return bytes;
  }

  /** Stores bytes over a region; a pointer is only copied whole from a pointer at the same offset. */
  private writeBytes(
    leaves: { slot: Slot; offset: number }[],
    bytes: (number | null)[],
    at: At,
    from: { slot: Slot; offset: number }[] = [],
  ): void {
    for (const { slot, offset } of leaves) {
      this.live(slot, at);
      if (slot.isConst) this.fail("read-only", `cannot write into read-only '${slot.label}'`, at);
      const size = sizeOf(slot.type);
      const part = bytes.slice(offset, offset + size);
      if (slot.type.kind === "pointer") {
        const source = from.find(
          (leaf) => leaf.offset === offset && leaf.slot.type.kind === "pointer",
        );
        if (source && part.length === size) copyInto(slot, source.slot);
        else if (part.length === size && part.every((b) => b === 0)) {
          slot.ref = null;
          slot.init = true;
        } else {
          slot.ref = null;
          slot.init = false;
        }
        continue;
      }
      const current = slot.init
        ? encode(slot.type, slot.n)
        : new Array<number | null>(size).fill(null);
      const merged = current.map((byte, k) => (k < part.length ? (part[k] ?? null) : byte));
      if (merged.every((b) => b !== null)) {
        slot.n = decode(slot.type, merged as number[]);
        slot.init = true;
      } else slot.init = false;
    }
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
    if ((v?.k === "agg" && v.type.kind === "array") || v?.k === "ptr")
      return this.cString(v, at, "printf");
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
    return this.externalLevels.get(pin);
  }

  /**
   * Moves the virtual clock, stopping at every pinEvents edge on the way so an attached ISR runs at the
   * edge's own time. An ISR that itself waits moves the same clock; its edges stay pending until it ends.
   */
  private advance(ms: number): void {
    const target = this.clockMs + ms;
    for (;;) {
      const event = this.pinEvents[this.nextPinEvent];
      if (!event || !(event.atMs <= target)) break;
      this.nextPinEvent++;
      this.clockMs = Math.max(this.clockMs, event.atMs);
      const mode = this.pins.get(event.pin)?.mode ?? "INPUT";
      const before = this.inputLevel(event.pin, mode);
      this.externalLevels.set(event.pin, event.level);
      const interrupt = this.interrupts.get(event.pin);
      // An OUTPUT pin reads back its own latch, so an outside level makes no edge on it.
      if (interrupt && mode !== "OUTPUT" && triggers(interrupt.mode, before, event.level)) {
        this.pendingInterrupts.add(event.pin);
        this.serviceInterrupts();
      }
    }
    this.clockMs = Math.max(this.clockMs, target);
  }

  /** Runs pending handlers one at a time: an ISR never interrupts an ISR. */
  private serviceInterrupts(): void {
    if (this.inIsr) return;
    this.inIsr = true;
    try {
      for (const pin of this.pendingInterrupts) {
        this.pendingInterrupts.delete(pin);
        const handler = this.interrupts.get(pin)?.handler;
        if (handler) this.callUser(handler, [], handler, "isr");
      }
    } finally {
      this.inIsr = false;
    }
  }

  /** INPUT_PULLUP idles HIGH (3.3 V) and reads LOW only while a button shorts it to GND. */
  private inputLevel(pin: number, mode: ArduinoPinMode): LogicLevel {
    return this.externalLevel(pin) ?? (mode === "INPUT_PULLUP" ? "HIGH" : "LOW");
  }

  // ── scanf ──────────────────────────────────────────────────────────────────

  /** Whether stdin has no byte left. A live run waits here for more, until it holds `need` bytes or was closed. */
  private stdinEnded(need = 1): boolean {
    const left = this.stdin.text.length - this.stdin.pos;
    if (left < need && this.options.live && !this.options.live.eof) throw new InputWait("line");
    return left <= 0;
  }

  private recordStdin(
    call: "scanf" | "getchar" | "getch" | "fgets",
    before: number,
    at: At,
    queue = this.stdin,
  ): void {
    this.result.stdinBufferSnapshots.push({
      step: this.result.steps.length - 1,
      line: at.line,
      call,
      before: decodeBytes(queue.text.slice(before)),
      after: decodeBytes(queue.text.slice(queue.pos)),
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
    while (i < fmt.length) {
      const c = fmt[i] ?? "";
      if (c === " " || c === "\t" || c === "\n") {
        skipSpace(q);
        // Whitespace in the format keeps reading until something else arrives, so "%d\n" waits for one more line.
        this.stdinEnded();
        i++;
        continue;
      }
      if (c !== "%") {
        if (this.stdinEnded()) {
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
        this.stdinEnded();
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
      if (this.stdinEnded(conv === "c" ? width || 1 : 1)) {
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
    // NULL, one-past-the-end, freed and out-of-scope targets are reported, never written.
    const { base, index } = this.deref(ptr, at);
    const firstSlot = (index === null ? base : base.items?.[index]) as Slot;

    if (typeof value === "string") {
      const bytes = conv === "s" ? `${value}\0` : value;
      const cells = this.cells({ ...ptr, base, index });
      const capacity = cells.length;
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
        const slot = cells[k] as Slot;
        slot.n = convert(ch.charCodeAt(0), slot.type);
        slot.init = true;
      });
      return;
    }

    const slot = firstSlot;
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
