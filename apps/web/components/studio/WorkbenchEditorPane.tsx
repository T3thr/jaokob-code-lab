"use client";

import type { RunResult } from "@cp/code-runner";
import { ChevronDownIcon, ListChecksIcon, PlayIcon, ShieldCheckIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { MASTERY_TIERS, type MasteryTier } from "@/components/tiers";
import type { ExecutionProfile } from "@/lib/checks";
import { scaffoldingBand } from "@/lib/error-doctor";
import { CodeEditor } from "./CodeEditor";
import { EvidenceTag } from "./LessonNav";
import {
  COMPAT_HELP,
  type Engine,
  ENGINES,
  type Env,
  loadingText,
  MAIN,
  SANDBOX_MODES,
  type SavedCode,
  SEGMENT_CLASS,
  TAB_CLASS,
  tabAfter,
  type Task,
} from "./workbench-tasks";

export interface WorkbenchEditorPaneProps {
  baseId: string;
  stageNumber: number;
  trackId: string;
  task: Task;
  tier: MasteryTier;
  sandbox: boolean;
  circuit: boolean;
  env: Env;
  busy: "run" | "checks" | null;
  engine: Engine;
  resultEngine: Engine;
  result: RunResult | null;
  loading: { percent: number | null } | null;
  doc: { code: string; stdin: string; revision: number } | null;
  fileNames: readonly string[];
  mainFileName: string;
  activeFile: string;
  onActiveFileChange: (name: string) => void;
  codeRef: RefObject<string>;
  filesRef: RefObject<Record<string, string>>;
  onEditorChange: (isMainFile: boolean, value: string) => void;
  onRun: () => void;
  onCheck: () => void;
  checksLength: number;
  starter: string;
  kept: SavedCode | null;
  onSwap: (next: SavedCode, restoring?: boolean) => void;
  runButtonRef: RefObject<HTMLButtonElement | null>;
  announce: string;
  tab: string | undefined;
  traceStep: number | null;
  stepLine: number | null;
  onEngineChange: (engine: Engine) => void;
  onModeChange: (mode: ExecutionProfile) => void;
  onCompatChange: (nuCompat: boolean) => void;
}

/**
 * Left-column task header, editor, action bar and runner settings.
 * Returns a fragment so its children remain direct grid items of the parent Workbench layout.
 */
export function WorkbenchEditorPane({
  baseId,
  stageNumber,
  trackId,
  task,
  tier,
  sandbox,
  circuit,
  env,
  busy,
  engine,
  resultEngine,
  result,
  loading,
  doc,
  fileNames,
  mainFileName,
  activeFile,
  onActiveFileChange,
  codeRef,
  filesRef,
  onEditorChange,
  onRun,
  onCheck,
  checksLength,
  starter,
  kept,
  onSwap,
  runButtonRef,
  announce,
  tab,
  traceStep,
  stepLine,
  onEngineChange,
  onModeChange,
  onCompatChange,
}: WorkbenchEditorPaneProps) {
  const { nuCompat } = env;
  const band = scaffoldingBand(stageNumber, trackId, tier);
  const tagLabel =
    task.exerciseTag === "legacy-debug"
      ? "ซ่อมโค้ดเก่า (Legacy Debug)"
      : task.exerciseTag === "spec-only"
        ? "โจทย์ตามสเปก (Spec-Only)"
        : null;
  const quiet =
    "inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10";
  const button =
    "inline-flex min-h-11 items-center gap-2 rounded-[8px] px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98] md:min-h-10";

  const compatSwitch = (label: string, note?: ReactNode) => (
    <label className={`flex min-h-11 cursor-pointer gap-3 text-sm ${sandbox ? "items-center" : "items-start"}`}>
      <input
        type="checkbox"
        name="nu-compat"
        checked={nuCompat}
        disabled={busy !== null}
        onChange={(event) => onCompatChange(event.target.checked)}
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
              onChange={() => onEngineChange(e.id)}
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

  return (
    <>
      <div className="grid gap-2">
        {band === "production" && (
          <p
            data-slot="production-banner"
            className="flex items-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 py-2 text-xs font-medium text-ink-primary"
          >
            <ShieldCheckIcon size={16} strokeWidth={1.5} aria-hidden className="shrink-0 text-accent" />
            <span>{circuit ? "โหมดมาตรฐานงานจริง" : "โหมดมาตรฐานงานจริง: Clang -Wall -Wextra"}</span>
          </p>
        )}
        {(task.titleTh || tagLabel) && (
          <div className="grid gap-1">
            <h3 className="flex flex-wrap items-center gap-2 text-base leading-7 font-medium">
              {task.titleTh && <span>{task.titleTh}</span>}
              {tagLabel && (
                <span
                  data-slot="exercise-tag"
                  data-tag={task.exerciseTag}
                  className="inline-flex items-center rounded-[4px] border border-hairline-strong bg-raised px-2 py-0.5 text-xs font-medium text-ink-secondary"
                >
                  {tagLabel}
                </span>
              )}
              {(task.minTier ?? 1) > 1 && (
                <span className="text-xs font-normal text-ink-muted">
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
                    onChange={() => onModeChange(mode)}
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
                  onClick={() => onActiveFileChange(name)}
                  onKeyDown={(event) => {
                    const next = tabAfter(event, allFiles, i);
                    if (next) onActiveFileChange(next);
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
              const editorCode = isMainFile ? codeRef.current : (filesRef.current[activeFile] ?? "");
              return (
                <CodeEditor
                  key={`${doc.revision}:${isMainFile ? mainFileName : activeFile}`}
                  initialCode={editorCode}
                  label={isMainFile ? (circuit ? "สเก็ตช์ ESP32 (.ino)" : "โปรแกรมภาษา C (main.c)") : `ไฟล์ประกอบ (${activeFile})`}
                  onChange={(value) => onEditorChange(isMainFile, value)}
                  onRun={onRun}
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
          ref={runButtonRef}
          type="button"
          onClick={onRun}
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
        {checksLength > 0 && (
          <button
            type="button"
            onClick={onCheck}
            disabled={!doc || busy !== null}
            className={`${button} border border-hairline-strong bg-raised hover:border-accent`}
          >
            <ListChecksIcon size={16} strokeWidth={1.5} aria-hidden />
            {busy === "checks" ? "กำลังตรวจ" : "ตรวจชุดทดสอบ"}
          </button>
        )}
        {tier === 3 && (
          <button type="button" disabled={!doc} onClick={() => onSwap({ code: "", stdin: "" })} className={quiet}>
            เริ่มจากไฟล์ว่าง
          </button>
        )}
        {(tier === 3 || sandbox) && (
          <button
            type="button"
            disabled={!doc}
            onClick={() =>
              onSwap({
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
              onSwap(kept, true);
              runButtonRef.current?.focus();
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
    </>
  );
}
