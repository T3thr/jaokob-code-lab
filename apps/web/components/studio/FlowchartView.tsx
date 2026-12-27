"use client";

import {
  analyzeCpp,
  type CfgEdge,
  type CfgNode,
  type CompatMode,
  type FunctionCfg,
  type RunRequest,
  type RunResult,
  type VariableSnapshot,
} from "@cp/code-runner";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { callsOf, type FlowPath, pathOf, valuesOf, visitOf } from "@/lib/flow-trace";
import { clip, lanes, paint, wrap } from "@/lib/svg";
import { Head } from "../diagrams/Frame";
import { Choice, control } from "./explorables/ui";

export const FLOW_DEBOUNCE_MS = 300;
/** Calls offered at once: a recursive function can make thousands. */
const CALLS = 6;

export interface FlowchartViewProps {
  /** The editor's text, on every edit. */
  code: string;
  mode: RunRequest["executionProfile"];
  compatMode: CompatMode;
  files?: Record<string, string>;
  result: RunResult | null;
  /** The text `result` came from. */
  resultCode: string | null;
  /** The trace step on show, or null while the learner has not moved since the run. */
  step: number | null;
  onSelectStep: (index: number) => void;
}

/**
 * The program as a flowchart per function, drawn from the syntax tree while the learner types. After a
 * run the same drawing shows the way each call took through it. Code that does not parse for the moment
 * never takes the drawing away: the last one that did stays, dimmed.
 */
