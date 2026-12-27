import type { ExecutionProfile } from "@cp/curriculum-schema";
import type {
  ArduinoPinMode,
  DiagnosticItem,
  ExecutionStep,
  HardwareInputs,
  HeapBlockSnapshot,
  InputKind,
  InterruptMode,
  LogicLevel,
  RunGuard,
  RunRequest,
  StepNarration,
} from "../core/port.ts";
import type { Stmt } from "./ast.ts";
import type { Slot, Value } from "./memory.ts";
import type { CType } from "./types.ts";

export type Flow = undefined | "break" | "continue" | { ret: Value } | { goto: string };
export type At = { line: number; col: number };
export type Ptr = Extract<Value, { k: "ptr" }>;

export interface Frame {
  fn: string;
  line: number;
  scopes: Map<string, Slot>[];
  /** The return statement that ended it, which then learns the value the caller got. */
  returnStep?: ExecutionStep;
}

/** Calls nested deeper than this abort as a stack overflow (ESP32's loop task has an 8 KB stack). */
export const MAX_CALL_DEPTH = 256;
export const PIN_MODES: Record<number, ArduinoPinMode> = { 1: "INPUT", 3: "OUTPUT", 5: "INPUT_PULLUP" };
// Same restrictions as @cp/circuit-sim safety-guards.ts, which this package must not import.
export const SPI_FLASH_PINS: readonly number[] = [6, 7, 8, 9, 10, 11];
export const INPUT_ONLY_PINS: readonly number[] = [34, 35, 36, 37, 38, 39];
/** ESP32 pins wired to ADC1 (32–39) or ADC2 (0, 2, 4, 12–15, 25–27), per the TRM IO_MUX table. */
export const ADC_PINS: readonly number[] = [
  0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 37, 38, 39,
];
export const ADC2_PINS: readonly number[] = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27];
export const INTERRUPT_MODES: Record<number, InterruptMode> = {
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
export const HEAP_BLOCK_COST = 4;

/** exit(code): unwinds every frame and ends the run cleanly (C11 7.22.4.4). */
export class ProgramExit extends Error {
  readonly code: number;
  readonly at: At;
  constructor(code: number, at: At) {
    super(`exit(${code})`);
    this.code = code;
    this.at = at;
  }
}

export class RunAbort extends Error {
  readonly diagnostic: DiagnosticItem;
  readonly guard: RunGuard | null;
  constructor(diagnostic: DiagnosticItem, guard: RunGuard | null = null) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
    this.guard = guard;
  }
}

/** A live program needs input nobody has typed yet. */
export class InputWait extends Error {
  readonly kind: InputKind;
  constructor(kind: InputKind) {
    super(`waiting for a ${kind}`);
    this.kind = kind;
  }
}

/** One live malloc/calloc block: a typed array once a pointer type claims it, unsigned char bytes before. */
export interface HeapBlock {
  bytes: number;
  line: number;
  zeroed: boolean;
  typed: boolean;
  /** The last snapshot and the contents it shows; steps that did not write the block share it. */
  shown?: { contents: unknown[]; block: HeapBlockSnapshot };
}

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

/** What an object stores, flattened: equal lists mean equal snapshots. */
export function contentsOf(slot: Slot, out: unknown[] = []): unknown[] {
  if (slot.unionBytes && slot.unionInit) {
    for (let i = 0; i < slot.unionBytes.length; i++) out.push(slot.unionBytes[i], slot.unionInit[i]);
    return out;
  }
  if (slot.items) for (const item of slot.items) contentsOf(item, out);
  else if (slot.fields) for (const field of slot.fields.values()) contentsOf(field, out);
  else out.push(slot.n, slot.init, slot.ref?.base, slot.ref?.index);
  return out;
}

/** Scalars one object of a type holds, without walking an object. */
export function scalarsIn(type: CType): number {
  if (type.kind === "array") return type.length * scalarsIn(type.of);
  if (type.kind === "struct" || type.kind === "union")
    return type.fields.reduce((sum, f) => sum + scalarsIn(f.type), 0);
  return 1;
}

