import type { ExecutionProfile, PinState } from "@cp/curriculum-schema";

/** gcc-style finding on a 1-based source line; line 0 means no line applies (e.g. a worker timeout). */
export interface DiagnosticItem {
  severity: "error" | "warning";
  code: string;
  message: string;
  line: number;
  column: number;
}

export type ArduinoPinMode = "INPUT" | "OUTPUT" | "INPUT_PULLUP";
export type LogicLevel = Extract<PinState, "HIGH" | "LOW">;

/** Times are virtual milliseconds since reset, so they never wrap like millis() does. */
export type PinCommand =
  | { op: "pinMode"; pin: number; mode: ArduinoPinMode; atMs: number; step: number }
  | { op: "digitalWrite"; pin: number; level: LogicLevel; atMs: number; step: number };

/** Final state of each pin the sketch touched; `state` matches lesson `expectedPinStates`. */
export interface PinTelemetry {
  pin: number;
  mode: ArduinoPinMode;
  level: LogicLevel;
  state: PinState;
}

export interface PinEvent {
  atMs: number;
  pin: number;
  level: LogicLevel;
}

export interface HardwareInputs {
  /** Level driven onto input pins from reset, e.g. { 4: "LOW" } holds the GPIO 4 button down. */
  pinLevels?: Record<number, LogicLevel>;
  /** Timed level changes, e.g. press GPIO 4 at 1000 ms and release it at 1300 ms. */
  pinEvents?: PinEvent[];
  /** millis() at reset; set near 2³² to exercise the 49.7-day rollover. */
  startMillis?: number;
  /** Virtual time one loop() pass costs, so delay-free millis() sketches still advance. */
  loopTickMs?: number;
  maxLoopIterations?: number;
  maxSteps?: number;
  timeoutMs?: number;
}

export interface RunRequest {
  sourceCode: string;
  executionProfile: ExecutionProfile;
  stdin?: string;
  hardwareInputs?: HardwareInputs;
}

export interface ExecutionStep {
  index: number;
  line: number;
  event: "statement" | "end";
  function: string;
  depth: number;
  clockMs: number;
}

/** One object in memory with its Xtensa ILP32 size; `bytes` is little-endian and null until written. */
export interface VariableSnapshot {
  name: string;
  type: string;
  size: number;
  value: string;
  bytes: number[] | null;
  /** Byte offset inside the parent struct or array. */
  offset?: number;
  children?: VariableSnapshot[];
}

export interface FrameSnapshot {
  function: string;
  line: number;
  locals: VariableSnapshot[];
}

/** memorySnapshots[i] is the state on arrival at steps[i]. */
export interface MemorySnapshot {
  step: number;
  callStack: FrameSnapshot[];
  globals: VariableSnapshot[];
}

export interface StdinBufferSnapshot {
  step: number;
  line: number;
  call: "scanf" | "getchar";
  before: string;
  after: string;
}

export type RunGuard = "maxSteps" | "timeout";

export interface RunResult {
  diagnostics: DiagnosticItem[];
  steps: ExecutionStep[];
  memorySnapshots: MemorySnapshot[];
  stdinBufferSnapshots: StdinBufferSnapshot[];
  stdout: string;
  stdinRemaining: string;
  pinCommands: PinCommand[];
  pinTelemetry: PinTelemetry[];
  terminatedByGuard: RunGuard | null;
}

/** Adapter contract a language track plugs into (ADR-002); `id` matches language.yaml runnerAdapterId. */
export interface LanguageRunnerPort {
  readonly id: string;
  run(request: RunRequest): Promise<RunResult>;
}

export const DEFAULT_LIMITS = {
  maxSteps: 10_000,
  maxLoopIterations: 10,
  loopTickMs: 1,
  timeoutMs: 2_000,
} as const;

export function emptyResult(request: RunRequest): RunResult {
  return {
    diagnostics: [],
    steps: [],
    memorySnapshots: [],
    stdinBufferSnapshots: [],
    stdout: "",
    stdinRemaining: request.stdin ?? "",
    pinCommands: [],
    pinTelemetry: [],
    terminatedByGuard: null,
  };
}
