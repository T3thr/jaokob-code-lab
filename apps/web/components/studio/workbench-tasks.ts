import type { CompatMode } from "@cp/code-runner";
import type { BlynkInput, HttpRequestInput } from "@cp/curriculum-schema";
import type { KeyboardEvent } from "react";
import { type Check, compatOf, type ExecutionProfile, profileOf } from "@/lib/checks";
import { learnerStore } from "@/lib/db";
import { SANDBOX_KEPT, SANDBOX_NOW, SANDBOX_STARTER } from "@/lib/sandbox";
import type { ClientLesson } from "./types";

export interface Tab {
  id: string;
  label: string;
}
export const MEMORY_TABS: Tab[] = [
  { id: "console", label: "คอนโซล" },
  { id: "memory", label: "หน่วยความจำ" },
  { id: "flow", label: "แผนผังการทำงาน" },
  { id: "checks", label: "ผลตรวจ" },
];
export const CIRCUIT_TABS: Tab[] = [
  { id: "bench", label: "บอร์ด ESP32" },
  { id: "trace", label: "หน่วยความจำและบิต" },
  { id: "flow", label: "แผนผังการทำงาน" },
  { id: "checks", label: "Serial และผลตรวจ" },
  { id: "board", label: "บอร์ดจริง (E1)" },
];

export type Engine = "tracer" | "clang";
/** standard-c engines (DR-W5-002): the Tier A tracer by default, real clang only when chosen. */
export const ENGINES: { id: Engine; label: string; captionTh: string }[] = [
  {
    id: "tracer",
    label: "ตัวจำลองเร็ว",
    captionTh: "ไล่โค้ดทีละบรรทัด เห็นหน่วยความจำและคิว stdin ครบทุกขั้น",
  },
  {
    id: "clang",
    label: "คอมไพเลอร์ Clang WASM",
    captionTh:
      "คอมไพล์จริงด้วย clang 22 แล้วรันเป็น WebAssembly แต่ไม่มีภาพหน่วยความจำ ครั้งแรกต้องโหลดราว 104 MB จากนั้นเบราว์เซอร์เก็บไว้ใช้ต่อ",
  },
];
/** Tier B runs the real program, so it has no step-by-step stdin queue or memory trace to show. */
export const CLANG_NO_TRACE =
  "ผลรอบนี้มาจากคอมไพเลอร์ Clang WASM ซึ่งไม่บันทึกคิว stdin และหน่วยความจำทีละขั้น ถ้าอยากดูส่วนนี้ ให้เปลี่ยนตัวรันเป็นตัวจำลองเร็วแล้วกดรันอีกครั้ง";

export type InputMode = "batch" | "live";
/** How a standard-c program gets its input (DR-W21-001). */
export const INPUT_MODES: { id: InputMode; label: string }[] = [
  { id: "batch", label: "ป้อนล่วงหน้า (Batch)" },
  { id: "live", label: "โต้ตอบสด (Interactive)" },
];
/** The abort reason of a learner's own stop, whose output stays; any other abort drops the run. */
export const STOP = "stop";

/** Whole percent of the compiler downloaded, or null while the total size is unknown. */
export const percentOf = (done: number, total: number): number | null =>
  total > 0 && Number.isFinite(done / total)
    ? Math.min(100, Math.max(0, Math.floor((done / total) * 100)))
    : null;
export const loadingText = (percent: number | null) =>
  percent === null
    ? "กำลังโหลดคอมไพเลอร์ (ครั้งแรกราว 104 MB)"
    : `กำลังโหลดคอมไพเลอร์ ${percent}% (ครั้งแรกราว 104 MB)`;

export const MAIN = "~main";
export const SANDBOX = "~sandbox";

/** What one Workbench tab works on. An exercise's id is its own; "~" keeps the other two apart from it. */
export interface Task {
  id: string;
  label: string;
  titleTh?: string;
  descriptionTh?: string;
  exerciseTag?: "legacy-debug" | "spec-only";
  minTier?: 1 | 2 | 3;
  mode: ExecutionProfile;
  /** Always the lab manual's dialect: its track and its labs. */
  nuLab: boolean;
  starterCode: string;
  starterFiles?: Readonly<Record<string, string>>;
  starterStdin: string;
  blynkInputs?: readonly BlynkInput[];
  httpRequests?: readonly HttpRequestInput[];
  checks: readonly Check[];
  benchTier: 1 | 2 | 3;
  requiredPins?: readonly number[];
}