export function FlowchartView({ code, mode, compatMode, files, result, resultCode, step, onSelectStep }: FlowchartViewProps) {
  const read = () => {
    const functions = analyzeCpp(code, mode, compatMode, files)?.cfg.functions;
    // A file with no function yet is a program being retyped, so it does not clear the drawing either.
    return functions?.length ? { functions, code, stale: false } : null;
  };
  const [drawn, setDrawn] = useState(() => read() ?? { functions: [] as FunctionCfg[], code, stale: true });
  /** The function the learner picked; until then the drawing follows the trace. */
  const [picked, setPicked] = useState<string>();

  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` is only these inputs
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = read();
      setDrawn((last) => next ?? { ...last, stale: true });
    }, FLOW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [code, mode, compatMode, files]);

  const { functions, stale } = drawn;
  const clean = result !== null && !result.diagnostics.some((d) => d.severity === "error");
  const run = clean && !stale && drawn.code === resultCode && code === resultCode ? result : null;
  const calls = useMemo(() => (run ? callsOf(run.steps) : []), [run]);

  const stepping = run && step !== null ? run.steps[step]?.function : undefined;
  const fn =
    functions.find(({ name }) => name === picked) ??
    functions.find(({ name }) => name === stepping) ??
    functions.find(({ name }) => name === "main" || name === "setup") ??
    functions[0];
  const own = calls.filter((call) => call.function === fn?.name);
  const call =
    own.find(({ steps }) => step !== null && steps.includes(step)) ??
    (step === null ? own[0] : own.findLast(({ steps }) => (steps[0] ?? 0) <= step)) ??
    own[0];
  /** The step whose values show: the trace's own while it is in this call, else the call's last. */
  const inCall = step !== null && call?.steps.includes(step);
  const at = inCall ? step : (call?.steps.at(-1) ?? 0);
  const path = useMemo(() => (run && fn && call ? pathOf(fn, call, run.steps) : null), [run, fn, call]);

  /** The call's last step, where its variables hold their final values and its return stands. */
  const showCall = (number: number) => {
    const last = own[number - 1]?.steps.at(-1);
    if (last === undefined) return;
    setPicked(fn?.name);
    onSelectStep(last);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 [font-variant-ligatures:none]" data-slot="flowchart" data-stale={stale || undefined}>
      {/* The pill has its own line at all times, so nothing moves when it comes and goes. */}
      <div className="flex min-h-6 items-center justify-between gap-3 text-xs leading-5 text-ink-muted">
        <p>
          {!fn
            ? "พอโค้ดมีฟังก์ชันที่ปิดวงเล็บครบ แผนผังจะขึ้นที่นี่"
            : stale
              ? "แผนผังล่าสุดก่อนแก้โค้ด"
              : run
                ? "เส้นทึบคือทางที่รอบนี้เดินจริง แตะกล่องเพื่อไปยังขั้นนั้น"
                : "กดรัน แล้วทางที่โปรแกรมเดินจริงจะขึ้นทับบนแผนผังนี้"}
        </p>
        {stale && (
          <span data-slot="typing" className="shrink-0 rounded-[4px] border border-hairline-strong bg-raised px-2 text-ink-secondary">
            กำลังพิมพ์...
          </span>
        )}
      </div>
      {fn && (
        <div
          className={`grid min-w-0 grid-cols-1 gap-4 transition-opacity duration-200 motion-reduce:transition-none ${stale ? "opacity-50" : ""}`}
        >
          {functions.length > 1 && (
            <Choice
              legend="ฟังก์ชัน"
              options={functions.map(({ name }) => ({ value: name, label: `${name}()` }))}
              value={fn.name}
              onChange={setPicked}
            />
          )}
          {run && !call && (
            <p className="text-sm leading-6 text-ink-secondary">
              รอบนี้โปรแกรมไม่ได้เดินผ่านคำสั่งใดใน <code className="font-mono">{fn.name}()</code>
            </p>
          )}
          {run && call && (
            <>
              {own.length > 1 && <CallSwitcher name={fn.name} total={own.length} value={call.number} onChange={showCall} />}
              <Values {...valuesOf(run, fn, call, at)} step={at} returnType={fn.returnType} />
            </>
          )}
          <Blueprint
            fn={fn}
            path={path}
            current={inCall ? path?.nodeAt.get(at) : undefined}
            // From a call only looked at, a press starts at the node's first visit.
            visit={(node) => (run && call && path ? visitOf(node, call, path, run.steps, inCall ? at : -1) : undefined)}
            onVisit={onSelectStep}
          />
        </div>
      )}
    </div>
  );
}

function CallSwitcher({
  name,
  total,
  value,
  onChange,
}: {
  name: string;
  total: number;
  value: number;
  onChange: (number: number) => void;
}) {
  const first = Math.floor((value - 1) / CALLS) * CALLS + 1;
  const last = Math.min(total, first + CALLS - 1);
  const page = (to: number, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      aria-disabled={to < 1 || to > total}
      onClick={() => to >= 1 && to <= total && onChange(to)}
      className={control}
    >
      {icon}
    </button>
  );
  return (
    <div className="grid min-w-0 gap-2">
      <Choice
        legend={`เรียก ${name}() ทั้งหมด ${total} ครั้ง`}
        options={Array.from({ length: last - first + 1 }, (_, i) => ({ value: first + i, label: `Call #${first + i}` }))}
        value={value}
        onChange={onChange}
      />
      {total > CALLS && (
        <div className="flex items-center gap-2">
          {page(first - CALLS, "ชุดก่อนหน้า", <ChevronLeftIcon size={16} strokeWidth={1.5} aria-hidden />)}
          {page(first + CALLS, "ชุดถัดไป", <ChevronRightIcon size={16} strokeWidth={1.5} aria-hidden />)}
          <p className="text-xs text-ink-muted tabular-nums">
            Call #{first} ถึง #{last} จาก {total}
          </p>
        </div>
      )}
    </div>
  );
}

function Values({
  args,
  locals,
  returned,
  returnType,
  step,
}: ReturnType<typeof valuesOf> & { returnType: string; step: number }) {
  const list = (vars: VariableSnapshot[], none: string) =>
    vars.length === 0 ? (
      <span className="text-ink-muted">{none}</span>
    ) : (
      vars.map((v, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a frame's variables keep their order, and a name can repeat in an inner block
          key={i}
          className="max-w-full truncate font-mono"
          title={`${v.type} ${v.name} = ${v.value}`}
        >
          {v.name} = {v.value === "?" ? "ยังไม่ถูกเขียน" : v.value}
        </span>
      ))
    );
  const row = (slot: string, term: string, value: ReactNode) => (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 py-2">
      <dt className="text-ink-secondary">{term}</dt>
      <dd data-slot={slot} className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
        {value}
      </dd>
    </div>
  );
  return (
    <dl className="divide-y divide-hairline border-y border-hairline text-sm leading-6 tabular-nums">
      {row("args", "อาร์กิวเมนต์", list(args, "ไม่มี"))}
      {row(
        "locals",
        "ตัวแปร",
        <>
          {list(locals, "ยังไม่มี")}
          <span className="ml-auto text-xs leading-6 text-ink-muted">ขั้นที่ {step + 1}</span>
        </>,
      )}
      {row(
        "returned",
        "ค่าที่คืน",
        returned === undefined ? (
          <span className="text-ink-muted">{returnType === "void" ? "ไม่มี (void)" : "ยังไม่ได้คืนค่า"}</span>
        ) : (
          <span className="font-mono">{returned}</span>
        ),
      )}
    </dl>
  );
}

