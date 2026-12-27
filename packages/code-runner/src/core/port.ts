import type {
  BlynkInput,
  ExecutionProfile,
  HttpRequestInput,
  NetworkProtocol,
  PinState,
} from "@cp/curriculum-schema";

export type { NetworkProtocol };

/** gcc-style finding on a 1-based source line; line 0 means no line applies (e.g. a worker timeout). */
export interface DiagnosticItem {
  severity: "error" | "warning";
  code: string;
  message: string;
  line: number;
  column: number;
  /** Companion file name when the diagnostic came from a file other than main.c / sketch.ino. */
  file?: string;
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
  /** 12-bit ADC readings (0 to 4095) per pin for analogRead(), e.g. { 34: 2048 } puts POT-1 at mid-scale. */
  analogLevels?: Record<number, number>;
  /** Bytes waiting on the Serial port for Serial.available() and Serial.read(). */
  serialInput?: string;
  /** Simulated Blynk dashboard datastream inputs (virtual, digital, analog) replayed on Blynk.run(). */
  blynkInputs?: BlynkInput[];
  /** Simulated inbound HTTP requests replayed by WebServer.handleClient(). */
  httpRequests?: HttpRequestInput[];
}

/**
 * "strict" is ISO C11/C23, or Arduino-ESP32 core 3.x. "nu-303203" also accepts the NU 303203 lab-manual
 * idioms, with one educational warning for each: implicit-int main(), "conio.h" and getch() on
 * standard-c; NodeMCU V.3 pin labels (D0 to D8, A0), a 10-bit A0 and analogWrite() on arduino-esp32.
 */
export type CompatMode = "strict" | "nu-303203";

/** What a live program waits for: a "line" ended by Enter (scanf, getchar), or one "key" (getch). */
export type InputKind = "line" | "key";

export interface RunRequest {
  sourceCode: string;
  /** Companion .h/.c files in the same flat folder (e.g. secrets.h, math_utils.c). */
  files?: Record<string, string>;
  executionProfile: ExecutionProfile;
  stdin?: string;
  hardwareInputs?: HardwareInputs;
  /** Defaults to "strict". */
  compatMode?: CompatMode;
  /** When true, Clang WASM appends "-Wall" and "-Wextra" (Stage 6+ production mode). */
  strictWarnings?: boolean;
  /**
   * A live terminal (standard-c on the tracer; see runInteractive). A read that finds no input stops the
   * run with `inputRequest` instead of meeting end of input, unless `eof` closed stdin. `keys` feeds
   * getch(), which reads the keyboard and never the '\n' a scanf left in stdin.
   */
  live?: { keys: string; eof: boolean };
}

/**
 * How control reached or leaves a step. "call" and "isr" mark the first step inside a function just
 * entered, whatever statement it is; "return" is a return statement; "branch" is an if or switch;
 * "loop" is one evaluation of a loop condition.
 */
export type StepKind = "statement" | "call" | "return" | "branch" | "loop" | "isr" | "end";

export type NarrationActor =
  | "cpu"
  | "ram"
  | "stack"
  | "heap"
  | "stdin"
  | "stdout"
  | "gpio"
  | "adc"
  | "pwm"
  | "i2c"
  | "lcd"
  | "serial"
  | "isr"
  | "wifi"
  | "cloud";

export type NarrationBus =
  | "internal"
  | "memory"
  | "io"
  | "gpio"
  | "pwm"
  | "adc"
  | "i2c"
  | "uart"
  | "wifi"
  | "network";

export type NarrationOp =
  | "decl"
  | "assign"
  | "branch"
  | "loop"
  | "call"
  | "return"
  | "goto"
  | "expr"
  | "io-read"
  | "io-write"
  | "heap-alloc"
  | "heap-free"
  | "gpio-mode"
  | "gpio-write"
  | "gpio-read"
  | "pwm-write"
  | "adc-read"
  | "i2c-tx"
  | "lcd-write"
  | "serial-io"
  | "isr-enter"
  | "net-tx"
  | "net-rx";

/** Compact ASCII actor-action metadata per ExecutionStep (zero Thai prose in Tier A worker). */
export interface StepNarration {
  actorFrom: NarrationActor;
  actorTo: NarrationActor;
  busKind: NarrationBus;
  op: NarrationOp;
  packetLabel?: string;
}

