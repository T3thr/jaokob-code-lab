"use client";

import { type CompatMode, type InputReply, type RunRequest, type RunResult, runInteractive } from "@cp/code-runner";
import { BENCH_TIER2_ANALOG } from "@cp/circuit-sim";
import { Esp32Breadboard } from "@cp/circuit-sim/react";
import { type BlynkInput, type HttpRequestInput, parseBenchScenario } from "@cp/curriculum-schema";
import { ChevronDownIcon, ListChecksIcon, PlayIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  startTransition,
  use,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { MASTERY_TIERS } from "@/components/tiers";
import { BRAND_CONFIG } from "@/lib/brand";
import { type Check, type CheckOutcome, compatOf, type ExecutionProfile, profileOf, runChecks } from "@/lib/checks";
import { codexUnlocks } from "@/lib/codex";
import { learnerStore } from "@/lib/db";
import { browserRunner, clangRunner } from "@/lib/runner";
import { SANDBOX_KEPT, SANDBOX_NOW, SANDBOX_PARAM, SANDBOX_STARTER } from "@/lib/sandbox";
import { CodeEditor } from "./CodeEditor";
import { DepthContext } from "./depth";
import { FlowchartView } from "./FlowchartView";
import { EvidenceTag } from "./LessonNav";
import { type Echo, LiveTerminal } from "./LiveTerminal";
import { MemoryView } from "./MemoryView";
import type { TryRequest } from "./TryCode";
import type { ClientLesson } from "./types";
import { WebSerialPanel } from "./WebSerialPanel";

type Tab = { id: string; label: string };
const MEMORY_TABS: Tab[] = [
  { id: "console", label: "คอนโซล" },
  { id: "memory", label: "หน่วยความจำ" },
  { id: "flow", label: "แผนผังการทำงาน" },
  { id: "checks", label: "ผลตรวจ" },
];
const CIRCUIT_TABS: Tab[] = [
  { id: "bench", label: "บอร์ด ESP32" },
  { id: "trace", label: "หน่วยความจำและบิต" },
  { id: "flow", label: "แผนผังการทำงาน" },
  { id: "checks", label: "Serial และผลตรวจ" },
  { id: "board", label: "บอร์ดจริง (E1)" },
];

type Engine = "tracer" | "clang";
/** standard-c engines (DR-W5-002): the Tier A tracer by default, real clang only when chosen. */
const ENGINES: { id: Engine; label: string; captionTh: string }[] = [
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
const CLANG_NO_TRACE =
  "ผลรอบนี้มาจากคอมไพเลอร์ Clang WASM ซึ่งไม่บันทึกคิว stdin และหน่วยความจำทีละขั้น ถ้าอยากดูส่วนนี้ ให้เปลี่ยนตัวรันเป็นตัวจำลองเร็วแล้วกดรันอีกครั้ง";

type InputMode = "batch" | "live";
/** How a standard-c program gets its input (DR-W21-001). */
const INPUT_MODES: { id: InputMode; label: string }[] = [
  { id: "batch", label: "ป้อนล่วงหน้า (Batch)" },
  { id: "live", label: "โต้ตอบสด (Interactive)" },
];
/** The abort reason of a learner's own stop, whose output stays; any other abort drops the run. */
const STOP = "stop";

/** Whole percent of the compiler downloaded, or null while the total size is unknown. */
const percentOf = (done: number, total: number): number | null =>
  total > 0 && Number.isFinite(done / total)
    ? Math.min(100, Math.max(0, Math.floor((done / total) * 100)))
    : null;
const loadingText = (percent: number | null) =>
  percent === null
    ? "กำลังโหลดคอมไพเลอร์ (ครั้งแรกราว 104 MB)"
    : `กำลังโหลดคอมไพเลอร์ ${percent}% (ครั้งแรกราว 104 MB)`;

/** A stdin buffer as chips, so the "\n" a scanf leaves behind is visible. */
function BufferChips({ text }: { text: string }) {
  if (!text) return <span className="text-ink-muted">ว่าง</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {Array.from(text, (char, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a character's place in the buffer is its identity
          key={i}
          className={`inline-flex h-6 min-w-6 items-center justify-center rounded-[4px] border px-1 font-mono text-xs ${char === "\n" ? "border-accent text-link" : "border-hairline"}`}
        >
          {{ "\n": "\\n", "\r": "\\r", "\0": "\\0", "\b": "\\b", "\x1b": "Esc", " ": "␠" }[char] ?? char}
        </span>
      ))}
    </span>
  );
}

function Diagnostics({ result }: { result: RunResult | null }) {
  // Stopping a program is the learner's own choice, not a message from the compiler.
  const messages = result?.diagnostics.filter(({ code }) => code !== "cancelled") ?? [];
  if (!messages.length) return null;
  return (
    <ul className="grid gap-1 font-mono text-xs" aria-label="ข้อความจากตัวแปลภาษา">
      {messages.map((d, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: diagnostics have no id and never reorder
          key={i}
          className={d.severity === "error" ? "text-danger" : "text-warn"}
        >
          {d.line > 0 ? `${d.file ? `${d.file}:` : ""}บรรทัด ${d.line}:${d.column} ` : ""}
          {d.severity} · {d.message}
        </li>
      ))}
    </ul>
  );
}

function Checks({ outcomes, count, total }: { outcomes: CheckOutcome[] | null; count: number; total: number }) {
  const held = count < total && (
    <p className="text-sm leading-6 text-ink-secondary">
      โหมดนี้ตรวจ {count} จาก {total} กรณี พร้อมเจอกรณีขอบเมื่อไร ก็เลือกโหมดที่ลึกขึ้นได้เลย
    </p>
  );
  if (!outcomes)
    return (
      <div className="grid gap-2">
        <p className="text-sm leading-6 text-ink-secondary">
          กดตรวจชุดทดสอบเพื่อรันโค้ดของคุณกับทุกกรณีของโจทย์นี้ ผลที่ได้มาจากการจำลองในเบราว์เซอร์ ไม่ใช่จากเครื่องจริง
        </p>
        {held}
      </div>
    );
  const passed = outcomes.filter((o) => o.passed).length;
  return (
    <div className="grid gap-3">
      <p className="font-mono text-sm tabular-nums">
        ผ่าน {passed}/{outcomes.length} กรณี · E3
      </p>
      {held}
      <ul className="grid divide-y divide-hairline border-y border-hairline">
        {outcomes.map((o) => (
          <li key={o.id} className="py-3 text-sm leading-6">
            <p className="flex gap-3">
              <span className={`w-12 shrink-0 font-mono text-xs leading-6 ${o.passed ? "text-pass" : "text-danger"}`}>
                {o.passed ? "ผ่าน" : "ไม่ผ่าน"}
              </span>
              <span>{o.descriptionTh}</span>
            </p>
            {!o.passed && (
              <div className="mt-2 grid gap-2 md:grid-cols-2 md:pl-15">
                <figure className="min-w-0">
                  <figcaption className="text-xs text-ink-muted">ที่คาดไว้</figcaption>
                  <pre className="overflow-x-auto rounded-[4px] bg-deepest p-2 font-mono text-xs">{o.expected}</pre>
                </figure>
                <figure className="min-w-0">
                  <figcaption className="text-xs text-ink-muted">ที่ได้จริง</figcaption>
                  <pre className="overflow-x-auto rounded-[4px] bg-deepest p-2 font-mono text-xs">{o.actual}</pre>
                </figure>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const MAIN = "~main";
const SANDBOX = "~sandbox";

/** What one Workbench tab works on. An exercise's id is its own; "~" keeps the other two apart from it. */
interface Task {
  id: string;
  label: string;
  titleTh?: string;
  descriptionTh?: string;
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
function tasksOf(lesson: ClientLesson, starterCode: string): Task[] {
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

const SANDBOX_MODES: { mode: ExecutionProfile; label: string }[] = [
  { mode: "standard-c", label: "Standard C" },
  { mode: "arduino-esp32", label: "ESP32 / NodeMCU" },
];
const COMPAT_HELP: Record<ExecutionProfile, string> = {
  "standard-c":
    "รันโค้ดแบบสมุดแล็บได้ ทั้ง main() ที่ไม่ระบุชนิดค่าคืน conio.h และ getch() พร้อมคำเตือนว่ามาตรฐาน ISO C11 เขียนแบบไหน",
  "arduino-esp32":
    "ใช้ชื่อขา D0 ถึง D8, A0 แบบ 10 บิต และ analogWrite() ของ NodeMCU V.3 ได้ พร้อมคำเตือนว่าบน ESP32 ต้องเขียนแบบไหน",
};

/** Where a tab runs, and whether it accepts the lab manual's dialect. Only the Sandbox can change its mode. */
interface Env {
  mode: ExecutionProfile;
  nuCompat: boolean;
}
interface SavedCode {
  code: string;
  stdin: string;
  files?: Record<string, string>;
  mode?: ExecutionProfile;
  compatMode?: CompatMode;
}

/** True when two companion file maps hold the exact same filenames and contents. */
const sameFiles = (
  a?: Readonly<Record<string, string>>,
  b?: Readonly<Record<string, string>>,
) => {
  const ka = Object.keys(a ?? {});
  const kb = Object.keys(b ?? {});
  return ka.length === kb.length && ka.every((k) => a?.[k] === b?.[k]);
};

/** One tab's place in the learner store; `kept` is its second slot, the code it held before the last swap. */
function codeSlot(lessonKey: string, id: string, kept = false) {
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
function tabAfter<T>(event: KeyboardEvent, tabs: readonly T[], index: number): T | undefined {
  const to = { ArrowRight: index + 1, ArrowLeft: index - 1 + tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
  if (to === undefined) return undefined;
  event.preventDefault();
  return tabs[to % tabs.length];
}

const SEGMENT_CLASS =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-[8px] text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:bg-raised has-[:checked]:text-ink-primary has-[:disabled]:cursor-not-allowed md:min-h-10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";
const TAB_CLASS =
  "min-h-11 shrink-0 border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:text-ink-primary aria-selected:border-accent aria-selected:text-ink-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:min-h-10";

export interface WorkbenchProps {
  lessonKey: string;
  lesson: ClientLesson;
  starterCode: string;
  /** The code of the tab on screen: every edit, and the whole text when another tab comes up. */
  onCodeChange: (code: string) => void;
  /** Another tab came up, with the last result it holds. */
  onShow?: (result: RunResult | null) => void;
  /** A run on the tab on screen; `benchTier` is null when it ran without a board. */
  onResult: (result: RunResult, benchTier: 1 | 2 | 3 | null) => void;
  /** The lesson's own checks; exercises and the Sandbox never report here, so they earn nothing. */
  onChecked: (outcomes: CheckOutcome[]) => void;
  /** Codex entries a clean run of the lesson or an exercise has just unlocked; the Sandbox unlocks none. */
  onUnlock?: (ids: string[]) => void;
  /** The learner moved through the memory trace of a run. */
  onInspect?: () => void;
  /** A GPIO the tutor asked to inspect; the nonce repeats a request for the same pin. */
  focusPin: { gpio: number; nonce: number } | null;
  /** A <TryCode /> the learner pressed in the lesson; each press is a new object. */
  tryRequest?: TryRequest | null;
}

/** The lesson's lab, its exercises and the free Sandbox, a tab each. A new lesson starts from fresh tabs. */
export function Workbench(props: WorkbenchProps) {
  return <TabbedBench key={props.lessonKey} {...props} />;
}

function TabbedBench(props: WorkbenchProps) {
  const { lesson, focusPin, tryRequest = null } = props;
  const tier = use(DepthContext);
  const [activeId, setActiveId] = useState(MAIN);
  /** Tabs opened once stay mounted, so a run, its result and the board session outlive a look elsewhere. */
  const [opened, setOpened] = useState<readonly string[]>([MAIN]);
  /** An exercise the lesson text sent the learner to shows even above the chosen depth. */
  const [asked, setAsked] = useState<string>();
  const [preload, setPreload] = useState<TryRequest | null>(null);
  const [pin, setPin] = useState<{ tab: string; at: WorkbenchProps["focusPin"] } | null>(null);
  const sandboxMode = useRef(profileOf(lesson));
  const handled = useRef({ focusPin, tryRequest });
  const section = useRef<HTMLElement>(null);
  const baseId = useId();

  const all = tasksOf(lesson, props.starterCode);
  const tasks = all.filter((task) => (task.minTier ?? 1) <= tier || task.id === asked);
  const active = tasks.some((task) => task.id === activeId) ? activeId : MAIN;
  const tabId = (id: string) => `${baseId}-task-${id}`;

  function select(id: string) {
    setActiveId(id);
    setOpened((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  /** The strip scrolls sideways: the picked tab must not stay clipped, or under the fade beside the Sandbox. */
  function reveal(id: string) {
    document.getElementById(tabId(id))?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  /** Brings a tab up for a request from elsewhere on the site, with the bench in view and the focus on the tab. */
  function bringUp(id: string) {
    select(id);
    requestAnimationFrame(() => {
      section.current?.scrollIntoView({ block: "start" });
      document.getElementById(tabId(id))?.focus({ preventScroll: true });
      reveal(id);
    });
  }

  const openSandbox = useEffectEvent(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SANDBOX_PARAM)) return;
    bringUp(SANDBOX);
    // Asked for once: a reload opens the lesson the usual way.
    url.searchParams.delete(SANDBOX_PARAM);
    window.history.replaceState(window.history.state, "", url);
  });
  useEffect(() => openSandbox(), []);

  const openRequests = useEffectEvent(() => {
    if (focusPin && focusPin !== handled.current.focusPin) {
      // The pin is on a board: from a Standard C Sandbox, that is the lesson's.
      const onBoard = active !== SANDBOX || sandboxMode.current === "arduino-esp32";
      const tab = onBoard ? active : MAIN;
      select(tab);
      // Not when the tab stays: a phone would scroll back up from the board to the strip.
      if (tab !== active) reveal(tab);
      setPin({ tab, at: focusPin });
    }
    if (tryRequest && tryRequest !== handled.current.tryRequest) {
      const exercise = lesson.exercises.find(({ id }) => id === tryRequest.exerciseId);
      if (exercise) setAsked(exercise.id);
      else setPreload(tryRequest);
      bringUp(exercise?.id ?? SANDBOX);
    }
    handled.current = { focusPin, tryRequest };
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: each request is a new object, handled once
  useEffect(() => openRequests(), [focusPin, tryRequest]);

  const tab = (task: Task, index: number) => (
    <button
      key={task.id}
      id={tabId(task.id)}
      type="button"
      role="tab"
      title={task.titleTh}
      aria-selected={active === task.id}
      aria-controls={`${tabId(task.id)}-panel`}
      tabIndex={active === task.id ? 0 : -1}
      onClick={() => {
        select(task.id);
        reveal(task.id);
      }}
      onKeyDown={(event) => {
        const next = tabAfter(event, tasks, index);
        if (!next) return;
        select(next.id);
        document.getElementById(tabId(next.id))?.focus({ preventScroll: true });
        reveal(next.id);
      }}
      className={TAB_CLASS}
    >
      {task.label}
    </button>
  );
  const last = tasks.length - 1;

  return (
    <section ref={section} id="workbench" aria-labelledby={`${baseId}-title`} className="grid min-w-0 scroll-mt-4 grid-cols-1 gap-3">
      <header className="flex flex-wrap items-center gap-x-3 border-b border-hairline">
        <h2 id={`${baseId}-title`} className="text-lg font-medium">
          โต๊ะทดลอง
        </h2>
        {/* With exercises, a narrow bench gives the tabs a line of their own; the Sandbox stays pinned right. */}
        <div
          role="tablist"
          aria-label="แท็บงานบนโต๊ะทดลอง"
          className={`flex min-w-0 flex-1 ${last > 1 ? "basis-full @xl:basis-60" : "basis-60"}`}
        >
          <div
            role="presentation"
            className={`flex min-w-0 flex-1 overflow-x-auto ${last > 1 ? "mask-r-from-[calc(100%-1.5rem)] scroll-pr-6 pr-6" : ""}`}
          >
            {tasks.slice(0, last).map(tab)}
          </div>
          {tasks.slice(last).map((task) => tab(task, last))}
        </div>
      </header>
      {tasks.map((task) => (
        <div
          key={task.id}
          role="tabpanel"
          id={`${tabId(task.id)}-panel`}
          aria-labelledby={tabId(task.id)}
          hidden={active !== task.id}
          className="min-w-0"
        >
          {opened.includes(task.id) && (
            <Bench
              {...props}
              task={task}
              active={active === task.id}
              focusPin={pin?.tab === task.id ? pin.at : null}
              preload={task.id === SANDBOX ? preload : null}
              onMode={(mode) => {
                if (task.id === SANDBOX) sandboxMode.current = mode;
              }}
            />
          )}
        </div>
      ))}
    </section>
  );
}

interface BenchProps extends Omit<WorkbenchProps, "lesson" | "starterCode" | "tryRequest"> {
  task: Task;
  active: boolean;
  /** Code from the lesson text to put in the editor, once. */
  preload: TryRequest | null;
  onMode: (mode: ExecutionProfile) => void;
}

/**
 * The adaptive workbench (DR-W4-003): code-and-memory shows the stdin/stdout console, the stdin
 * buffer queue and the memory visualizer with no breadboard; code-and-circuit shows the Virtual
 * ESP32 Bench, the memory/bitwise trace, the Serial monitor and the real board over USB (E1).
 */
function Bench(props: BenchProps) {
  const { task, lessonKey, active, preload } = props;
  const tier = use(DepthContext);
  const [env, showEnv] = useState<Env>({ mode: task.mode, nuCompat: task.nuLab });
  const envNow = useRef(env);
  const { nuCompat } = env;
  const circuit = env.mode === "arduino-esp32";
  const sandbox = task.id === SANDBOX;
  const starter = sandbox ? SANDBOX_STARTER[env.mode] : task.starterCode;
  /** Edge-case checks wait for the depth that asks for them. The server still reruns every check. */
  const checks = task.checks.filter((check) => (check.minTier ?? 1) <= tier);
  const tabs = (circuit ? CIRCUIT_TABS : MEMORY_TABS).flatMap((t) =>
    t.id !== "checks" || checks.length ? [t] : circuit ? [{ ...t, label: "Serial" }] : [],
  );
  const [pickedTab, setTab] = useState("");
  // A mode or depth change can take the picked panel away; the first one is always there.
  const tab = tabs.some(({ id }) => id === pickedTab) ? pickedTab : tabs[0]?.id;
  /** `revision` remounts the editor when its whole text is swapped. */
  const [doc, setDoc] = useState<{ code: string; stdin: string; revision: number } | null>(null);
  /** The learner's own code from before the last swap. */
  const [kept, setKept] = useState<SavedCode | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [outcomes, setOutcomes] = useState<CheckOutcome[] | null>(null);
  const [busy, setBusy] = useState<"run" | "checks" | null>(null);
  const [buttonHeld, setButtonHeld] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [engine, setEngine] = useState<Engine>("tracer");
  /** The engine that produced `result`, which may differ from the one selected now. */
  const [resultEngine, setResultEngine] = useState<Engine>("tracer");
  /** While a Tier B run waits for the compiler: percent downloaded, or null when the size is unknown. */
  const [loading, setLoading] = useState<{ percent: number | null } | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>("batch");
  /** Clang runs to the end in one go, so only the tracer can stop and wait for the learner. */
  const live = !circuit && engine === "tracer" && inputMode === "live";
  const [echoes, setEchoes] = useState<readonly Echo[]>([]);
  const [waiting, setWaiting] = useState<RunResult["inputRequest"] | null>(null);
  const answer = useRef<(reply: InputReply) => void>(() => {});
  const inFlight = useRef<AbortController | null>(null);
  const code = useRef("");
  const stdin = useRef("");
  const filesRef = useRef<Record<string, string>>({});
  const mainFileName = circuit ? "sketch.ino" : "main.c";
  const [activeFile, setActiveFile] = useState(mainFileName);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [filesState, setFilesState] = useState<Record<string, string> | undefined>(undefined);
  const syncFiles = (next: Record<string, string>) => {
    filesRef.current = next;
    const names = Object.keys(next).sort();
    setFileNames(names);
    setFilesState(names.length > 0 ? { ...next } : undefined);
  };
  const currentFiles = () => (Object.keys(filesRef.current).length > 0 ? { ...filesRef.current } : undefined);
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Edits the debounce has not written yet; leaving the lesson or the page writes them at once. */
  const dirty = useRef(false);
  /** A BTN1 change made while a run or check is in flight; the latest one reruns when it ends. */
  const pendingHeld = useRef<boolean | null>(null);
  /** Same for the Tier 2 sensor sliders. */
  const pendingAnalog = useRef<Readonly<Record<number, number>> | null>(null);
  /** Same for the Tier 3 Blynk interactive controls. */
  const pendingBlynk = useRef<BlynkInput[] | null>(null);
  const panels = useRef<HTMLDivElement>(null);
  const runButton = useRef<HTMLButtonElement>(null);
  const activeNow = useRef(active);
  const preloaded = useRef<TryRequest | null>(null);
  const baseId = useId();
  const firstCheck = task.checks[0];
  const scenario = circuit && firstCheck ? parseBenchScenario(firstCheck.id) : undefined;
  const { benchTier } = task;
  const [analog, setAnalog] = useState<Readonly<Record<number, number>>>({
    ...BENCH_TIER2_ANALOG,
    ...scenario?.analogLevels,
  });
  const [blynkInputs, setBlynkInputs] = useState<BlynkInput[]>(() => [...(task.blynkInputs ?? [])]);
  /** Source line of the memory stepper's current step, for the editor; null marks nothing. */
  const [stepLine, setStepLine] = useState<number | null>(null);
  /** The code `result` came from: once the editor differs, the trace's line numbers mean nothing in it. */
  const tracedCode = useRef<string | null>(null);
  /** The last code whose clean run counted towards the Codex. */
  const credited = useRef<string | null>(null);
  /** `code` for the flowchart. The ref stays the truth; this follows it at low priority, behind the typing. */
  const [text, setText] = useState("");
  const trace = useState<number | null>(null);
  const [traceStep, setTraceStep] = trace;

  function setEnv(next: Env) {
    envNow.current = next;
    showEnv(next);
    props.onMode(next.mode);
  }

  // The saved draft wins over the starter; the editor mounts once it is known.
  // biome-ignore lint/correctness/useExhaustiveDependencies: load once per tab, later prop changes must not reset the editor
  useEffect(() => {
    let live = true;
    void Promise.all([
      codeSlot(lessonKey, task.id).load(),
      codeSlot(lessonKey, task.id, true).load(),
    ]).then(([draft, earlier]) => {
      if (!live) return;
      if (draft?.mode) setEnv({ mode: draft.mode, nuCompat: draft.compatMode === "nu-303203" });
      if (earlier?.code || earlier?.files) setKept(earlier);
      code.current = draft?.code ?? starter;
      stdin.current = draft?.stdin ?? task.starterStdin;
      const mergedFiles: Record<string, string> = { ...(task.starterFiles ?? {}), ...(draft?.files ?? {}) };
      syncFiles(mergedFiles);
      setActiveFile(envNow.current.mode === "arduino-esp32" ? "sketch.ino" : "main.c");
      setText(code.current);
      setDoc({ code: code.current, stdin: stdin.current, revision: 0 });
    });
    window.addEventListener("pagehide", flush);
    return () => {
      live = false;
      window.removeEventListener("pagehide", flush);
      flush();
      cancel();
    };
  }, []);

  // The tutor and the hazard alert follow the tab on screen.
  const show = useEffectEvent(() => {
    props.onCodeChange(code.current);
    props.onShow?.(result);
  });
  const ready = doc !== null;
  useEffect(() => {
    activeNow.current = active;
    if (active && ready) show();
  }, [active, ready]);

  const load = useEffectEvent((request: TryRequest) => {
    if (preloaded.current === request || !request.code) return;
    preloaded.current = request;
    swapCode({ code: request.code, stdin: stdin.current, mode: task.mode });
  });
  useEffect(() => {
    if (ready && preload) load(preload);
  }, [ready, preload]);

  /** Stops a run still in flight: its worker is terminated and its late result dropped. */
  function cancel() {
    pendingHeld.current = null;
    pendingAnalog.current = null;
    pendingBlynk.current = null;
    inFlight.current?.abort();
  }

  /**
   * Puts another text in the editor. Code the learner wrote goes to the second slot first, on disk as
   * well, so one press brings it back even after a reload.
   */
  function swapCode(next: SavedCode, restoring = false) {
    const filesChanged =
      !sameFiles(filesRef.current, task.starterFiles) &&
      !sameFiles(filesRef.current, next.files);
    const own =
      (code.current.trim() !== "" && code.current !== starter && code.current !== next.code) ||
      filesChanged;
    if (own || restoring) {
      const old = {
        code: own ? code.current : "",
        stdin: stdin.current,
        ...(currentFiles() && { files: currentFiles() }),
      };
      const { mode, nuCompat } = envNow.current;
      setKept(own ? { ...old, ...(sandbox && { mode, compatMode: nuCompat ? "nu-303203" : "strict" }) } : null);
      void codeSlot(lessonKey, task.id, true).save(old.code, old.stdin, envNow.current, old.files);
    }
    cancel();
    if (next.mode && next.mode !== envNow.current.mode) changeMode(next.mode);
    if (next.compatMode) setEnv({ ...envNow.current, nuCompat: next.compatMode === "nu-303203" });
    code.current = next.code;
    if (next.files) {
      syncFiles({ ...next.files });
    }
    setActiveFile(envNow.current.mode === "arduino-esp32" ? "sketch.ino" : "main.c");
    setText(next.code);
    setDoc({ code: next.code, stdin: stdin.current, revision: (doc?.revision ?? 0) + 1 });
    setStepLine(null);
    if (activeNow.current) props.onCodeChange(next.code);
    dirty.current = true;
    flush();
  }

  /** The other machine's results say nothing about this one, so they go. */
  function changeMode(mode: ExecutionProfile) {
    setEnv({ ...envNow.current, mode });
    setResult(null);
    setEchoes([]);
    setTraceStep(null);
    setStepLine(null);
    setTab("");
    if (activeNow.current) props.onShow?.(null);
  }

  /** The Sandbox's mode switch: untouched starter code follows the mode, the learner's own code stays. */
  function chooseMode(mode: ExecutionProfile) {
    const untouched = code.current === starter || code.current.trim() === "";
    changeMode(mode);
    if (untouched) return swapCode({ code: SANDBOX_STARTER[mode], stdin: stdin.current });
    dirty.current = true;
    flush();
  }

  /** Writes pending edits under this tab's own key. */
  function flush() {
    clearTimeout(save.current);
    if (!dirty.current) return;
    dirty.current = false;
    void codeSlot(lessonKey, task.id).save(code.current, stdin.current, envNow.current, currentFiles());
  }

  const persist = () => {
    dirty.current = true;
    clearTimeout(save.current);
    save.current = setTimeout(flush, 400);
  };

  /** Reruns once with the last BTN1, slider and Blynk values queued while the bench was busy, so it matches them. */
  function drainInputs(usedHeld: boolean, usedAnalog: typeof analog, usedBlynk: BlynkInput[]) {
    const held = pendingHeld.current;
    const levels = pendingAnalog.current;
    const blynk = pendingBlynk.current;
    if (held === null && levels === null && blynk === null) return;
    pendingHeld.current = null;
    pendingAnalog.current = null;
    pendingBlynk.current = null;
    void run(held ?? usedHeld, levels ?? usedAnalog, blynk ?? usedBlynk);
  }

  function changeAnalog(gpio: number, raw: number) {
    // Two moves can land in one render, where `analog` is still the older one.
    const levels = { ...(pendingAnalog.current ?? analog), [gpio]: raw };
    setAnalog(levels);
    if (busy) pendingAnalog.current = levels;
    // A drag fires many changes; rerunning code that does not compile would only pile up errors.
    else if (!result?.diagnostics.some((d) => d.severity === "error")) void run(buttonHeld, levels, blynkInputs);
  }

  function changeBlynk(next: BlynkInput[]) {
    setBlynkInputs(next);
    if (busy) pendingBlynk.current = next;
    else if (!result?.diagnostics.some((d) => d.severity === "error")) void run(buttonHeld, analog, next);
  }

  useEffect(() => {
    if (!props.focusPin || envNow.current.mode !== "arduino-esp32") return;
    setTab("bench");
    setAnnounce(`ตรวจขา GPIO ${props.focusPin.gpio} บนโต๊ะทดลอง`);
    requestAnimationFrame(() => {
      panels.current?.scrollIntoView({ block: "start" });
      panels.current?.focus();
    });
  }, [props.focusPin]);

  const markStep = (line: number | null) =>
    setStepLine(code.current === tracedCode.current ? line : null);

  /** Starts an abortable run tied to this code; `current()` is false once cancel() drops it. */
  function begin() {
    const controller = new AbortController();
    inFlight.current = controller;
    return { signal: controller.signal, current: () => !controller.signal.aborted };
  }

  /** Puts a result, or a live program's state so far, on every panel. */
  function present(next: RunResult | null, sourceCode: string) {
    tracedCode.current = sourceCode;
    setResult(next);
    setTraceStep(null);
  }

  /** With arguments it is a rerun for a pressed button, moved slider, or Blynk control, not one the learner asked for. */
  async function run(changed?: boolean, levels = analog, blynk = blynkInputs) {
    if (busy) return;
    const held = changed ?? buttonHeld;
    setBusy("run");
    setStepLine(null);
    setEchoes([]);
    const { signal, current } = begin();
    const compat = nuCompat ? { compatMode: "nu-303203" as const } : {};
    const extraFiles = currentFiles();
    const used: Engine = !circuit && engine === "clang" ? "clang" : "tracer";
    const request: RunRequest = circuit
      ? {
          executionProfile: "arduino-esp32",
          sourceCode: code.current,
          ...(extraFiles && { files: extraFiles }),
          hardwareInputs: {
            maxLoopIterations: scenario?.maxLoopIterations ?? 5,
            loopTickMs: scenario?.loopTickMs,
            startMillis: scenario?.startMillis,
            pinLevels: held ? { 4: "LOW" } : undefined,
            analogLevels: benchTier > 1 ? levels : undefined,
            serialInput: stdin.current || undefined,
            ...(blynk.length > 0 && { blynkInputs: blynk }),
            ...(task.httpRequests && task.httpRequests.length > 0 && { httpRequests: [...task.httpRequests] }),
          },
          ...compat,
        }
      : {
          executionProfile: "standard-c",
          sourceCode: code.current,
          ...(extraFiles && { files: extraFiles }),
          stdin: live ? "" : stdin.current,
          ...compat,
        };
    const runner =
      used === "clang"
        ? clangRunner((done, total) => {
            if (!current()) return;
            const percent = percentOf(done, total);
            setLoading({ percent });
            setAnnounce(loadingText(percent));
          })
        : browserRunner();
    const ask = (partial: RunResult) =>
      new Promise<InputReply>((resolve) => {
        present(partial, request.sourceCode);
        setWaiting(partial.inputRequest);
        answer.current = (reply) => {
          setWaiting(null);
          if (partial.inputRequest?.kind === "line")
            setEchoes((lines) => [...lines, { at: partial.stdout.length, text: reply.text }]);
          resolve(reply);
        };
      });
    if (live) {
      setTab("console");
      present(null, request.sourceCode);
      setResultEngine(used);
    }
    const next = live ? await runInteractive(runner, request, ask, signal) : await runner.run(request, signal);
    setLoading(null);
    setWaiting(null);
    setBusy(null);
    if (!current()) {
      if (signal.reason === STOP) present(next, request.sourceCode);
      return;
    }
    present(next, request.sourceCode);
    setResultEngine(used);
    if (activeNow.current) props.onResult(next, circuit ? benchTier : null);
    setAnnounce(
      next.diagnostics.some((d) => d.severity === "error")
        ? "รันไม่สำเร็จ ดูข้อความจากตัวแปลภาษา"
        : `รันเสร็จ ${next.steps.length} ขั้น`,
    );
    // Dragging a slider reruns the same code many times over: that counts as one use.
    if (!sandbox && !(changed !== undefined && credited.current === request.sourceCode)) void credit(request, next);
    drainInputs(held, levels, blynk);
  }

  /** Counts what a clean run used towards the Codex. */
  async function credit({ sourceCode, executionProfile, compatMode = "strict", files }: RunRequest, next: RunResult) {
    if (next.diagnostics.some((d) => d.severity === "error")) return;
    credited.current = sourceCode;
    const unlocked = await learnerStore().recordCodexUnlocks(
      codexUnlocks(sourceCode, executionProfile, compatMode, lessonKey, files),
    );
    if (unlocked.length) props.onUnlock?.(unlocked);
  }

  async function check() {
    if (busy) return;
    setBusy("checks");
    const { signal, current } = begin();
    // Checks always run on the tracer, whatever engine is picked. The lesson's own stay strict outside the
    // lab-manual track; an exercise follows the compat switch.
    const compat = task.nuLab || (task.id !== MAIN && nuCompat);
    const { outcomes: next } = await runChecks(
      browserRunner(),
      {
        workbenchMode: circuit ? "code-and-circuit" : "code-and-memory",
        layers: { guidedLab: { deterministicChecks: checks } },
      },
      code.current,
      signal,
      compat ? "nu-303203" : undefined,
      currentFiles(),
    );
    setBusy(null);
    if (!current()) return;
    setOutcomes(next);
    setTab("checks");
    if (task.id === MAIN) props.onChecked(next);
    setAnnounce(`ผ่าน ${next.filter((o) => o.passed).length} จาก ${next.length} กรณี`);
    drainInputs(buttonHeld, analog, blynkInputs);
  }

  // A deeper mode adds checks this code has not faced yet, so the old verdict no longer stands.
  const verdict =
    outcomes && checks.every(({ id }) => outcomes.some((o) => o.id === id))
      ? outcomes.filter((o) => checks.some(({ id }) => id === o.id))
      : null;
  /** The toolbar's way to swap code: says so to a screen reader. */
  function swap(next: SavedCode, restoring = false) {
    swapCode(next, restoring);
    setAnnounce(restoring ? "เอาโค้ดเดิมกลับมาแล้ว" : "เปลี่ยนโค้ดในช่องแล้ว");
  }
  const quiet =
    "inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10";
  const compatSwitch = (label: string, note?: ReactNode) => (
    <label className={`flex min-h-11 cursor-pointer gap-3 text-sm ${sandbox ? "items-center" : "items-start"}`}>
      <input
        type="checkbox"
        name="nu-compat"
        checked={nuCompat}
        disabled={busy !== null}
        onChange={(event) => {
          setEnv({ ...env, nuCompat: event.target.checked });
          // Only the Sandbox remembers the switch; a lesson's draft is the learner's code alone.
          if (!sandbox) return;
          dirty.current = true;
          flush();
        }}
        aria-describedby={`${baseId}-compat-help`}
        className="size-5 shrink-0 accent-[var(--color-accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
      <span className="grid gap-1">
        <span className="font-medium">{label}</span>
        <span id={`${baseId}-compat-help`} className={sandbox ? "sr-only" : "text-xs leading-5 text-ink-muted"}>
          {COMPAT_HELP[env.mode]} {note}
        </span>
      </span>
    </label>
  );

  const enginePicker = (
    <fieldset className="grid content-start gap-2" aria-describedby={`${baseId}-engine-help`}>
      <legend className="mb-1 text-sm font-medium">ตัวรันโค้ด</legend>
      <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-hairline bg-surface p-1">
        {ENGINES.map((e) => (
          <label key={e.id} className={`px-2 ${SEGMENT_CLASS}`}>
            <input
              type="radio"
              name={`${baseId}-engine`}
              value={e.id}
              checked={engine === e.id}
              disabled={busy !== null}
              onChange={() => setEngine(e.id)}
              className="sr-only"
            />
            {e.label}
          </label>
        ))}
      </div>
      <p id={`${baseId}-engine-help`} role="status" className="text-xs leading-5 text-ink-muted tabular-nums">
        {loading === null
          ? ENGINES.find((e) => e.id === engine)?.captionTh
          : loadingText(loading.percent)}
      </p>
    </fieldset>
  );

  const outcome = (
    <>
      {result?.exitCode !== undefined && (
        <p className="font-mono text-xs text-ink-muted tabular-nums">โปรแกรมจบด้วย exit code {result.exitCode}</p>
      )}
      <Diagnostics result={result} />
    </>
  );

  const button =
    "inline-flex min-h-11 items-center gap-2 rounded-[8px] px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98] md:min-h-10";

  return (
    // Given 1024 px, as in the expanded bench, the code keeps the left half and its results move beside it.
    <div className="grid min-w-0 grid-cols-1 gap-3 @5xl:grid-cols-2 @5xl:grid-rows-[auto_auto_auto_auto_auto_1fr] @5xl:gap-x-6">
      <div className="grid gap-2">
        {task.titleTh && (
          <div className="grid gap-1">
            <h3 className="text-base leading-7 font-medium">
              {task.titleTh}
              {(task.minTier ?? 1) > 1 && (
                <span className="ml-2 text-xs font-normal text-ink-muted">
                  ระดับ{MASTERY_TIERS.find((t) => t.tier === task.minTier)?.label}
                </span>
              )}
            </h3>
            {task.descriptionTh && <p className="text-sm leading-6 text-ink-secondary">{task.descriptionTh}</p>}
          </div>
        )}
        {sandbox && (
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <legend className="sr-only">โหมดของ Sandbox</legend>
            <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-hairline bg-surface p-1">
              {SANDBOX_MODES.map(({ mode, label }) => (
                <label key={mode} className={`px-3 ${SEGMENT_CLASS}`}>
                  <input
                    type="radio"
                    name={`${baseId}-mode`}
                    value={mode}
                    checked={env.mode === mode}
                    disabled={busy !== null}
                    onChange={() => chooseMode(mode)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            {compatSwitch("NU 303203 Compat")}
          </fieldset>
        )}
        <p className="text-xs leading-5 text-ink-muted">
          {circuit
            ? "ผลรันมาจากบอร์ดจำลองในเบราว์เซอร์ ถ้ามี ESP32 ให้เสียบสาย USB แล้วเปิดแท็บบอร์ดจริง"
            : engine === "clang"
              ? "โค้ดผ่านคอมไพเลอร์ clang 22 จริงแล้วรันในเบราว์เซอร์ ยังไม่ได้ทดสอบบนเครื่องของคุณ"
              : "โค้ดรันในตัวจำลองบนเบราว์เซอร์ ยังไม่ได้คอมไพล์ด้วย gcc บนเครื่องของคุณ"}
        </p>
        {tier > 1 && (
          <p data-slot="evidence" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-ink-secondary">
            <EvidenceTag tier="E3" />
            {circuit ? "ผลจากการจำลอง ถ้าอยากได้ E1 ต้องวัดจากบอร์ดจริง" : "ผลจากการจำลอง ยังไม่ใช่ E1 จากเครื่องจริง"}
            {tier === 3 && result && (
              <span data-slot="run-detail" className="font-mono text-ink-muted tabular-nums">
                {[
                  env.mode,
                  nuCompat ? "nu-303203" : "strict",
                  resultEngine === "clang" ? "clang 22" : `${result.steps.length} ขั้น`,
                  `stdout ${new TextEncoder().encode(result.stdout).length} B`,
                ].join(" · ")}
              </span>
            )}
          </p>
        )}
      </div>

      {/* Heights that leave stdout, or LED1 under a safety warning, above a 900 px fold. */}
      <div className="min-w-0">
        {fileNames.length > 0 && (() => {
          const allFiles = [mainFileName, ...fileNames];
          const selectedFile = allFiles.includes(activeFile) ? activeFile : mainFileName;
          return (
            <div role="tablist" aria-label="ไฟล์ในโปรเจกต์" className="mb-1 flex gap-1 overflow-x-auto border-b border-hairline">
              {allFiles.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={selectedFile === name}
                  tabIndex={selectedFile === name ? 0 : -1}
                  onClick={() => setActiveFile(name)}
                  onKeyDown={(event) => {
                    const next = tabAfter(event, allFiles, i);
                    if (next) setActiveFile(next);
                  }}
                  className={TAB_CLASS}
                >
                  {name}
                </button>
              ))}
            </div>
          );
        })()}
        <div className={circuit ? "h-[320px]" : "h-[360px]"}>
          {doc ? (
            (() => {
              const isMainFile = activeFile === mainFileName || !fileNames.includes(activeFile);
              const editorCode = isMainFile ? code.current : (filesRef.current[activeFile] ?? "");
              return (
                <CodeEditor
                  key={`${doc.revision}:${isMainFile ? mainFileName : activeFile}`}
                  initialCode={editorCode}
                  label={isMainFile ? (circuit ? "สเก็ตช์ ESP32 (.ino)" : "โปรแกรมภาษา C (main.c)") : `ไฟล์ประกอบ (${activeFile})`}
                  onChange={(value) => {
                    if (isMainFile) {
                      code.current = value;
                      startTransition(() => setText(value));
                      setStepLine(null);
                      if (active) props.onCodeChange(value);
                    } else {
                      const nextFiles = { ...filesRef.current, [activeFile]: value };
                      filesRef.current = nextFiles;
                      startTransition(() => setFilesState(nextFiles));
                      setStepLine(null);
                    }
                    persist();
                  }}
                  onRun={() => void run()}
                  activeLine={
                    isMainFile && (tab === "memory" || tab === "trace" || (tab === "flow" && traceStep !== null))
                      ? stepLine
                      : null
                  }
                />
              );
            })()
          ) : (
            <div className="h-full rounded-[8px] border border-hairline bg-surface" aria-busy="true" />
          )}
        </div>
        <p className="mt-1 text-xs leading-4 text-ink-muted">
          Tab / Shift+Tab ย่อหน้า · Esc แล้ว Tab ออกจากช่องโค้ด
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          ref={runButton}
          type="button"
          onClick={() => void run()}
          disabled={!doc || busy !== null}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          className={`${button} bg-ink-primary text-canvas hover:bg-ink-secondary`}
        >
          <PlayIcon size={16} strokeWidth={1.5} aria-hidden />
          {busy === "run" ? "กำลังรัน" : "รัน"}
          <kbd className="rounded-[4px] border border-current px-1 font-mono text-xs opacity-80">
            Ctrl/Cmd + Enter
          </kbd>
        </button>
        {checks.length > 0 && (
          <button
            type="button"
            onClick={() => void check()}
            disabled={!doc || busy !== null}
            className={`${button} border border-hairline-strong bg-raised hover:border-accent`}
          >
            <ListChecksIcon size={16} strokeWidth={1.5} aria-hidden />
            {busy === "checks" ? "กำลังตรวจ" : "ตรวจชุดทดสอบ"}
          </button>
        )}
        {tier === 3 && (
          <button type="button" disabled={!doc} onClick={() => swap({ code: "", stdin: "" })} className={quiet}>
            เริ่มจากไฟล์ว่าง
          </button>
        )}
        {(tier === 3 || sandbox) && (
          <button
            type="button"
            disabled={!doc}
            onClick={() =>
              swap({
                code: starter,
                stdin: "",
                ...(task.starterFiles && { files: { ...task.starterFiles } }),
              })
            }
            className={quiet}
          >
            คืนโค้ดตั้งต้น
          </button>
        )}
        {kept && (
          <button
            type="button"
            onClick={() => {
              swap(kept, true);
              runButton.current?.focus();
            }}
            className={quiet}
          >
            เอาโค้ดเดิมกลับมา
          </button>
        )}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>

      {/* มืออาชีพ has the compiler choice in sight; nothing of clang loads before a run asks for it. */}
      {!circuit && tier === 3 && enginePicker}
      {(circuit ? task.nuLab : !sandbox || tier < 3) && (
        <details data-slot="runner-settings" className="group">
          <summary className="flex min-h-11 w-fit max-w-full cursor-pointer list-none items-center gap-2 rounded-[8px] text-sm focus-visible:outline-2 focus-visible:outline-accent md:min-h-8 [&::-webkit-details-marker]:hidden">
            <ChevronDownIcon
              size={16}
              strokeWidth={1.5}
              aria-hidden
              className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            />
            <span className="shrink-0 font-medium">ตั้งค่าตัวรันขั้นสูง</span>
            <span className="min-w-0 text-xs leading-5 text-ink-muted tabular-nums">
              {loading === null
                ? `${ENGINES.find((e) => e.id === engine)?.label}${nuCompat ? " · NU 303203" : ""}`
                : loadingText(loading.percent)}
            </span>
          </summary>
          <div className="grid gap-4 pt-2 pb-1">
            {!circuit && tier < 3 && enginePicker}
            {!sandbox &&
              compatSwitch(
                "โหมดเข้ากันได้กับสมุดแล็บ NU 303203",
                task.id === MAIN && !task.nuLab && "ส่วนปุ่มตรวจชุดทดสอบยังตรวจตามมาตรฐานเสมอ",
              )}
          </div>
        </details>
      )}

      <div className="grid min-w-0 grid-cols-1 content-start gap-3 @5xl:col-start-2 @5xl:row-span-6 @5xl:row-start-1">
        <div role="tablist" aria-label="แผงโต๊ะทดลอง" className="flex gap-1 overflow-x-auto border-b border-hairline">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              id={`${baseId}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`${baseId}-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(event) => {
                const next = tabAfter(event, tabs, i);
                if (!next) return;
                setTab(next.id);
                document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
              }}
              className={TAB_CLASS}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div ref={panels} tabIndex={-1} className="outline-none">
          {circuit ? (
            <>
              <div
                role="tabpanel"
                id={`${baseId}-panel-bench`}
                aria-labelledby={`${baseId}-tab-bench`}
                hidden={tab !== "bench"}
                className="min-w-0"
              >
                <Esp32Breadboard
                  pinCommands={result?.pinCommands}
                  startMillis={scenario?.startMillis}
                  elapsedMs={result?.steps.at(-1)?.clockMs}
                  author={BRAND_CONFIG.name}
                  benchTier={benchTier}
                  requiredPins={task.requiredPins}
                  hardwareEvents={result?.hardwareEvents}
                  networkEvents={result?.networkEvents}
                  blynkInputs={blynkInputs}
                  onBlynkInputsChange={changeBlynk}
                  analogLevels={benchTier > 1 ? analog : undefined}
                  onAnalogChange={changeAnalog}
                  onButtonChange={(pressed) => {
                    setButtonHeld(pressed);
                    if (busy) pendingHeld.current = pressed;
                    else void run(pressed);
                  }}
                />
              </div>
              <div
                role="tabpanel"
                id={`${baseId}-panel-trace`}
                aria-labelledby={`${baseId}-tab-trace`}
                hidden={tab !== "trace"}
                className="grid gap-4"
              >
                <MemoryView result={result} bits trace={trace} onStepLineChange={markStep} onInspect={props.onInspect} />
                {result?.pinCommands.length ? (
                  <ol className="grid gap-1 font-mono text-xs tabular-nums" aria-label="ลำดับคำสั่งที่ขา GPIO">
                    {result.pinCommands.map((c, i) => (
                      <li
                        // biome-ignore lint/suspicious/noArrayIndexKey: commands are a time-ordered log
                        key={i}
                        className="flex gap-3"
                      >
                        <span className="w-16 text-ink-muted">{c.atMs} ms</span>
                        <span className="rounded-[4px] border border-hairline px-1">GPIO {c.pin}</span>
                        <span>{c.op === "pinMode" ? `pinMode ${c.mode}` : c.level}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div
                role="tabpanel"
                id={`${baseId}-panel-console`}
                aria-labelledby={`${baseId}-tab-console`}
                hidden={tab !== "console"}
                className="@container grid grid-cols-1 gap-4"
              >
                <fieldset className="grid gap-1" aria-describedby={engine === "clang" ? `${baseId}-input-help` : undefined}>
                  <legend className="sr-only">วิธีป้อนข้อมูลให้โปรแกรม</legend>
                  <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-hairline bg-surface p-1">
                    {INPUT_MODES.map(({ id, label }) => (
                      <label key={id} className={`px-2 ${SEGMENT_CLASS}`}>
                        <input
                          type="radio"
                          name={`${baseId}-input`}
                          value={id}
                          checked={live === (id === "live")}
                          disabled={busy !== null || engine === "clang"}
                          onChange={() => setInputMode(id)}
                          className="sr-only"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {engine === "clang" && (
                    <p id={`${baseId}-input-help`} className="text-xs leading-5 text-ink-muted">
                      Clang WASM รับได้เฉพาะข้อมูลที่ป้อนล่วงหน้า ถ้าอยากพิมพ์โต้ตอบ ก็เปลี่ยนตัวรันเป็นตัวจำลองเร็ว
                    </p>
                  )}
                </fieldset>
                {live && (
                  <div className="grid min-w-0 grid-cols-1 gap-2">
                    <LiveTerminal
                      result={result}
                      echoes={echoes}
                      running={busy === "run"}
                      waiting={waiting}
                      onReply={(reply) => answer.current(reply)}
                      onStop={() => inFlight.current?.abort(STOP)}
                    />
                    {outcome}
                  </div>
                )}
                <div hidden={live} className="grid grid-cols-1 gap-4 @lg:grid-cols-2">
                  <label className="grid content-start gap-2 text-sm">
                    <span className="font-medium">ข้อมูลที่ป้อนให้โปรแกรมทาง stdin</span>
                    <textarea
                      id={`${baseId}-stdin`}
                      name="stdin"
                      rows={3}
                      defaultValue={doc?.stdin}
                      key={doc ? "ready" : "loading"}
                      onChange={(event) => {
                        stdin.current = event.target.value;
                        persist();
                      }}
                      className="min-h-11 rounded-[8px] border border-hairline bg-canvas p-3 font-mono text-sm focus-visible:outline-2 focus-visible:outline-accent"
                    />
                  </label>
                  <div className="grid min-w-0 content-start gap-2 text-sm">
                    <h3 className="font-medium">stdout</h3>
                    <pre className="min-h-16 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">
                      {result?.stdout}
                    </pre>
                    {!live && outcome}
                  </div>
                </div>
                <div className="grid gap-2 text-sm">
                  <h3 className="font-medium">คิวบัฟเฟอร์ของ stdin</h3>
                  {result?.stdinBufferSnapshots.length ? (
                    <ol className="grid divide-y divide-hairline border-y border-hairline">
                      {result.stdinBufferSnapshots.map((s, i) => (
                        <li
                          // biome-ignore lint/suspicious/noArrayIndexKey: reads are a time-ordered log
                          key={i}
                          className="grid gap-1 py-2"
                        >
                          <span className="font-mono text-xs text-ink-muted">
                            {s.call}() บรรทัด {s.line}
                          </span>
                          <BufferChips text={s.before} />
                          <BufferChips text={s.after} />
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-ink-secondary">
                      {result && resultEngine === "clang"
                        ? CLANG_NO_TRACE
                        : "โปรแกรมยังไม่ได้อ่านจาก stdin"}
                    </p>
                  )}
                  {/* libc reads stdin ahead into its own buffer, so Tier B's leftover is not exact. */}
                  {result && resultEngine === "tracer" && (
                    <p className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      เหลือในบัฟเฟอร์ <BufferChips text={result.stdinRemaining} />
                    </p>
                  )}
                </div>
              </div>
              <div
                role="tabpanel"
                id={`${baseId}-panel-memory`}
                aria-labelledby={`${baseId}-tab-memory`}
                hidden={tab !== "memory"}
              >
                {result && resultEngine === "clang" ? (
                  <p className="text-sm leading-6 text-ink-secondary">{CLANG_NO_TRACE}</p>
                ) : (
                  <MemoryView result={result} trace={trace} onStepLineChange={markStep} onInspect={props.onInspect} />
                )}
              </div>
            </>
          )}
          <div
            role="tabpanel"
            id={`${baseId}-panel-flow`}
            aria-labelledby={`${baseId}-tab-flow`}
            hidden={tab !== "flow"}
            className="grid min-w-0 grid-cols-1 gap-3"
          >
            {result && resultEngine === "clang" && (
              <p className="text-sm leading-6 text-ink-secondary">{CLANG_NO_TRACE}</p>
            )}
            {doc && (
              <FlowchartView
                code={text}
                mode={env.mode}
                compatMode={nuCompat ? "nu-303203" : "strict"}
                files={filesState}
                result={resultEngine === "tracer" ? result : null}
                resultCode={tracedCode.current}
                step={traceStep}
                onSelectStep={setTraceStep}
              />
            )}
          </div>
          <div
            role="tabpanel"
            id={`${baseId}-panel-checks`}
            aria-labelledby={`${baseId}-tab-checks`}
            hidden={tab !== "checks"}
            className="grid gap-4"
          >
            {circuit && (
              <div className="grid gap-2 text-sm">
                <h3 className="font-medium">Serial Monitor</h3>
                <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-ink-secondary">ข้อความที่ส่งเข้าบอร์ด</span>
                  <input
                    key={doc ? "ready" : "loading"}
                    type="text"
                    name="serial-input"
                    defaultValue={doc?.stdin}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="เช่น 1 หรือ 12"
                    onChange={(event) => {
                      stdin.current = event.target.value;
                      persist();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void run();
                    }}
                    className="min-h-11 min-w-0 flex-1 basis-40 rounded-[8px] border border-hairline bg-canvas px-3 font-mono text-sm placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-accent md:min-h-10"
                  />
                </label>
                <pre className="min-h-16 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">
                  {result?.stdout.replaceAll("\r\n", "\n")}
                </pre>
                <Diagnostics result={result} />
              </div>
            )}
            {checks.length > 0 && <Checks outcomes={verdict} count={checks.length} total={task.checks.length} />}
          </div>
          {circuit && (
            <div
              role="tabpanel"
              id={`${baseId}-panel-board`}
              aria-labelledby={`${baseId}-tab-board`}
              hidden={tab !== "board"}
              className="min-w-0"
            >
              <WebSerialPanel />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