/** The lesson's lab, its exercises in order, then the Sandbox every lesson shares. */
export function tasksOf(lesson: ClientLesson, starterCode: string): Task[] {
  const { guidedLab } = lesson.layers;
  const mode = profileOf(lesson);
  const nuLab = compatOf(lesson) !== undefined;
  const benchTier = "benchTier" in guidedLab ? guidedLab.benchTier : 1;
  const requiredPins = "requiredPins" in guidedLab ? guidedLab.requiredPins : undefined;
  /** What the program reads: stdin on standard-c, the Serial port on a board. */
  const inputOf = (check: Check | undefined) =>
    (check && ("stdin" in check ? check.stdin : check.serialInput)) ?? "";
  const blynkOf = (check: Check | undefined) =>
    check && "blynkInputs" in check ? check.blynkInputs : undefined;
  const httpOf = (check: Check | undefined) =>
    check && "httpRequests" in check ? check.httpRequests : undefined;
  const count = { ตัวอย่าง: 0, แบบฝึก: 0 };
  const checks = guidedLab.deterministicChecks;
  return [
    {
      id: MAIN,
      label: "โจทย์หลัก",
      mode,
      nuLab,
      starterCode,
      starterFiles: guidedLab.files,
      starterStdin: inputOf(checks[0]),
      blynkInputs: blynkOf(checks[0]),
      httpRequests: httpOf(checks[0]),
      checks,
      benchTier,
      requiredPins,
    },
    ...lesson.exercises.map((exercise): Task => {
      const kind = exercise.kind === "example" ? "ตัวอย่าง" : "แบบฝึก";
      const own = exercise.deterministicChecks ?? [];
      return {
        id: exercise.id,
        label: `${kind} ${++count[kind]}`,
        titleTh: exercise.titleTh,
        descriptionTh: exercise.descriptionTh,
        ...(exercise.exerciseTag && { exerciseTag: exercise.exerciseTag }),
        minTier: exercise.minTier,
        mode,
        nuLab: nuLab || exercise.kind === "nu-lab",
        starterCode: exercise.starterCode ?? "",
        starterFiles: exercise.files,
        starterStdin:
          ("stdin" in exercise ? exercise.stdin : "serialInput" in exercise ? exercise.serialInput : undefined) ??
          inputOf(own[0]),
        blynkInputs: ("blynkInputs" in exercise ? exercise.blynkInputs : undefined) ?? blynkOf(own[0]),
        httpRequests: httpOf(own[0]),
        checks: own,
        benchTier,
        requiredPins: ("requiredPins" in exercise ? exercise.requiredPins : undefined) ?? requiredPins,
      };
    }),
    {
      id: SANDBOX,
      label: "ทดลองอิสระ (Sandbox)",
      mode,
      nuLab: false,
      starterCode: SANDBOX_STARTER[mode],
      starterStdin: "",
      checks: [],
      benchTier: 2,
    },
  ];
}

export const SANDBOX_MODES: { mode: ExecutionProfile; label: string }[] = [
  { mode: "standard-c", label: "Standard C" },
  { mode: "arduino-esp32", label: "ESP32 / NodeMCU" },
];
export const COMPAT_HELP: Record<ExecutionProfile, string> = {
  "standard-c":
    "รันโค้ดแบบสมุดแล็บได้ ทั้ง main() ที่ไม่ระบุชนิดค่าคืน conio.h และ getch() พร้อมคำเตือนว่ามาตรฐาน ISO C11 เขียนแบบไหน",
  "arduino-esp32":
    "ใช้ชื่อขา D0 ถึง D8, A0 แบบ 10 บิต และ analogWrite() ของ NodeMCU V.3 ได้ พร้อมคำเตือนว่าบน ESP32 ต้องเขียนแบบไหน",
};

/** Where a tab runs, and whether it accepts the lab manual's dialect. Only the Sandbox can change its mode. */
export interface Env {
  mode: ExecutionProfile;
  nuCompat: boolean;
}
export interface SavedCode {
  code: string;
  stdin: string;
  files?: Record<string, string>;
  mode?: ExecutionProfile;
  compatMode?: CompatMode;
}