export interface ExecutionStep {
  index: number;
  line: number;
  /** Column its statement starts at (the `while` of a do-while condition); with `line` it names a CfgNode. */
  col?: number;
  event: "statement" | "end";
  function: string;
  depth: number;
  clockMs: number;
  kind?: StepKind;
  /** Way out of a condition: 1 true, 0 false. For a switch, the place of the label it jumped to, or -1 for none. */
  branch?: number;
  /** On a return statement, the value the caller got, converted to the function's return type. */
  returns?: string;
  /** UTF-16 length of the output on arrival here: `result.stdout.slice(0, stdoutLength)`. */
  stdoutLength?: number;
  /** Structural actor-action metadata for Wave 27 Machine Theater (strictly ASCII). */
  narration?: StepNarration;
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

/**
 * One live malloc/calloc block. `label` is what pointers show (`&heap#1[0]`) and `typed` turns true once
 * a pointer type claims the block. A block past the snapshot cap keeps its full `bytes` and
 * `snapshot.size`, with only its first elements in `snapshot.children`.
 */
export interface HeapBlockSnapshot {
  label: string;
  allocLine: number;
  bytes: number;
  typed: boolean;
  snapshot: VariableSnapshot;
}

/** memorySnapshots[i] is the state on arrival at steps[i]. */
export interface MemorySnapshot {
  step: number;
  callStack: FrameSnapshot[];
  globals: VariableSnapshot[];
  /** Live blocks in allocation order; absent while the heap is empty. */
  heap?: HeapBlockSnapshot[];
  /** Live blocks the snapshot cap left out of `heap`; absent when `heap` is complete. */
  heapOmitted?: number;
}

export interface StdinBufferSnapshot {
  step: number;
  line: number;
  call: "scanf" | "getchar" | "getch" | "fgets";
  before: string;
  after: string;
}

export interface NetworkEvent {
  atMs: number;
  step: number;
  protocol: NetworkProtocol;
  action: string;
  target: string;
  payload?: string;
  field?: number;
  status?: number;
  secure?: boolean;
  warningCode?: string;
  bytes?: number;
}

export type RunGuard = "maxSteps" | "timeout";

export type InterruptMode = "RISING" | "FALLING" | "CHANGE" | "ONLOW" | "ONHIGH";

/** Arduino-ESP32 core 3.x peripheral calls beyond plain GPIO, in time order, for the Bench Tier 2 devices. */
export type HardwareEvent = { atMs: number; step: number } & (
  | { device: "ledc"; op: "attach"; pin: number; frequency: number; resolutionBits: number }
  | { device: "ledc"; op: "write"; pin: number; duty: number }
  | { device: "interrupt"; op: "attach"; pin: number; handler: string; mode: InterruptMode }
  | { device: "wire"; op: "begin" }
  | { device: "wire"; op: "beginTransmission"; address: number }
  | { device: "wire"; op: "write"; value: number }
  /** status 0 = the address acknowledged, 2 = no device answered (Wire.endTransmission). */
  | { device: "wire"; op: "endTransmission"; status: number }
  | { device: "lcd"; op: "init" | "begin" | "backlight" | "clear"; address: number }
  | { device: "lcd"; op: "setCursor"; address: number; column: number; row: number }
  | { device: "lcd"; op: "print"; address: number; text: string }
  | { device: "wifi"; op: "active"; active: boolean }
  | { device: "adc"; op: "read"; pin: number }
);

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
  /** Status a standard-c program ended with: main's return value or the exit() argument. */
  exitCode?: number;
  /** Set when a live program stopped to wait for input; everything else is its state up to that read. */
  inputRequest?: { kind: InputKind };
  hardwareEvents?: HardwareEvent[];
  networkEvents?: NetworkEvent[];
}

/** Adapter contract a language track plugs into (ADR-002); `id` matches language.yaml runnerAdapterId. */
export interface LanguageRunnerPort {
  readonly id: string;
  /** Aborting `signal` stops a run in flight (a worker is terminated) and settles it as `cancelled`. */
  run(request: RunRequest, signal?: AbortSignal): Promise<RunResult>;
}

export const DEFAULT_LIMITS = {
  maxSteps: 10_000,
  maxLoopIterations: 10,
  loopTickMs: 1,
  timeoutMs: 2_000,
} as const;

/** stdout and Serial output stop growing here (with one warning) so a print loop cannot exhaust memory. */
export const MAX_STDOUT_BYTES = 1 << 20;

/**
 * Tier B (@yowasp/clang) limits: `timeoutMs` bounds compile + run once the compiler is loaded;
 * the first visit downloads about 104 MB, so loading is bounded by `stallMs` without progress.
 */
export const CLANG_LIMITS = { timeoutMs: 15_000, stallMs: 30_000 } as const;

/** What the Tier B worker posts: download progress, then `ready` when compiling starts, then the result. */
export type ClangWorkerMessage =
  | { kind: "progress"; doneLength: number; totalLength: number }
  | { kind: "ready" }
  | { kind: "result"; result: RunResult };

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