// ── drawing ──────────────────────────────────────────────────────────────────

/** 14-unit text stays over 11 px, and a 52-unit box over 44 px, down to a 340 px wide drawing. */
const WIDTH = 400;
const LINE = 20;
const MIN_BOX = 52;
const GAP = 24;
/** Room for the line number left of the code. */
const GUTTER = 40;
const MAX_LINES = 3;

type Side = "middle" | "left" | "right";
interface Box {
  y: number;
  height: number;
  lines: string[];
}

interface Link {
  edge: CfgEdge;
  side: Side;
  d: string;
  /** Where its arrowhead points. */
  tip: { x: number; y: number; to: "down" | "left" | "right" };
}

const isCondition = ({ kind }: CfgNode) => kind === "if" || kind === "while" || kind === "doWhile" || kind === "for";

/**
 * One column in source order, whatever the nesting. An edge to the next box runs straight down, one that
 * skips ahead takes a lane on the right, and one that loops back a lane on the left. Edges into one box
 * share a lane, as do those that fan out of one switch.
 */
function layout({ name, nodes, edges }: FunctionCfg) {
  const place = new Map(nodes.map((node, i) => [node.id, i]));
  const straight = new Set<string>();
  const routed = edges.map((edge) => {
    const from = place.get(edge.from) ?? 0;
    const to = place.get(edge.to) ?? 0;
    let side: Side = to > from ? "right" : "left";
    if (to === from + 1 && !straight.has(edge.from)) {
      side = "middle";
      straight.add(edge.from);
    }
    const fan = nodes[from]?.kind === "switch" && edge.branch !== -1;
    return { edge, from, to, side, bus: `${side}:${fan ? `from ${from}` : `to ${to}`}` };
  });
  const sideOf = (side: Side) => {
    const spans = new Map<string, [number, number]>();
    for (const { bus, from, to, side: own } of routed) {
      if (own !== side) continue;
      const [low, high] = spans.get(bus) ?? [from, from];
      spans.set(bus, [Math.min(low, from, to), Math.max(high, from, to)]);
    }
    // Shortest first, so it gets the inner lane and longer ones pass around it instead of through it.
    const buses = [...spans].sort(([, a], [, b]) => a[1] - a[0] - (b[1] - b[0]));
    const lane = lanes(buses.map(([, span]) => span));
    const count = Math.max(-1, ...lane) + 1;
    const step = Math.min(12, 72 / Math.max(count, 1));
    return { out: new Map(buses.map(([bus], i) => [bus, 12 + (lane[i] ?? 0) * step])), area: count ? 12 + count * step : 2 };
  };
  const left = sideOf("left");
  const right = sideOf("right");
  const x = left.area;
  const width = WIDTH - left.area - right.area;
  const middle = x + width / 2;

  let y = 2;
  const boxes: Box[] = nodes.map((node) => {
    const text = node.kind === "end" ? `จบ ${name}()` : node.kind === "start" ? `เริ่ม ${node.label}` : node.label;
    const room = width - GUTTER - 12;
    let lines = wrap(text, room);
    if (lines.length > MAX_LINES) lines = [...lines.slice(0, MAX_LINES - 1), clip(lines.slice(MAX_LINES - 1).join(" "), room)];
    const rows = lines.length + (isCondition(node) ? 1 : 0);
    const box = { y, height: Math.max(MIN_BOX, rows * LINE + 12), lines };
    y += box.height + GAP;
    return box;
  });

  /** Ways out of each box on one side, so two of them never leave from the same point. */
  const exits = new Map<string, string[]>();
  const links = routed.flatMap(({ edge, from, to, side, bus }): Link[] => {
    const a = boxes[from];
    const b = boxes[to];
    if (!a || !b) return [];
    if (side === "middle")
      return [{ edge, side, d: `M${middle} ${a.y + a.height} V${b.y - 6}`, tip: { x: middle, y: b.y, to: "down" } }];
    const key = `${side}:${from}`;
    const ways = exits.get(key) ?? [];
    if (!ways.includes(bus)) ways.push(bus);
    exits.set(key, ways);
    const leave = a.y + a.height - 14 - ways.indexOf(bus) * 8;
    const enter = b.y + 14;
    const edgeX = side === "right" ? x + width : x;
    const out = (side === "right" ? right : left).out.get(bus) ?? 0;
    const laneX = side === "right" ? edgeX + out : edgeX - out;
    return [
      {
        edge,
        side,
        d: `M${edgeX} ${leave} H${laneX} V${enter} H${edgeX + (side === "right" ? 6 : -6)}`,
        tip: { x: edgeX, y: enter, to: side === "right" ? "left" : "right" },
      },
    ];
  });
  return { x, width, boxes, links, height: y - GAP + 2 };
}

