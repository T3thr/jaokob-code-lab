"use client";

import type {
  HeapBlockSnapshot,
  MemorySnapshot,
  RunResult,
  VariableSnapshot,
} from "@cp/code-runner";
import { PauseIcon, PlayIcon, RotateCcwIcon, StepBackIcon, StepForwardIcon } from "lucide-react";
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import { ExecutionFlowView } from "./ExecutionFlowView";
import { MachineTheater } from "./MachineTheater";

const PLAY_MS = 800;

/** The step on show, shared by every view of one run; null until the learner moves off its start. */
export type TraceStep = readonly [step: number | null, set: Dispatch<SetStateAction<number | null>>];

const hex = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");
const printable = (byte: number) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "·");

/** Bytes as hex, ASCII and, for values of 4 bytes or less, the bit pattern (little-endian, MSB first). */
function Bytes({ v, bits }: { v: VariableSnapshot; bits: boolean }) {
  // Pointers, structs and arrays carry no bytes of their own, which does not make them unwritten.
  if (!v.bytes) return v.value === "?" ? <span className="text-ink-muted">ยังไม่ถูกเขียน</span> : null;
  const msbFirst = [...v.bytes].reverse();
  return (
    <span className="grid gap-1">
      <span className="font-mono text-xs tabular-nums">
        {v.bytes.map(hex).join(" ")}
        {v.type.includes("char") && (
          <span className="ml-2 text-ink-muted">“{v.bytes.map(printable).join("")}”</span>
        )}
      </span>
      {bits && v.size <= 4 && (
        <span className="sr-only">
          บิตจากสูงไปต่ำ {msbFirst.map((byte) => byte.toString(2).padStart(8, "0")).join(" ")}
        </span>
      )}
      {bits && v.size <= 4 && (
        <span className="flex flex-wrap gap-px font-mono text-xs" aria-hidden="true">
          {msbFirst
            .flatMap((byte) => byte.toString(2).padStart(8, "0").split(""))
            .map((bit, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: a bit's position is its identity
                key={i}
                className={`inline-flex h-5 w-4 items-center justify-center rounded-[2px] ${bit === "1" ? "bg-v-high text-surface" : "bg-raised text-v-low"} ${i % 8 === 7 ? "mr-1" : ""}`}
              >
                {bit}
              </span>
            ))}
        </span>
      )}
    </span>
  );
}

/** A variable's identity inside its frame: shadowed names repeat, so the nth `i` matches the nth `i`. */
function twin(v: VariableSnapshot, list: VariableSnapshot[], before: VariableSnapshot[]) {
  const same = (item: VariableSnapshot) => item.name === v.name && item.offset === v.offset;
  return before.filter(same)[list.filter(same).indexOf(v)];
}

const stored = (v: VariableSnapshot | undefined) => (v?.bytes ? v.bytes.join() : null);
/** Written since the previous step: new bytes, or a value whose bytes the runner does not expose. */
const changed = (v: VariableSnapshot, was: VariableSnapshot | undefined) =>
  stored(v) !== stored(was) || (was !== undefined && v.value !== was.value);

function Variables({
  title,
  vars,
  before,
  bits,
}: {
  title: string;
  vars: VariableSnapshot[];
  /** The same frame one step earlier; null when there is nothing to compare with. */
  before: VariableSnapshot[] | null;
  bits: boolean;
}) {
  if (!vars.length) return null;
  const rows = (
    list: VariableSnapshot[],
    earlier: VariableSnapshot[] | null,
    depth: number,
  ): ReactNode[] =>
    list.flatMap((v, i) => {
      const was = earlier ? twin(v, list, earlier) : undefined;
      const wrote = earlier !== null && changed(v, was);
      const shown = v.children?.length ?? 0;
      const elements =
        v.type.endsWith("]") && v.children?.[0] ? Math.floor(v.size / v.children[0].size) : shown;
      return [
        <tr
          // biome-ignore lint/suspicious/noArrayIndexKey: shadowed variables share a name; the slot tells them apart
          key={`${depth}-${v.name}-${v.offset ?? ""}-${i}`}
          data-changed={wrote || undefined}
          className={`border-t border-hairline-subtle align-top ${wrote ? "bg-tint" : ""}`}
        >
          <th
            scope="row"
            className="py-2 pr-3 pl-2 text-left font-mono text-xs font-medium"
            style={{ paddingLeft: 8 + depth * 12 }}
          >
            {v.name}
            {v.offset !== undefined && <span className="ml-1 text-ink-muted">+{v.offset}</span>}
          </th>
          <td className="py-2 pr-3 font-mono text-xs text-ink-secondary">
            {v.type} · {v.size} B
          </td>
          <td className="py-2 pr-3 font-mono text-xs">
            {v.value}
            {shown < elements && (
              <span className="block font-sans text-ink-muted">
                แสดง {shown} ช่องแรกจาก {elements} ช่อง
              </span>
            )}
            {wrote && (
              <span className="block font-sans text-link">
                {was?.bytes && !v.children?.length ? `เปลี่ยนจาก ${was.value}` : "เพิ่งเขียน"}
              </span>
            )}
          </td>
          <td className="py-2 pr-2">
            <Bytes v={v} bits={bits} />
          </td>
        </tr>,
        ...rows(v.children ?? [], earlier && (was?.children ?? []), depth + 1),
      ];
    });
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <caption className="pb-2 text-left text-xs text-ink-muted">{title}</caption>
        <thead className="sr-only">
          <tr>
            <th>ชื่อ</th>
            <th>ชนิดและขนาด</th>
            <th>ค่า</th>
            <th>ไบต์</th>
          </tr>
        </thead>
        <tbody>{rows(vars, before, 0)}</tbody>
      </table>
    </div>
  );
}

