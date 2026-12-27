"use client";

import { simulateBench } from "@cp/circuit-sim";
import type { ExecutionStep, HardwareEvent, PinCommand, RunResult } from "@cp/code-runner";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { everPoints, GRAPH_LIMIT, type GraphBox, type GraphRow, pointerGraph } from "@/lib/pointer-graph";
import { COLUMN, clip, columnsOf, paint } from "@/lib/svg";
import { Diagram } from "./explorables/ui";

/** Timeline nodes in the DOM at once: a 10,000-step trace costs the same as a short one. */
const WINDOW = 24;
/** Only the end of a long output matters at one step, and a megabyte of text would stall each step. */
const STDOUT_TAIL = 2000;
const LOG_ROWS = 6;

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent transition-colors duration-150 hover:border-accent";

export interface ExecutionFlowViewProps {
  result: RunResult;
  /** The step on show, an index into `result.steps`. */
  index: number;
  onSelectStep: (index: number) => void;
  /** Also shows PWM duty as the bits written to the LEDC register. */
  bits?: boolean;
}

/**
 * How any traced program runs, drawn from the trace alone: the steps as a timeline, the pointers of
 * this step as arrows, and what the program has read, printed and driven so far.
 */
export function ExecutionFlowView({
  result,
  index,
  onSelectStep,
  bits = false,
}: ExecutionFlowViewProps) {
  const step = result.steps[index];
  /** Over the whole run, so the drawing never comes and goes between steps. */
  const points = useMemo(() => everPoints(result.memorySnapshots), [result]);
  if (!step) return null;
  return (
    <div
      className="grid min-w-0 grid-cols-1 gap-4 [font-variant-ligatures:none]"
      data-slot="execution-flow"
    >
      <Timeline steps={result.steps} index={index} onSelectStep={onSelectStep} />
      {points && <PointerDiagram result={result} index={index} />}
      <SyncedIo result={result} step={step} bits={bits} />
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="grid min-w-0 grid-cols-1 gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

// ── timeline ─────────────────────────────────────────────────────────────────

function Timeline({
  steps,
  index,
  onSelectStep,
}: {
  steps: ExecutionStep[];
  index: number;
  onSelectStep: (index: number) => void;
}) {
  const strip = useRef<HTMLOListElement>(null);
  /** An arrow key moves the step and focus together, also into a window that is not rendered yet. */
  const followFocus = useRef(false);
  const first = Math.floor(index / WINDOW) * WINDOW;
  const last = steps.length - 1;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the node to show is whichever `index` made current
  useLayoutEffect(() => {
    const list = strip.current;
    const node = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!list || !node) return;
    // Not scrollIntoView(): that would scroll the page too, on every step while playing.
    const right = node.offsetLeft + node.offsetWidth;
    if (node.offsetLeft < list.scrollLeft || right > list.scrollLeft + list.clientWidth)
      list.scrollLeft = node.offsetLeft - (list.clientWidth - node.offsetWidth) / 2;
    if (followFocus.current) node.focus({ preventScroll: true });
    followFocus.current = false;
  }, [index, steps]);

  function onKeyDown(event: KeyboardEvent) {
    const to = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (to < 0 || to > last || to === index) return;
    followFocus.current = true;
    onSelectStep(to);
  }

  const page = (to: number, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      aria-disabled={to < 0 || to > last}
      onClick={() => to >= 0 && to <= last && onSelectStep(to)}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-[8px] border border-hairline-strong bg-raised aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${focus}`}
    >
      {icon}
    </button>
  );
  return (
    <Block title="เส้นเวลาการทำงาน">
      <p className="text-xs leading-5 text-ink-muted">
        แตะขั้นไหนก็ข้ามไปดูขั้นนั้นได้ ยิ่งเรียกฟังก์ชันซ้อนลึก กล่องก็ยิ่งอยู่ต่ำลง
      </p>
      <ol
        ref={strip}
        aria-label="ขั้นการทำงาน"
        className="relative flex min-w-0 items-start gap-1 overflow-x-auto p-1"
      >
        {steps.slice(first, first + WINDOW).map((step) => {
          const kind = step.kind ?? step.event;
          const current = step.index === index;
          return (
            <li
              key={step.index}
              style={{ paddingTop: 8 * Math.min(Math.max(step.depth - 1, 0), 5) }}
            >
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                aria-label={`ขั้นที่ ${step.index + 1} บรรทัด ${step.line} ${step.function ? `${step.function}() ชั้นที่ ${step.depth}` : ""} ${kind}`}
                tabIndex={current ? 0 : -1}
                onKeyDown={onKeyDown}
                onClick={() => onSelectStep(step.index)}
                data-kind={kind}
                className={`grid min-h-18 w-28 content-start gap-1 rounded-[8px] border p-2 text-left font-mono text-xs tabular-nums ${current ? "border-accent bg-tint" : "border-hairline bg-surface"} ${focus}`}
              >
                <span className="flex justify-between gap-1">
                  <span className="text-ink-muted">{step.index + 1}</span>
                  <span>บรรทัด {step.line}</span>
                </span>
                <span className="truncate text-ink-secondary">
                  {step.function ? `${step.function}()` : "จบโปรแกรม"}
                </span>
                {(kind !== "statement" || step.clockMs > 0) && (
                  <span className="flex items-center justify-between gap-1">
                    {kind === "statement" ? (
                      <span />
                    ) : (
                      <span
                        className={`rounded-[4px] border px-1 ${kind === "isr" ? "border-warn text-warn" : "border-hairline-strong"}`}
                      >
                        {kind}
                      </span>
                    )}
                    {step.clockMs > 0 && (
                      <span className="truncate text-ink-muted">{step.clockMs} ms</span>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {steps.length > WINDOW && (
        <div className="flex items-center gap-2">
          {page(
            first - WINDOW,
            `ย้อนไป ${WINDOW} ขั้น`,
            <ChevronLeftIcon size={16} strokeWidth={1.5} aria-hidden />,
          )}
          {page(
            first + WINDOW,
            `ข้ามไป ${WINDOW} ขั้น`,
            <ChevronRightIcon size={16} strokeWidth={1.5} aria-hidden />,
          )}
          <p className="text-xs text-ink-muted tabular-nums">
            แสดงขั้นที่ {first + 1} ถึง {Math.min(first + WINDOW, steps.length)} จาก {steps.length}
          </p>
        </div>
      )}
    </Block>
  );
}

// ── pointers ─────────────────────────────────────────────────────────────────

const ROW = 20;
const PAD = 8;
const DEAD_TH: Record<NonNullable<GraphRow["dead"]>, string> = {
  null: "NULL",
  wild: "ไม่ตั้งค่า",
  freed: "คืนแล้ว",
  unseen: "นอกภาพ",
  ambiguous: "ชื่อซ้ำ",
};

function PointerDiagram({ result, index }: { result: RunResult; index: number }) {
  const snapshot = result.memorySnapshots[index];
  const graph = useMemo(() => snapshot && pointerGraph(snapshot), [snapshot]);
  if (!graph) return null;
  const { stack, heap, edges, omitted } = graph;
  const title = "ตัวชี้ระหว่าง Stack กับ Heap";
  if (!stack.length && !heap.length)
    return (
      <Block title={title}>
        <p className="text-sm text-ink-secondary">ขั้นนี้ยังไม่มีตัวชี้หรือกล่องบน Heap ให้วาด</p>
      </Block>
    );

  // Arrows inside one column loop through its outer margin, so both margins stay clear of boxes.
  const left = { x: 28, width: heap.length ? 156 : 344 };
  const right = { x: 236, width: 136 };
  /** Middle of each row and heap title, where arrows start and end. */
  const y = new Map<string, number>();
  const place = (boxes: GraphBox[]) => {
    let top = 28;
    const placed = boxes.map((box) => {
      const height = PAD * 2 + ROW * (1 + box.rows.length + (box.more > 0 ? 1 : 0));
      const at = { box, top, height };
      y.set(box.id, top + PAD + ROW / 2);
      box.rows.forEach((row, i) => {
        y.set(row.id, top + PAD + ROW * (i + 1.5));
      });
      top += height + 12;
      return at;
    });
    return { placed, bottom: top };
  };
  const columns = [
    { ...left, ...place(stack), name: "Stack และ global" },
    { ...right, ...place(heap), name: "Heap" },
  ].filter((column) => column.placed.length > 0);
  const height = Math.max(...columns.map((column) => column.bottom));

  return (
    <Block title={title}>
      <div className="grid max-h-[480px] min-w-0 max-w-[440px] grid-cols-1 overflow-y-auto">
        <Diagram
          height={height}
          title={`ขั้นที่ ${index + 1} มีลูกศร ${edges.length} เส้น และกล่องบน Heap ${heap.length} กล่อง`}
        >
          {columns.map(({ name, x, width, placed }) => (
            <g key={name}>
              <text x={x} y={16} fontSize={14} fill={paint.muted}>
                {name}
              </text>
              {placed.map(({ box, top, height: tall }) => (
                <g key={box.id} data-box={box.id}>
                  <rect
                    x={x}
                    y={top}
                    width={width}
                    height={tall}
                    rx={8}
                    fill={paint.surface}
                    stroke={paint.muted}
                  />
                  <Cell
                    x={x}
                    width={width}
                    y={y.get(box.id) ?? 0}
                    name={box.title}
                    fill={paint.soft}
                  />
                  {box.rows.map((row) => (
                    <Cell
                      key={row.id}
                      x={x}
                      width={width}
                      y={y.get(row.id) ?? 0}
                      name={row.name}
                      value={
                        row.dead
                          ? DEAD_TH[row.dead]
                          : edges.some((edge) => edge.from === row.id)
                            ? undefined
                            : row.value || undefined
                      }
                      fill={paint.ink}
                      valueFill={row.dead === "freed" ? paint.error : paint.soft}
                    />
                  ))}
                  {box.more > 0 && (
                    <Cell
                      x={x}
                      width={width}
                      y={top + tall - PAD - ROW / 2}
                      name={`อีก ${box.more} ช่อง`}
                      fill={paint.muted}
                    />
                  )}
                </g>
              ))}
            </g>
          ))}
          {edges.map((edge, i) => {
            const from = y.get(edge.from) ?? 0;
            const to = y.get(edge.to) ?? 0;
            const [source, target] = edge.kind.split("-");
            const x1 = source === "stack" ? left.x + left.width : right.x + right.width;
            // A loop bulges a little more than its neighbour, so arrows side by side stay apart.
            const bulge = 14 + (i % 3) * 5;
            const path =
              edge.kind === "stack-heap"
                ? { x1, x2: right.x, c1: x1 + 26, c2: right.x - 26, head: -6 }
                : edge.kind === "heap-stack"
                  ? {
                      x1: right.x,
                      x2: left.x + left.width,
                      c1: right.x - 26,
                      c2: left.x + left.width + 26,
                      head: 6,
                    }
                  : target === "heap"
                    ? { x1, x2: x1, c1: x1 + bulge, c2: x1 + bulge, head: 6 }
                    : { x1: left.x, x2: left.x, c1: left.x - bulge, c2: left.x - bulge, head: -6 };
            return (
              <path
                key={edge.from}
                data-edge={edge.kind}
                d={`M${path.x1} ${from} C${path.c1} ${from} ${path.c2} ${to} ${path.x2} ${to} M${path.x2 + path.head} ${to - 4} L${path.x2} ${to} L${path.x2 + path.head} ${to + 4}`}
                fill="none"
                stroke={edge.kind === "stack-heap" ? paint.accent : paint.soft}
                strokeWidth={1.5}
              />
            );
          })}
        </Diagram>
      </div>
      {edges.length > 0 && (
        <ul className="sr-only">
          {edges.map((edge) => (
            <li key={edge.from}>{edge.label}</li>
          ))}
        </ul>
      )}
      {omitted > 0 && (
        <p className="text-xs leading-5 text-ink-muted">
          ภาพนี้วาดได้ไม่เกิน {GRAPH_LIMIT} รายการ ยังเหลืออีก {omitted} รายการที่ไม่ได้วาด
        </p>
      )}
    </Block>
  );
}

function Cell({
  x,
  y,
  width,
  name,
  value,
  fill,
  valueFill,
}: {
  x: number;
  y: number;
  width: number;
  name: string;
  value?: string;
  fill: string;
  valueFill?: string;
}) {
  const room = width - PAD * 2;
  const shown = value === undefined ? undefined : clip(value, room * 0.6);
  return (
    <>
      <text x={x + PAD} y={y + 5} fontSize={14} fill={fill}>
        {clip(name, room - (shown ? (columnsOf(shown) + 1) * COLUMN : 0))}
      </text>
      {shown !== undefined && (
        <text x={x + width - PAD} y={y + 5} fontSize={14} fill={valueFill} textAnchor="end">
          {shown}
        </text>
      )}
    </>
  );
}

// ── input, output and hardware ───────────────────────────────────────────────

const Here = () => <span className="rounded-[4px] bg-tint px-1 font-sans text-link">บรรทัดนี้</span>;

const hex = (value: number) => `0x${value.toString(16).toUpperCase().padStart(2, "0")}`;

/** One hardware call, the way the sketch wrote it. */
function callText(entry: PinCommand | HardwareEvent): string {
  if (!("device" in entry))
    return entry.op === "pinMode"
      ? `pinMode(${entry.pin}, ${entry.mode})`
      : `digitalWrite(${entry.pin}, ${entry.level})`;
  switch (entry.device) {
    case "ledc":
      return entry.op === "attach"
        ? `ledcAttach(${entry.pin}, ${entry.frequency}, ${entry.resolutionBits})`
        : `ledcWrite(${entry.pin}, ${entry.duty})`;
    case "interrupt":
      return `attachInterrupt(${entry.pin}, ${entry.handler}, ${entry.mode})`;
    case "wire":
      return entry.op === "beginTransmission"
        ? `Wire.beginTransmission(${hex(entry.address)})`
        : entry.op === "write"
          ? `Wire.write(${hex(entry.value)})`
          : `Wire.${entry.op}()`;
    case "lcd":
      return entry.op === "print"
        ? `lcd.print(${JSON.stringify(entry.text)})`
        : entry.op === "setCursor"
          ? `lcd.setCursor(${entry.column}, ${entry.row})`
          : `lcd.${entry.op}()`;
    case "wifi":
      return entry.active ? "WiFi active" : "WiFi inactive";
    case "adc":
      return `analogRead(${entry.pin})`;
  }
}

function SyncedIo({
  result,
  step,
  bits,
}: {
  result: RunResult;
  step: ExecutionStep;
  bits: boolean;
}) {
  const printed = result.stdout.slice(0, step.stdoutLength);
  const reads = result.stdinBufferSnapshots.filter((read) => read.step <= step.index);
  const hardware = result.pinCommands.length > 0 || Boolean(result.hardwareEvents?.length);
  return (
    <Block title="อินพุตและเอาต์พุตถึงขั้นนี้">
      <div className="grid min-w-0 grid-cols-1 gap-1">
        <p className="text-xs leading-5 text-ink-muted">
          {step.event === "end" ? "stdout ทั้งหมด" : "stdout ก่อนบรรทัดนี้ทำงาน"}
          {printed.length > STDOUT_TAIL && ` (เฉพาะ ${STDOUT_TAIL} ตัวอักษรท้าย)`}
        </p>
        <samp
          data-slot="flow-stdout"
          className="block max-h-40 min-h-11 overflow-auto rounded-[8px] bg-deepest p-3 font-mono text-sm whitespace-pre [font-variant-ligatures:none]"
        >
          {printed.slice(-STDOUT_TAIL).replaceAll("\r\n", "\n") || (
            <span className="font-sans text-ink-muted">โปรแกรมยังไม่ได้พิมพ์อะไรออกมา</span>
          )}
        </samp>
      </div>
      {result.stdinBufferSnapshots.length > 0 && (
        <div className="grid min-w-0 grid-cols-1 gap-1">
          <p className="text-xs leading-5 text-ink-muted">อ่านจาก stdin ไปแล้ว {reads.length} ครั้ง</p>
          <ol aria-label="การอ่าน stdin ถึงขั้นนี้" className="grid gap-1 font-mono text-xs">
            {reads.slice(-LOG_ROWS).map((read, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a read's place in the whole log is its identity
                key={reads.length - Math.min(reads.length, LOG_ROWS) + i}
                className="flex min-w-0 flex-wrap gap-x-3 gap-y-1"
              >
                <span className="text-ink-muted">
                  {read.call}() บรรทัด {read.line}
                </span>
                <span className="min-w-0 break-all">
                  ได้ {JSON.stringify(read.before.slice(0, read.before.length - read.after.length))}
                </span>
                {read.step === step.index && <Here />}
              </li>
            ))}
          </ol>
        </div>
      )}
      {hardware && <Hardware result={result} step={step} bits={bits} />}
    </Block>
  );
}

function Hardware({
  result,
  step,
  bits,
}: {
  result: RunResult;
  step: ExecutionStep;
  bits: boolean;
}) {
  const { log, pins, lcds, duty, resolution, interrupts } = useMemo(() => {
    const commands = result.pinCommands.filter((entry) => entry.step <= step.index);
    const events = (result.hardwareEvents ?? []).filter((entry) => entry.step <= step.index);
    // The bench replays both logs, so this panel and the board tab can never disagree.
    const { snapshot, tier2 } = simulateBench(commands, { tier: 2, hardwareEvents: events });
    return {
      log: [...commands, ...events].sort((a, b) => a.step - b.step || a.atMs - b.atMs),
      pins: snapshot.pins.filter((pin) => pin.mode !== "UNSET"),
      lcds: tier2?.lcds ?? [],
      duty: new Map(
        events.flatMap((e) =>
          e.device === "ledc" && e.op === "write" ? [[e.pin, e.duty] as const] : [],
        ),
      ),
      resolution: new Map(
        events.flatMap((e) =>
          e.device === "ledc" && e.op === "attach" ? [[e.pin, e.resolutionBits] as const] : [],
        ),
      ),
      interrupts: tier2?.interrupts ?? [],
    };
  }, [result, step.index]);
  if (!log.length) return <p className="text-xs leading-5 text-ink-muted">ยังไม่มีคำสั่งถึงขา GPIO</p>;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 font-mono text-xs tabular-nums">
      <ul aria-label="สถานะขาถึงขั้นนี้" className="flex flex-wrap gap-2">
        {pins.map((pin) => {
          const isr = interrupts.find((entry) => entry.gpio === pin.gpio);
          const raw = duty.get(pin.gpio) ?? 0;
          return (
            <li
              key={pin.gpio}
              className="flex flex-wrap gap-x-2 rounded-[4px] border border-hairline-strong px-2 py-1"
            >
              <span className="text-ink-muted">GPIO {pin.gpio}</span>
              {pin.dutyPercent !== undefined ? (
                <span>
                  PWM {pin.dutyPercent}% · duty {raw}
                  {bits && ` = 0b${raw.toString(2).padStart(resolution.get(pin.gpio) ?? 0, "0")}`}
                </span>
              ) : pin.mode === "OUTPUT" ? (
                <span className={pin.state === "HIGH" ? "text-v-high" : "text-v-low"}>
                  OUTPUT {pin.state}
                </span>
              ) : (
                // The trace does not record outside levels, so an input shows its mode and no reading.
                <span>{pin.mode}</span>
              )}
              {isr && (
                <span className="text-warn">
                  {isr.mode} → {isr.handler}()
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {lcds.map((lcd) => (
        <figure key={lcd.address} className="grid gap-1">
          <figcaption className="text-ink-muted">
            LCD {lcd.columns}×{lcd.rows} ที่ {hex(lcd.address)}
          </figcaption>
          <samp className="w-fit max-w-full overflow-x-auto rounded-[8px] bg-deepest p-3 text-sm whitespace-pre [font-variant-ligatures:none]">
            {lcd.lines.join("\n")}
          </samp>
        </figure>
      ))}
      <ol aria-label="คำสั่งฮาร์ดแวร์ถึงขั้นนี้" className="grid gap-1">
        {log.slice(-LOG_ROWS).map((entry, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: a command's place in the whole log is its identity
            key={log.length - Math.min(log.length, LOG_ROWS) + i}
            className="flex min-w-0 flex-wrap gap-x-3"
          >
            <span className="min-w-16 text-ink-muted">{entry.atMs} ms</span>
            <span className="min-w-0 break-all">{callText(entry)}</span>
            {entry.step === step.index && <Here />}
          </li>
        ))}
      </ol>
    </div>
  );
}