/** True when two companion file maps hold the exact same filenames and contents. */
export const sameFiles = (
  a?: Readonly<Record<string, string>>,
  b?: Readonly<Record<string, string>>,
) => {
  const ka = Object.keys(a ?? {});
  const kb = Object.keys(b ?? {});
  return ka.length === kb.length && ka.every((k) => a?.[k] === b?.[k]);
};

/** One tab's place in the learner store; `kept` is its second slot, the code it held before the last swap. */
export function codeSlot(lessonKey: string, id: string, kept = false) {
  const store = learnerStore();
  if (id === SANDBOX) {
    const key = kept ? SANDBOX_KEPT : SANDBOX_NOW;
    return {
      load: (): Promise<SavedCode | undefined> => store.loadSandbox(key),
      save: (code: string, stdin: string, env: Env, files?: Record<string, string>) =>
        store.saveSandbox(key, {
          mode: env.mode,
          compatMode: env.nuCompat ? "nu-303203" : "strict",
          code,
          stdin,
          ...(files && Object.keys(files).length > 0 && { files }),
        }),
    };
  }
  if (id === MAIN && !kept)
    return {
      load: (): Promise<SavedCode | undefined> => store.loadDraft(lessonKey),
      save: (code: string, stdin: string, _env?: Env, files?: Record<string, string>) =>
        files && Object.keys(files).length > 0
          ? store.saveDraft(lessonKey, code, stdin, files)
          : store.saveDraft(lessonKey, code, stdin),
    };
  const key = `${lessonKey}::${id}${kept ? "~kept" : ""}`;
  return {
    load: (): Promise<SavedCode | undefined> => store.loadTabDraft(key),
    save: (code: string, stdin: string, _env?: Env, files?: Record<string, string>) =>
      files && Object.keys(files).length > 0
        ? store.saveTabDraft(key, code, stdin, files)
        : store.saveTabDraft(key, code, stdin),
  };
}

/** The tab an arrow, Home or End moves to (APG tabs, arrows wrap); undefined for any other key. */
export function tabAfter<T>(event: KeyboardEvent, tabs: readonly T[], index: number): T | undefined {
  const to = { ArrowRight: index + 1, ArrowLeft: index - 1 + tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
  if (to === undefined) return undefined;
  event.preventDefault();
  return tabs[to % tabs.length];
}

export const SEGMENT_CLASS =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-[8px] text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:bg-raised has-[:checked]:text-ink-primary has-[:disabled]:cursor-not-allowed md:min-h-10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";
export const TAB_CLASS =
  "min-h-11 shrink-0 border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:text-ink-primary aria-selected:border-accent aria-selected:text-ink-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:min-h-10";

export function buildBenchRunRequest(args: {
  circuit: boolean;
  code: string;
  stdin: string;
  live: boolean;
  nuCompat: boolean;
  strictWarnings?: boolean;
  files?: Record<string, string>;
  benchTier: 1 | 2 | 3;
  scenario?: { maxLoopIterations?: number; loopTickMs?: number; startMillis?: number };
  held: boolean;
  analog: Readonly<Record<number, number>>;
  blynk: readonly BlynkInput[];
  httpRequests?: readonly HttpRequestInput[];
}) {
  const compat = args.nuCompat ? { compatMode: "nu-303203" as const } : {};
  const extraFiles = args.files ? { files: args.files } : {};
  if (args.circuit) {
    return {
      executionProfile: "arduino-esp32" as const,
      sourceCode: args.code,
      ...extraFiles,
      hardwareInputs: {
        maxLoopIterations: args.scenario?.maxLoopIterations ?? 5,
        loopTickMs: args.scenario?.loopTickMs,
        startMillis: args.scenario?.startMillis,
        pinLevels: args.held ? { 4: "LOW" as const } : undefined,
        analogLevels: args.benchTier > 1 ? args.analog : undefined,
        serialInput: args.stdin || undefined,
        ...(args.blynk.length > 0 && { blynkInputs: [...args.blynk] }),
        ...(args.httpRequests && args.httpRequests.length > 0 && { httpRequests: [...args.httpRequests] }),
      },
      ...compat,
    };
  }
  return {
    executionProfile: "standard-c" as const,
    sourceCode: args.code,
    ...extraFiles,
    stdin: args.live ? "" : args.stdin,
    ...(args.strictWarnings && { strictWarnings: true }),
    ...compat,
  };
}