/** Live malloc/calloc blocks, what this step wrote in them, and the blocks it freed. */
function Heap({
  snapshot,
  previous,
  bits,
}: {
  snapshot: MemorySnapshot;
  previous: MemorySnapshot | undefined;
  bits: boolean;
}) {
  const blocks = snapshot.heap ?? [];
  const live = new Set(blocks.map((block) => block.label));
  const serial = (block: HeapBlockSnapshot) => Number(block.label.slice("heap#".length));
  const lastShown = blocks.at(-1);
  // Past the last block of a capped list, a missing block may only have stopped fitting.
  const freed = (previous?.heap ?? []).filter(
    (block) =>
      !live.has(block.label) &&
      (!snapshot.heapOmitted || (lastShown && serial(block) < serial(lastShown))),
  );
  if (!blocks.length && !freed.length) return null;
  const elements = ({ snapshot: block }: HeapBlockSnapshot) => block.children ?? [];
  return (
    <section aria-label="Heap" className="grid min-w-0 grid-cols-1 gap-3">
      <h3 className="text-sm font-medium">กล่องบน Heap</h3>
      {freed.map((block) => (
        <p
          key={block.label}
          data-freed={block.label}
          className="w-fit rounded-[4px] border border-hairline-strong px-2 py-1 text-xs text-ink-secondary"
        >
          <span className="font-mono">{block.label}</span> คืนด้วย free() แล้ว ({block.bytes} ไบต์)
        </p>
      ))}
      {blocks.map((block) => {
        const was = previous?.heap?.find((old) => old.label === block.label);
        const shown = elements(block);
        const total = shown[0] ? Math.floor(block.bytes / shown[0].size) : 0;
        return (
          <div
            key={block.label}
            data-heap={block.label}
            className="min-w-0 rounded-[8px] border border-hairline p-3"
          >
            <p className="mb-2 flex flex-wrap gap-x-3 font-mono text-xs">
              <span>{block.label}</span>
              <span className="text-ink-muted">
                จองที่บรรทัด {block.allocLine} · {block.bytes} B
              </span>
              {!was && previous && <span className="font-sans text-link">เพิ่งจอง</span>}
            </p>
            <Variables
              title={
                shown.length < total
                  ? `แสดง ${shown.length} ช่องแรกจาก ${total} ช่อง`
                  : block.typed
                    ? "ช่องในกล่อง"
                    : "ไบต์ดิบ ยังไม่มีตัวชี้กำหนดชนิดให้กล่องนี้"
              }
              vars={shown}
              // A new block has nothing to compare with; what calloc zeroed is not the program's own write.
              before={was ? elements(was) : null}
              bits={bits}
            />
          </div>
        );
      })}
      {snapshot.heapOmitted !== undefined && (
        <p className="text-xs leading-5 text-ink-muted">
          ยังมีกล่องบน Heap อีก {snapshot.heapOmitted} กล่องที่ไม่ได้แสดง
        </p>
      )}
    </section>
  );
}

const control =
  "inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 md:min-h-9";

export interface MemoryViewProps {
  result: RunResult | null;
  bits?: boolean;
  /** Shares the step with another view; its owner sets it back to null for a new result. */
  trace?: TraceStep;
  /** Stage index controls whether MachineTheater starts open (-1..2) or collapsed (3+). */
  stageNumber?: number;
  /** Selects ESP32 IoT topology when true, Standard C topology when false. */
  circuit?: boolean;
  /**
   * The 1-based source line of the step on show, for CodeEditor's `activeLine`; null when there is
   * no step to stand on and when the view unmounts.
   */
  onStepLineChange?: (line: number | null) => void;
  /** The learner moved through the trace: a step, a jump or play. Showing a new result is not that. */
  onInspect?: () => void;
}

/**
 * Steps through a run's memory snapshots: the line, the call stack with each frame's locals, the
 * globals, every value's bytes, ASCII and (with `bits`) the bit pattern of the Bitwise Trace.
 * What a step wrote is marked against the step before it.
 */
