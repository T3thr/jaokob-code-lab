"use client";

import type { RunRequest, RunResult } from "@cp/code-runner";
import { BENCH_TIER2_ANALOG } from "@cp/circuit-sim";
import { Esp32Breadboard } from "@cp/circuit-sim/react";
import { parseBenchScenario } from "@cp/curriculum-schema";
import { ChevronDownIcon, ListChecksIcon, PlayIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import { type CheckOutcome, profileOf, runChecks } from "@/lib/checks";
import { learnerStore } from "@/lib/db";
import { browserRunner, clangRunner } from "@/lib/runner";
import { CodeEditor } from "./CodeEditor";
import { MemoryView } from "./MemoryView";
import type { ClientLesson } from "./types";
import { WebSerialPanel } from "./WebSerialPanel";

type Tab = { id: string; label: string };
const MEMORY_TABS: Tab[] = [
  { id: "console", label: "คอนโซล" },
  { id: "memory", label: "หน่วยความจำ" },
  { id: "checks", label: "ผลตรวจ" },
];
const CIRCUIT_TABS: Tab[] = [
  { id: "bench", label: "บอร์ด ESP32" },
  { id: "trace", label: "หน่วยความจำและบิต" },
  { id: "checks", label: "Serial และผลตรวจ" },
  { id: "board", label: "บอร์ดจริง (E1)" },
];

type Engine = "tracer" | "clang";
/** standard-c engines (DR-W5-002): the Tier A tracer by default, real clang only when chosen. */
const ENGINES: { id: Engine; label: string; captionTh: string }[] = [
  {
    id: "tracer",
    label: "ตัวจำลองเร็ว Tier A",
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
  "ผลรอบนี้มาจากคอมไพเลอร์ Clang WASM ซึ่งไม่บันทึกคิว stdin และหน่วยความจำทีละขั้น ถ้าอยากดูส่วนนี้ ก็รันด้วยตัวจำลอง Tier A";

/** Whole percent of the compiler downloaded, or null while the total size is unknown. */
const percentOf = (done: number, total: number): number | null =>
  total > 0 && Number.isFinite(done / total)
    ? Math.min(100, Math.max(0, Math.floor((done / total) * 100)))
    : null;
const loadingText = (percent: number | null) =>
  percent === null
    ? "กำลังโหลดคอมไพเลอร์ (ครั้งแรกราว 104 MB)"
    : `กำลังโหลดคอมไพเลอร์ ${percent}% (ครั้งแรกราว 104 MB)`;

const focusRing =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";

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
          {char === "\n" ? "\\n" : char === " " ? "␠" : char}
        </span>
      ))}
    </span>
  );
}

function Diagnostics({ result }: { result: RunResult | null }) {
  if (!result?.diagnostics.length) return null;
  return (
    <ul className="grid gap-1 font-mono text-xs" aria-label="ข้อความจากตัวแปลภาษา">
      {result.diagnostics.map((d, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: diagnostics have no id and never reorder
          key={i}
          className={d.severity === "error" ? "text-danger" : "text-warn"}
        >
          {d.line > 0 ? `บรรทัด ${d.line}:${d.column} ` : ""}
          {d.severity} · {d.message}
        </li>
      ))}
    </ul>
  );
}