/** The drawing depends on the code alone; a call only colors it, so every call shows on the same blueprint. */
function Blueprint({
  fn,
  path,
  current,
  visit,
  onVisit,
}: {
  fn: FunctionCfg;
  path: FlowPath | null;
  current: string | undefined;
  visit: (node: CfgNode) => number | undefined;
  onVisit: (index: number) => void;
}) {
  const id = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const { x, width, boxes, links, height } = useMemo(() => layout(fn), [fn]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the box to show is whichever `current` marked
  useLayoutEffect(() => {
    const box = scroller.current;
    const node = box?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!box || !node) return;
    // Not scrollIntoView(): that would move the page too.
    const top = node.offsetTop;
    if (top < box.scrollTop || top + node.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top - (box.clientHeight - node.offsetHeight) / 2;
  }, [current, fn]);

  const taken = (edge: CfgEdge) => path?.taken.has(edge) ?? false;
  // Ways taken go on top, where lanes are shared.
  const ordered = path ? [...links].sort((a, b) => Number(taken(a.edge)) - Number(taken(b.edge))) : links;
  const percent = (value: number, total: number) => `${(value / total) * 100}%`;

  return (
    <div ref={scroller} className="relative max-h-[min(640px,72dvh)] min-w-0 overflow-y-auto rounded-[8px] border border-hairline bg-canvas p-2">
      <div className="relative mx-auto w-full max-w-[440px]">
        <svg
          viewBox={`0 0 ${WIDTH} ${height}`}
          role="img"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-text`}
          className="block w-full font-mono tabular-nums"
        >
          <title id={`${id}-title`}>{`แผนผังการทำงานของ ${fn.name}()`}</title>
          <desc id={`${id}-text`}>{fn.nodes.map((node) => `บรรทัด ${node.line} ${node.label}`).join(" · ")}</desc>
          {ordered.map(({ edge, side, d, tip }) => {
            const on = taken(edge);
            const color = on ? paint.accent : path ? paint.muted : paint.soft;
            return (
              <g key={`${edge.from}-${edge.to}-${edge.branch ?? ""}`} data-edge={`${edge.from}-${edge.to}`} data-side={side} data-branch={edge.branch} data-taken={on || undefined}>
                <path d={d} fill="none" stroke={color} strokeWidth={on ? 2.5 : 1.25} strokeDasharray={path && !on ? "3 4" : undefined} />
                <Head {...tip} fill={color} />
              </g>
            );
          })}
          {fn.nodes.map((node, i) => {
            const box = boxes[i];
            return (
              box && (
                <Shape
                  key={node.id}
                  node={node}
                  box={box}
                  x={x}
                  width={width}
                  state={!path ? "plain" : node.id === current ? "current" : path.visited.has(node.id) ? "visited" : "skipped"}
                  rounds={path?.rounds.get(node.id)}
                  ways={links.filter(({ edge }) => edge.from === node.id).map(({ edge, side }) => ({ side, branch: edge.branch, on: taken(edge) }))}
                />
              )
            );
          })}
        </svg>
        {path &&
          fn.nodes.map((node, i) => {
            const box = boxes[i];
            const to = visit(node);
            if (!box || to === undefined) return null;
            const rounds = path.rounds.get(node.id);
            return (
              <button
                key={node.id}
                type="button"
                data-node={node.id}
                aria-label={`บรรทัด ${node.line} ${node.label}${rounds === undefined ? "" : ` วน ${rounds} รอบ`}`}
                aria-current={node.id === current ? "step" : undefined}
                onClick={() => onVisit(to)}
                className="absolute rounded-[4px] border border-transparent transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                style={{
                  left: percent(x, WIDTH),
                  top: percent(box.y, height),
                  width: percent(width, WIDTH),
                  height: percent(box.height, height),
                }}
              />
            );
          })}
      </div>
    </div>
  );
}

const BRANCH_TH: Record<number, string> = { 1: "จริง", 0: "เท็จ" };

function Shape({
  node,
  box: { y, height, lines },
  x,
  width,
  state,
  rounds,
  ways,
}: {
  node: CfgNode;
  box: Box;
  x: number;
  width: number;
  state: "plain" | "visited" | "current" | "skipped";
  rounds: number | undefined;
  ways: { side: Side; branch?: number; on: boolean }[];
}) {
  const condition = isCondition(node);
  const pointed = condition || node.kind === "switch";
  const pill = node.kind === "start" || node.kind === "end" || node.kind === "case" || node.kind === "label";
  const look = {
    fill: state === "current" ? paint.tint : pill ? paint.raised : paint.surface,
    stroke: state === "current" ? paint.accent : state === "skipped" ? paint.line : pointed ? paint.high : paint.muted,
    strokeWidth: state === "current" ? 2.5 : pointed ? 1.5 : 1,
  };
  const ink = state === "skipped" ? paint.muted : paint.ink;
  const top = y + (height - (lines.length + Number(condition)) * LINE) / 2;
  const cut = 12;
  const at: Record<Side, { x: number; anchor: "start" | "middle" | "end" }> = {
    left: { x: x + 18, anchor: "start" },
    middle: { x: x + width / 2, anchor: "middle" },
    right: { x: x + width - 18, anchor: "end" },
  };
  // The count takes whichever place in the bottom row no way out needs; a condition has two at most.
  const free = (["left", "right", "middle"] as const).find((side) => !ways.some((way) => way.side === side)) ?? "middle";
  const row = (side: Side, text: string, fill: string) => (
    <text key={`${side} ${text}`} x={at[side].x} y={top + lines.length * LINE + 15} fontSize={14} fill={fill} textAnchor={at[side].anchor}>
      {text}
    </text>
  );
  return (
    <g data-kind={node.kind} data-state={state} data-line={node.line}>
      {pointed ? (
        <polygon
          points={`${x},${y + height / 2} ${x + cut},${y} ${x + width - cut},${y} ${x + width},${y + height / 2} ${x + width - cut},${y + height} ${x + cut},${y + height}`}
          {...look}
        />
      ) : (
        <rect x={x} y={y} width={width} height={height} rx={pill ? 20 : 4} {...look} />
      )}
      {node.kind === "call" && (
        <path d={`M${x + 5} ${y} V${y + height} M${x + width - 5} ${y} V${y + height}`} stroke={look.stroke} strokeWidth={1} />
      )}
      <text x={x + GUTTER - 10} y={top + 15} fontSize={14} fill={paint.muted} textAnchor="end">
        {node.line}
      </text>
      {lines.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a line's place is its identity
        <text key={i} x={x + GUTTER} y={top + i * LINE + 15} fontSize={14} fill={ink}>
          {line}
        </text>
      ))}
      {condition &&
        (["left", "middle", "right"] as const).map((side) => {
          const own = ways.filter((way) => way.side === side);
          return own.length > 0 && row(side, own.map(({ branch }) => BRANCH_TH[branch ?? 1]).join(" / "), own.some(({ on }) => on) ? paint.ink : paint.muted);
        })}
      {rounds !== undefined && row(free, `วน ${rounds} รอบ`, paint.soft)}
    </g>
  );
}