/** The object with its inner arrays cut once `room` scalars are used up; each keeps one element. */
export function trimmed(slot: Slot, room: { cells: number }): Slot {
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
export function triggers(mode: InterruptMode, from: LogicLevel, to: LogicLevel): boolean {
  if (from === to) return false;
  // shortcut: ONLOW/ONHIGH fire once when the level arrives, re-fire while it holds when a lesson uses a level interrupt
  return (
    mode === "CHANGE" ||
    (to === "HIGH"
      ? mode === "RISING" || mode === "ONHIGH"
      : mode === "FALLING" || mode === "ONLOW")
  );
}

export const toBytes = (text: string): string => String.fromCharCode(...new TextEncoder().encode(text));

const labelCache = new WeakMap<Stmt, Set<string>>();

function labelsIn(stmt: Stmt): Set<string> {
  const cached = labelCache.get(stmt);
  if (cached) return cached;
  const set = new Set<string>();
  switch (stmt.kind) {
    case "block":
    case "switch":
      for (const s of stmt.body) for (const name of labelsIn(s)) set.add(name);
      break;
    case "if":
      for (const name of labelsIn(stmt.then)) set.add(name);
      if (stmt.otherwise) for (const name of labelsIn(stmt.otherwise)) set.add(name);
      break;
    case "while":
    case "doWhile":
    case "for":
      for (const name of labelsIn(stmt.body)) set.add(name);
      break;
    case "label":
      set.add(stmt.name);
      for (const name of labelsIn(stmt.stmt)) set.add(name);
      break;
  }
  labelCache.set(stmt, set);
  return set;
}

export const hasLabel = (stmt: Stmt, name: string): boolean => labelsIn(stmt).has(name);

export function collectDirectDecls(stmt: Stmt, out: string[]): void {
  if (stmt.kind === "decl") for (const d of stmt.decls) out.push(d.name);
  else if (stmt.kind === "label") collectDirectDecls(stmt.stmt, out);
}

/** Compact ASCII actor-action metadata for a statement step (zero Thai prose in Tier A). */
export function narrationForStmt(
  kind: ExecutionStep["kind"],
  stmt?: Stmt,
  entering?: "call" | "isr" | null,
): StepNarration {
  if (entering === "isr") {
    return { actorFrom: "isr", actorTo: "cpu", busKind: "internal", op: "isr-enter" };
  }
  if (stmt?.kind === "decl") {
    return { actorFrom: "cpu", actorTo: "stack", busKind: "memory", op: "decl" };
  }
  if (stmt?.kind === "return" || kind === "return") {
    return { actorFrom: "stack", actorTo: "cpu", busKind: "memory", op: "return" };
  }
  if (stmt?.kind === "goto") {
    return { actorFrom: "cpu", actorTo: "cpu", busKind: "internal", op: "goto", packetLabel: stmt.label };
  }
  if (kind === "branch" || stmt?.kind === "if" || stmt?.kind === "switch") {
    return { actorFrom: "cpu", actorTo: "cpu", busKind: "internal", op: "branch" };
  }
  if (kind === "loop" || stmt?.kind === "while" || stmt?.kind === "doWhile" || stmt?.kind === "for") {
    return { actorFrom: "cpu", actorTo: "cpu", busKind: "internal", op: "loop" };
  }
  if (entering === "call") {
    return { actorFrom: "cpu", actorTo: "stack", busKind: "memory", op: "call" };
  }
  if (stmt?.kind === "expr") {
    if (stmt.expr.kind === "assign") {
      return { actorFrom: "cpu", actorTo: "ram", busKind: "memory", op: "assign" };
    }
    if (stmt.expr.kind === "call") {
      return {
        actorFrom: "cpu",
        actorTo: "stack",
        busKind: "internal",
        op: "call",
        ...(stmt.expr.callee && { packetLabel: stmt.expr.callee }),
      };
    }
  }
  return { actorFrom: "cpu", actorTo: "cpu", busKind: "internal", op: "expr" };
}