export function MemoryView({
  result,
  bits = false,
  trace,
  stageNumber = 0,
  circuit,
  onStepLineChange,
  onInspect,
}: MemoryViewProps) {
  const own = useState<number | null>(null);
  const [at, setAt] = trace ?? own;
  const [playing, setPlaying] = useState(false);
  // A new run starts from its first step, stopped: the old position means nothing in it.
  const [shown, setShown] = useState(result);
  if (shown !== result) {
    setShown(result);
    own[1](null);
    setPlaying(false);
  }
  const last = (result?.memorySnapshots.length ?? 0) - 1;
  const index = Math.min(at ?? 0, last);
  const running = playing && index < last;
  const line = result?.steps[index]?.line ?? null;

  const report = useEffectEvent((next: number | null) => onStepLineChange?.(next));
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new result reports again even when it opens on the same line
  useLayoutEffect(() => report(line), [line, result]);
  useEffect(() => () => report(null), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new result must drop the old run's timer
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setAt((step) => (step ?? 0) + 1), PLAY_MS);
    return () => clearInterval(timer);
  }, [running, result]);

  const snapshot = result?.memorySnapshots[index];
  if (!result || !snapshot)
    return (
      <p className="text-sm text-ink-secondary">
        กดรัน (Ctrl/Cmd + Enter) แล้วร่องรอยหน่วยความจำจะขึ้นที่นี่
      </p>
    );
  const step = result.steps[index];
  const previous = result.memorySnapshots[index - 1];
  const go = (next: number) => {
    setPlaying(false);
    const to = Math.min(last, Math.max(0, next));
    setAt(to);
    if (to !== index) onInspect?.();
  };
  function toggle() {
    if (last === 0) return;
    if (!running && index === last) setAt(0);
    setPlaying(!running);
    if (!running) onInspect?.();
  }
  return (
    // minmax(0) tracks: the wide tables scroll in their own box instead of widening a phone page.
    // No ligatures: "->" in a value must stay the two characters the program holds.
    <div className="grid min-w-0 grid-cols-1 gap-4 [font-variant-ligatures:none]">
      <div className="grid gap-2">
        <label className="grid gap-2 text-sm">
          <span className="flex flex-wrap items-baseline gap-x-3 font-mono text-xs tabular-nums text-ink-secondary">
            <span>
              ขั้น {index + 1}/{last + 1}
            </span>
            {step && (
              <span className="rounded-[4px] border border-hairline px-2 text-ink-primary">
                บรรทัด {step.line} · {step.function}()
              </span>
            )}
            {step && step.clockMs > 0 && <span>millis {step.clockMs}</span>}
          </span>
          <input
            type="range"
            name="trace-step"
            min={0}
            max={last}
            value={index}
            onChange={(event) => go(Number(event.target.value))}
            className="h-11 w-full accent-[var(--color-accent-primary)]"
          />
        </label>
        {/* aria-disabled, not disabled: the button at either end keeps keyboard focus. */}
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">ควบคุมการไล่ทีละขั้น</legend>
          <button
            type="button"
            aria-disabled={index === 0}
            onClick={() => go(index - 1)}
            className={control}
          >
            <StepBackIcon size={16} strokeWidth={1.5} aria-hidden />
            ถอย
          </button>
          <button type="button" aria-disabled={last === 0} onClick={toggle} className={control}>
            {running ? (
              <PauseIcon size={16} strokeWidth={1.5} aria-hidden />
            ) : (
              <PlayIcon size={16} strokeWidth={1.5} aria-hidden />
            )}
            {running ? "หยุด" : "เล่น"}
          </button>
          <button
            type="button"
            aria-disabled={index === last}
            onClick={() => go(index + 1)}
            className={control}
          >
            <StepForwardIcon size={16} strokeWidth={1.5} aria-hidden />
            ถัดไป
          </button>
          <button
            type="button"
            aria-disabled={index === 0 && !running}
            onClick={() => go(0)}
            className={control}
          >
            <RotateCcwIcon size={16} strokeWidth={1.5} aria-hidden />
            เริ่มใหม่
          </button>
        </fieldset>
      </div>
      {/* The values come first: a beginner meets their own variables before the drawing of the whole run. */}
      <section aria-label="Call stack" className="grid min-w-0 grid-cols-1 gap-3">
        {snapshot.callStack
          .map((frame, depth) => {
            const under = previous?.callStack[depth];
            // A frame this step pushed has no past: its arguments all count as just written.
            const before = under?.function === frame.function ? under.locals : [];
            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: frames are positional in the stack
                key={depth}
                className={`min-w-0 rounded-[8px] border p-3 ${depth === snapshot.callStack.length - 1 ? "border-accent" : "border-hairline"}`}
              >
                <p className="mb-2 font-mono text-xs">
                  {frame.function}() <span className="text-ink-muted">บรรทัด {frame.line}</span>
                </p>
                <Variables
                  title="ตัวแปรในเฟรม"
                  vars={frame.locals}
                  before={previous ? before : null}
                  bits={bits}
                />
              </div>
            );
          })
          .reverse()}
      </section>
      <ExecutionFlowView result={result} index={index} onSelectStep={go} bits={bits} />
      <MachineTheater
        step={step}
        stepIndex={index}
        totalSteps={last + 1}
        circuit={circuit ?? bits}
        defaultOpen={stageNumber <= 2}
      />
      <Heap snapshot={snapshot} previous={previous} bits={bits} />
      <Variables
        title="ตัวแปร global"
        vars={snapshot.globals}
        before={previous?.globals ?? null}
        bits={bits}
      />
    </div>
  );
}
