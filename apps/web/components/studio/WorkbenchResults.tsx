"use client";

import type { InputReply, RunResult } from "@cp/code-runner";
import { Esp32Breadboard } from "@cp/circuit-sim/react";
import type { BlynkInput } from "@cp/curriculum-schema";
import type { RefObject } from "react";
import type { MasteryTier } from "@/components/tiers";
import { BRAND_CONFIG } from "@/lib/brand";
import type { CheckOutcome } from "@/lib/checks";
import { scaffoldingBand } from "@/lib/error-doctor";
import { BuildPipelineTheater } from "./BuildPipelineTheater";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { FlowchartView } from "./FlowchartView";
import { type Echo, LiveTerminal } from "./LiveTerminal";
import { MemoryView, type TraceStep } from "./MemoryView";
import { WebSerialPanel } from "./WebSerialPanel";
import {
  CLANG_NO_TRACE,
  type Engine,
  type Env,
  INPUT_MODES,
  type InputMode,
  SEGMENT_CLASS,
  type Tab,
  TAB_CLASS,
  tabAfter,
  type Task,
} from "./workbench-tasks";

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

export interface WorkbenchResultsProps {
  baseId: string;
  stageNumber: number;
  trackId: string;
  tier: MasteryTier;
  panelsRef: RefObject<HTMLDivElement | null>;
  tabs: readonly Tab[];
  tab: string | undefined;
  onTabChange: (id: string) => void;
  circuit: boolean;
  env: Env;
  task: Task;
  doc: { code: string; stdin: string; revision: number } | null;
  stdinRef: RefObject<string>;
  onPersist: () => void;
  text: string;
  filesState: Record<string, string> | undefined;
  result: RunResult | null;
  tracedCode: string | null;
  resultEngine: Engine;
  engine: Engine;
  busy: "run" | "checks" | null;
  live: boolean;
  onInputModeChange: (mode: InputMode) => void;
  echoes: readonly Echo[];
  waiting: RunResult["inputRequest"] | null;
  onReply: (reply: InputReply) => void;
  onStop: () => void;
  onRun: (changed?: boolean) => void;
  trace: TraceStep;
  onStepLineChange: (line: number | null) => void;
  onInspect?: () => void;
  benchTier: 1 | 2 | 3;
  startMillis?: number;
  analog: Readonly<Record<number, number>>;
  onAnalogChange: (gpio: number, raw: number) => void;
  blynkInputs: BlynkInput[];
  onBlynkChange: (next: BlynkInput[]) => void;
  showBlynkControls: boolean;
  onButtonChange: (pressed: boolean) => void;
  checksCount: number;
  verdict: CheckOutcome[] | null;
}

/** Right-column result tabs and panels for a single Workbench task. */
export function WorkbenchResults({
  baseId,
  stageNumber,
  trackId,
  tier,
  panelsRef,
  tabs,
  tab,
  onTabChange,
  circuit,
  env,
  task,
  doc,
  stdinRef,
  onPersist,
  text,
  filesState,
  result,
  tracedCode,
  resultEngine,
  engine,
  busy,
  live,
  onInputModeChange,
  echoes,
  waiting,
  onReply,
  onStop,
  onRun,
  trace,
  onStepLineChange,
  onInspect,
  benchTier,
  startMillis,
  analog,
  onAnalogChange,
  blynkInputs,
  onBlynkChange,
  showBlynkControls,
  onButtonChange,
  checksCount,
  verdict,
}: WorkbenchResultsProps) {
  const [, setTraceStep] = trace;
  const band = scaffoldingBand(stageNumber, trackId, tier);
  const outcome = (
    <>
      {result?.exitCode !== undefined && (
        <p className="font-mono text-xs text-ink-muted tabular-nums">โปรแกรมจบด้วย exit code {result.exitCode}</p>
      )}
      <DiagnosticsPanel result={result} band={band} />
    </>
  );

  return (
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
            onClick={() => onTabChange(t.id)}
            onKeyDown={(event) => {
              const next = tabAfter(event, tabs, i);
              if (!next) return;
              onTabChange(next.id);
              document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
            }}
            className={TAB_CLASS}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div ref={panelsRef} tabIndex={-1} className="outline-none">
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
                startMillis={startMillis}
                elapsedMs={result?.steps.at(-1)?.clockMs}
                author={BRAND_CONFIG.name}
                benchTier={benchTier}
                requiredPins={task.requiredPins}
                hardwareEvents={result?.hardwareEvents}
                networkEvents={result?.networkEvents}
                blynkInputs={blynkInputs}
                onBlynkInputsChange={onBlynkChange}
                showBlynkControls={showBlynkControls}
                analogLevels={benchTier > 1 ? analog : undefined}
                onAnalogChange={onAnalogChange}
                onButtonChange={onButtonChange}
              />
            </div>
            <div
              role="tabpanel"
              id={`${baseId}-panel-trace`}
              aria-labelledby={`${baseId}-tab-trace`}
              hidden={tab !== "trace"}
              className="grid gap-4"
            >
              <MemoryView
                result={result}
                bits
                trace={trace}
                stageNumber={stageNumber}
                circuit
                onStepLineChange={onStepLineChange}
                onInspect={onInspect}
              />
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
                        onChange={() => onInputModeChange(id)}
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
                    onReply={onReply}
                    onStop={onStop}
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
                      stdinRef.current = event.target.value;
                      onPersist();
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
                <MemoryView
                  result={result}
                  trace={trace}
                  stageNumber={stageNumber}
                  circuit={false}
                  onStepLineChange={onStepLineChange}
                  onInspect={onInspect}
                />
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
            <>
              <BuildPipelineTheater
                code={text}
                files={filesState}
                mode={env.mode}
                compatMode={env.nuCompat ? "nu-303203" : "strict"}
                result={result}
                resultEngine={resultEngine}
              />
              <FlowchartView
                code={text}
                mode={env.mode}
                compatMode={env.nuCompat ? "nu-303203" : "strict"}
                files={filesState}
                result={resultEngine === "tracer" ? result : null}
                resultCode={tracedCode}
                step={trace[0]}
                onSelectStep={setTraceStep}
              />
            </>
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
                    stdinRef.current = event.target.value;
                    onPersist();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") onRun();
                  }}
                  className="min-h-11 min-w-0 flex-1 basis-40 rounded-[8px] border border-hairline bg-canvas px-3 font-mono text-sm placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-accent md:min-h-10"
                />
              </label>
              <pre className="min-h-16 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">
                {result?.stdout.replaceAll("\r\n", "\n")}
              </pre>
              <DiagnosticsPanel result={result} band={band} />
            </div>
          )}
          {checksCount > 0 && <Checks outcomes={verdict} count={checksCount} total={task.checks.length} />}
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
  );
}