function Checks({ outcomes }: { outcomes: CheckOutcome[] | null }) {
  if (!outcomes)
    return (
      <p className="text-sm leading-6 text-ink-secondary">
        กดตรวจชุดทดสอบเพื่อรันโค้ดของคุณกับทุกกรณีในบทนี้ ผลที่ได้มาจากการจำลอง (หลักฐาน E3)
      </p>
    );
  const passed = outcomes.filter((o) => o.passed).length;
  return (
    <div className="grid gap-3">
      <p className="font-mono text-sm tabular-nums">
        ผ่าน {passed}/{outcomes.length} กรณี · E3
      </p>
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

export interface WorkbenchProps {
  lessonKey: string;
  lesson: ClientLesson;
  starterCode: string;
  onCodeChange: (code: string) => void;
  onResult: (result: RunResult) => void;
  onChecked: (outcomes: CheckOutcome[]) => void;
  /** The learner moved through the memory trace of a run. */
  onInspect?: () => void;
  /** A GPIO the tutor asked to inspect; the nonce repeats a request for the same pin. */
  focusPin: { gpio: number; nonce: number } | null;
}

/**
 * The adaptive workbench (DR-W4-003): code-and-memory shows the stdin/stdout console, the stdin
 * buffer queue and the memory visualizer with no breadboard; code-and-circuit shows the Virtual
 * ESP32 Bench, the memory/bitwise trace, the Serial monitor and the real board over USB (E1).
 */
export function Workbench(props: WorkbenchProps) {
  const { lesson, lessonKey } = props;
  const circuit = lesson.workbenchMode === "code-and-circuit";
  const tabs = circuit ? CIRCUIT_TABS : MEMORY_TABS;
  const [tab, setTab] = useState(tabs[0]?.id ?? "checks");
  const [doc, setDoc] = useState<{ code: string; stdin: string } | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [outcomes, setOutcomes] = useState<CheckOutcome[] | null>(null);
  const [busy, setBusy] = useState<"run" | "checks" | null>(null);
  const [buttonHeld, setButtonHeld] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [engine, setEngine] = useState<Engine>("tracer");
  /** The engine that produced `result`, which may differ from the one selected now. */
  const [resultEngine, setResultEngine] = useState<Engine>("tracer");
  const [nuCompat, setNuCompat] = useState(false);
  /** While a Tier B run waits for the compiler: percent downloaded, or null when the size is unknown. */
  const [loading, setLoading] = useState<{ percent: number | null } | null>(null);
  /** Bumped when the learner leaves the lesson, so a run still in flight drops its late callbacks. */
  const generation = useRef(0);
  const inFlight = useRef<AbortController | null>(null);
  const code = useRef("");
  const stdin = useRef("");
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Edits the debounce has not written yet; leaving the lesson or the page writes them at once. */
  const dirty = useRef(false);
  /** A BTN1 change made while a run or check is in flight; the latest one reruns when it ends. */
  const pendingHeld = useRef<boolean | null>(null);
  /** Same for the Tier 2 sensor sliders. */
  const pendingAnalog = useRef<Readonly<Record<number, number>> | null>(null);
  const panels = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const firstCheck = lesson.layers.guidedLab.deterministicChecks[0];
  const scenario = circuit && firstCheck ? parseBenchScenario(firstCheck.id) : undefined;
  const benchTier = "benchTier" in lesson.layers.guidedLab ? lesson.layers.guidedLab.benchTier : 1;
  const lessonAnalog = { ...BENCH_TIER2_ANALOG, ...scenario?.analogLevels };
  const [analog, setAnalog] = useState<Readonly<Record<number, number>>>(lessonAnalog);
  /** Source line of the memory stepper's current step, for the editor; null marks nothing. */
  const [stepLine, setStepLine] = useState<number | null>(null);
  /** The code `result` came from: once the editor differs, the trace's line numbers mean nothing in it. */
  const tracedCode = useRef<string | null>(null);
  const [shownLesson, setShownLesson] = useState(lessonKey);
  if (shownLesson !== lessonKey) {
    setShownLesson(lessonKey);
    setAnalog(lessonAnalog);
    setStepLine(null);
  }

  // The saved draft wins over the starter; the editor mounts once it is known.
  // biome-ignore lint/correctness/useExhaustiveDependencies: load once per lesson, later prop changes must not reset the editor
  useEffect(() => {
    let live = true;
    void learnerStore()
      .loadDraft(lessonKey)
      .then((draft) => {
        if (!live) return;
        const initial = {
          code: draft?.code ?? props.starterCode,
          stdin: draft?.stdin ?? (firstCheck && "stdin" in firstCheck ? firstCheck.stdin : ""),
        };
        code.current = initial.code;
        stdin.current = initial.stdin;
        props.onCodeChange(initial.code);
        setDoc(initial);
      });
    window.addEventListener("pagehide", flush);
    return () => {
      live = false;
      window.removeEventListener("pagehide", flush);
      flush();
      // Leaving the lesson stops a run still in flight (its worker is terminated).
      generation.current++;
      pendingHeld.current = null;
      pendingAnalog.current = null;
      inFlight.current?.abort();
    };
  }, [lessonKey]);

  /** Writes pending edits under this render's lesson key, so a lesson switch saves the old lesson. */
  function flush() {
    clearTimeout(save.current);
    if (!dirty.current) return;
    dirty.current = false;
    void learnerStore().saveDraft(lessonKey, code.current, stdin.current);
  }

  const persist = () => {
    dirty.current = true;
    clearTimeout(save.current);
    save.current = setTimeout(flush, 400);
  };

  /** Reruns once with the last BTN1 and slider values queued while the bench was busy, so it matches them. */
  function drainInputs(usedHeld: boolean, usedAnalog: typeof analog) {
    const held = pendingHeld.current;
    const levels = pendingAnalog.current;
    if (held === null && levels === null) return;
    pendingHeld.current = null;
    pendingAnalog.current = null;
    void run(held ?? usedHeld, levels ?? usedAnalog);
  }

  function changeAnalog(gpio: number, raw: number) {
    // Two moves can land in one render, where `analog` is still the older one.
    const levels = { ...(pendingAnalog.current ?? analog), [gpio]: raw };
    setAnalog(levels);
    if (busy) pendingAnalog.current = levels;
    // A drag fires many changes; rerunning code that does not compile would only pile up errors.
    else if (!result?.diagnostics.some((d) => d.severity === "error")) void run(buttonHeld, levels);
  }

  useEffect(() => {
    if (!props.focusPin) return;
    setTab("bench");
    setAnnounce(`ตรวจขา GPIO ${props.focusPin.gpio} บนโต๊ะทดลอง`);
    requestAnimationFrame(() => {
      panels.current?.scrollIntoView({ block: "start" });
      panels.current?.focus();
    });
  }, [props.focusPin]);

  const markStep = (line: number | null) =>
    setStepLine(code.current === tracedCode.current ? line : null);

  /** Starts an abortable run tied to this lesson; `current()` is false once the learner leaves it. */
  function begin() {
    const session = generation.current;
    const controller = new AbortController();
    inFlight.current = controller;
    return { signal: controller.signal, current: () => session === generation.current };
  }

  async function run(held = buttonHeld, levels = analog) {
    if (busy) return;
    setBusy("run");
    setStepLine(null);
    const { signal, current } = begin();
    const used: Engine = !circuit && engine === "clang" ? "clang" : "tracer";
    const request: RunRequest = circuit
      ? {
          executionProfile: "arduino-esp32",
          sourceCode: code.current,
          hardwareInputs: {
            maxLoopIterations: scenario?.maxLoopIterations ?? 5,
            loopTickMs: scenario?.loopTickMs,
            startMillis: scenario?.startMillis,
            pinLevels: held ? { 4: "LOW" } : undefined,
            analogLevels: benchTier > 1 ? levels : undefined,
          },
        }
      : {
          executionProfile: profileOf(lesson),
          sourceCode: code.current,
          stdin: stdin.current,
          ...(nuCompat ? { compatMode: "nu-303203" as const } : {}),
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
    const next = await runner.run(request, signal);
    setLoading(null);
    setBusy(null);
    if (!current()) return;
    tracedCode.current = request.sourceCode;
    setResult(next);
    setResultEngine(used);
    props.onResult(next);
    setAnnounce(
      next.diagnostics.some((d) => d.severity === "error")
        ? "รันไม่สำเร็จ ดูข้อความจากตัวแปลภาษา"
        : `รันเสร็จ ${next.steps.length} ขั้น`,
    );
    drainInputs(held, levels);
  }

  async function check() {
    if (busy) return;
    setBusy("checks");
    const { signal, current } = begin();
    // Lesson checks stay on the strict Tier A tracer whatever engine or mode the learner picked.
    const { outcomes: next } = await runChecks(browserRunner(), lesson, code.current, signal);
    setBusy(null);
    if (!current()) return;
    setOutcomes(next);
    setTab("checks");
    props.onChecked(next);
    setAnnounce(`ผ่าน ${next.filter((o) => o.passed).length} จาก ${next.length} กรณี`);
    drainInputs(buttonHeld, analog);
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const to = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : index + step;
    if (to === index || (!step && event.key !== "Home" && event.key !== "End")) return;
    event.preventDefault();
    const target = tabs[(to + tabs.length) % tabs.length];
    if (!target) return;
    setTab(target.id);
    document.getElementById(`${baseId}-tab-${target.id}`)?.focus();
  }

  const button =
    "inline-flex min-h-11 items-center gap-2 rounded-[8px] px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98] md:min-h-10";

  return (
    <section id="workbench" aria-labelledby={`${baseId}-title`} className="grid min-w-0 grid-cols-1 gap-3">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${baseId}-title`} className="text-lg font-medium">
          โต๊ะทดลอง
        </h2>
        <p className="text-xs leading-5 text-ink-muted">
          {circuit
            ? "ผลรันมาจากบอร์ดจำลองในเบราว์เซอร์ (หลักฐาน E3) ส่วนแท็บบอร์ดจริงอ่านจาก ESP32 ผ่านสาย USB (หลักฐาน E1)"
            : engine === "clang"
              ? "โค้ดคอมไพล์ด้วย clang 22 แล้วรันเป็น WebAssembly ในเบราว์เซอร์ (หลักฐาน E3) ยังไม่ได้ทดสอบบนเครื่องจริง"
              : "โค้ดรันในเครื่องจำลองบนเบราว์เซอร์ (หลักฐาน E3) ยังไม่ได้คอมไพล์ด้วย gcc บนเครื่องจริง"}
        </p>
      </header>

      {/* Heights that leave stdout, or LED1 under a safety warning, above a 900 px fold. */}
      <div className="min-w-0">
        <div className={circuit ? "h-[320px]" : "h-[360px]"}>
          {doc ? (
            <CodeEditor
              key={lessonKey}
              initialCode={doc.code}
              label={circuit ? "สเก็ตช์ ESP32 (.ino)" : "โปรแกรมภาษา C (main.c)"}
              onChange={(value) => {
                code.current = value;
                setStepLine(null);
                props.onCodeChange(value);
                persist();
              }}
              onRun={() => void run()}
              activeLine={tab === "memory" || tab === "trace" ? stepLine : null}
            />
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
        <button
          type="button"
          onClick={() => void check()}
          disabled={!doc || busy !== null}
          className={`${button} border border-hairline-strong bg-raised hover:border-accent`}
        >
          <ListChecksIcon size={16} strokeWidth={1.5} aria-hidden />
          {busy === "checks" ? "กำลังตรวจ" : "ตรวจชุดทดสอบ"}
        </button>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>

      {!circuit && (
        <details className="group">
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
            <fieldset className="grid content-start gap-2" aria-describedby={`${baseId}-engine-help`}>
              <legend className="mb-1 text-sm font-medium">ตัวรันโค้ด</legend>
              <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-hairline bg-surface p-1">
                {ENGINES.map((e) => (
                  <label
                    key={e.id}
                    className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[8px] px-2 text-center text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:bg-raised has-[:checked]:text-ink-primary has-[:disabled]:cursor-not-allowed md:min-h-10 ${focusRing}`}
                  >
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
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={nuCompat}
                disabled={busy !== null}
                onChange={(event) => setNuCompat(event.target.checked)}
                aria-describedby={`${baseId}-compat-help`}
                className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
              <span className="grid gap-1">
                <span className="font-medium">โหมดเข้ากันได้กับสมุดแล็บ NU 303203</span>
                <span id={`${baseId}-compat-help`} className="text-xs leading-5 text-ink-muted">
                  รันโค้ดแบบสมุดแล็บได้ ทั้ง main() ที่ไม่ระบุชนิดค่าคืน conio.h และ getch() พร้อมคำเตือนว่ามาตรฐาน ISO C11 เขียนแบบไหน
                  ส่วนปุ่มตรวจชุดทดสอบยังใช้ตัวจำลอง Tier A ตามมาตรฐานเสมอ
                </span>
              </span>
            </label>
          </div>
        </details>
      )}

      <div className="grid grid-cols-1 gap-3">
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
              onKeyDown={(event) => onTabKey(event, i)}
              className="min-h-11 shrink-0 border-b-2 border-transparent px-3 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary aria-selected:border-accent aria-selected:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent md:min-h-10"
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
                  hardwareEvents={result?.hardwareEvents}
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
                <MemoryView result={result} bits onStepLineChange={markStep} onInspect={props.onInspect} />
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
                <div className="grid grid-cols-1 gap-4 @lg:grid-cols-2">
                  <label className="grid content-start gap-2 text-sm">
                    <span className="font-medium">ข้อมูลที่ป้อนให้โปรแกรมทาง stdin</span>
                    <textarea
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
                    {result?.exitCode !== undefined && (
                      <p className="font-mono text-xs text-ink-muted tabular-nums">
                        โปรแกรมจบด้วย exit code {result.exitCode}
                      </p>
                    )}
                    <Diagnostics result={result} />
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
                  <MemoryView result={result} onStepLineChange={markStep} onInspect={props.onInspect} />
                )}
              </div>
            </>
          )}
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
                <pre className="min-h-16 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">
                  {result?.stdout.replaceAll("\r\n", "\n")}
                </pre>
                <Diagnostics result={result} />
              </div>
            )}
            <Checks outcomes={outcomes} />
          </div>
          {circuit && (
            <div
              role="tabpanel"
              id={`${baseId}-panel-board`}
              aria-labelledby={`${baseId}-tab-board`}
              hidden={tab !== "board"}
              className="min-w-0"
            >
              {/* Keyed so a lesson switch closes the old session and frees its port. */}
              <WebSerialPanel key={lessonKey} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
