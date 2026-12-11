"use client";

import type { RunRequest, RunResult } from "@cp/code-runner";
import { Esp32Breadboard } from "@cp/circuit-sim/react";
import { parseBenchScenario } from "@cp/curriculum-schema";
import { ListChecksIcon, PlayIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import { type CheckOutcome, profileOf, runChecks } from "@/lib/checks";
import { learnerStore } from "@/lib/db";
import { browserRunner } from "@/lib/runner";
import { CodeEditor } from "./CodeEditor";
import { MemoryView } from "./MemoryView";
import type { ClientLesson } from "./types";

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
];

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
  /** A GPIO the tutor asked to inspect; the nonce repeats a request for the same pin. */
  focusPin: { gpio: number; nonce: number } | null;
}

/**
 * The adaptive workbench (DR-W4-003): code-and-memory shows the stdin/stdout console, the stdin
 * buffer queue and the memory visualizer with no breadboard; code-and-circuit shows the Virtual
 * ESP32 Bench, the memory/bitwise trace and the Serial monitor.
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
  const code = useRef("");
  const stdin = useRef("");
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Edits the debounce has not written yet; leaving the lesson or the page writes them at once. */
  const dirty = useRef(false);
  /** A BTN1 change made while a run or check is in flight; the latest one reruns when it ends. */
  const pendingHeld = useRef<boolean | null>(null);
  const panels = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const firstCheck = lesson.layers.guidedLab.deterministicChecks[0];
  const scenario = circuit && firstCheck ? parseBenchScenario(firstCheck.id) : undefined;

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

  /** Reruns once with the last BTN1 state queued while the bench was busy, so the LEDs match it. */
  function drainButton() {
    const held = pendingHeld.current;
    if (held === null) return;
    pendingHeld.current = null;
    void run(held);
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

  async function run(held = buttonHeld) {
    if (busy) return;
    setBusy("run");
    const request: RunRequest = circuit
      ? {
          executionProfile: "arduino-esp32",
          sourceCode: code.current,
          hardwareInputs: {
            maxLoopIterations: scenario?.maxLoopIterations ?? 5,
            loopTickMs: scenario?.loopTickMs,
            startMillis: scenario?.startMillis,
            pinLevels: held ? { 4: "LOW" } : undefined,
          },
        }
      : { executionProfile: profileOf(lesson), sourceCode: code.current, stdin: stdin.current };
    const next = await browserRunner().run(request);
    setResult(next);
    setBusy(null);
    props.onResult(next);
    setAnnounce(
      next.diagnostics.some((d) => d.severity === "error")
        ? "รันไม่สำเร็จ ดูข้อความจากตัวแปลภาษา"
        : `รันเสร็จ ${next.steps.length} ขั้น`,
    );
    drainButton();
  }

  async function check() {
    if (busy) return;
    setBusy("checks");
    const { outcomes: next } = await runChecks(browserRunner(), lesson, code.current);
    setOutcomes(next);
    setBusy(null);
    setTab("checks");
    props.onChecked(next);
    setAnnounce(`ผ่าน ${next.filter((o) => o.passed).length} จาก ${next.length} กรณี`);
    drainButton();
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
    <section id="workbench" aria-labelledby={`${baseId}-title`} className="grid min-w-0 grid-cols-1 gap-4">
      <header className="grid gap-1">
        <h2 id={`${baseId}-title`} className="text-lg font-medium">
          โต๊ะทดลอง
        </h2>
        <p className="text-xs leading-5 text-ink-muted">
          {circuit
            ? "ทุกค่าที่เห็นมาจากบอร์ดจำลองในเบราว์เซอร์ (หลักฐาน E3) ยังไม่ใช่การวัดบนบอร์ด ESP32 จริง"
            : "โค้ดรันในเครื่องจำลองบนเบราว์เซอร์ (หลักฐาน E3) ยังไม่ได้คอมไพล์ด้วย gcc บนเครื่องจริง"}
        </p>
      </header>

      <div className="h-[360px] md:h-[400px]">
        {doc ? (
          <CodeEditor
            key={lessonKey}
            initialCode={doc.code}
            label={circuit ? "สเก็ตช์ ESP32 (.ino)" : "โปรแกรมภาษา C (main.c)"}
            onChange={(value) => {
              code.current = value;
              props.onCodeChange(value);
              persist();
            }}
            onRun={() => void run()}
          />
        ) : (
          <div className="h-full rounded-[8px] border border-hairline bg-surface" aria-busy="true" />
        )}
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
                <MemoryView result={result} bits />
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
                className="grid gap-4"
              >
                <label className="grid gap-2 text-sm">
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
                    <p className="text-ink-secondary">โปรแกรมยังไม่ได้อ่านจาก stdin</p>
                  )}
                  {result && (
                    <p className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      เหลือในบัฟเฟอร์ <BufferChips text={result.stdinRemaining} />
                    </p>
                  )}
                </div>
                <div className="grid gap-2 text-sm">
                  <h3 className="font-medium">stdout</h3>
                  <pre className="min-h-16 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">
                    {result?.stdout}
                  </pre>
                  <Diagnostics result={result} />
                </div>
              </div>
              <div
                role="tabpanel"
                id={`${baseId}-panel-memory`}
                aria-labelledby={`${baseId}-tab-memory`}
                hidden={tab !== "memory"}
              >
                <MemoryView result={result} />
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
        </div>
      </div>
    </section>
  );
}
