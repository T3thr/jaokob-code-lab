import { COLUMN, columnsOf, lanes, paint, wrap, wrapsWhole } from "@/lib/svg";
import { Frame, Head, LINE, Lines, WIDTH } from "./Frame";

export interface FlowDiagramProps {
  title: string;
  caption?: string;
  /** "horizontal" needs up to 4 steps, whole words that fit and only next-step edges; else it runs down. */
  direction?: "horizontal" | "vertical";
  steps: {
    id: string;
    label: string;
    detail?: string;
    kind?: "start" | "process" | "decision" | "isr" | "end";
  }[];
  /** Each step to the next when left out. An edge naming an unknown step is not drawn. */
  edges?: { from: string; to: string; label?: string; style?: "solid" | "dashed" }[];
}

type Step = FlowDiagramProps["steps"][number];
/** An edge between places in `steps`. */
interface Link {
  from: number;
  to: number;
  label?: string;
  style?: "solid" | "dashed";
}
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const KIND_TH = { start: "เริ่ม", process: "", decision: "ตัดสินใจ", isr: "ISR", end: "จบ" };
const PAD_X = 16;
const GAP = 28;

export function FlowDiagram({ title, caption, direction = "vertical", steps, edges }: FlowDiagramProps) {
  const place = new Map<string, number>();
  for (const [i, step] of steps.entries()) if (!place.has(step.id)) place.set(step.id, i);
  const links: Link[] = edges
    ? edges.flatMap(({ from, to, ...rest }) => {
        const [a, b] = [place.get(from), place.get(to)];
        return a === undefined || b === undefined ? [] : [{ ...rest, from: a, to: b }];
      })
    : steps.slice(1).map((_, i) => ({ from: i, to: i + 1 }));

  const { height, drawing } =
    (direction === "horizontal" && across(steps, links)) || down(steps, links);
  return (
    <Frame
      title={title}
      caption={caption}
      height={height}
      summary={[
        ...steps.map(({ label, detail, kind = "process" }) =>
          [KIND_TH[kind], label, detail && `(${detail})`].filter(Boolean).join(" "),
        ),
        ...links.map(
          ({ from, to, label }) => `${steps[from]?.label} → ${steps[to]?.label}${label ? ` เมื่อ ${label}` : ""}`,
        ),
      ]}
    >
      {drawing}
    </Frame>
  );
}

const inkOf = (link: Link) => (link.style === "dashed" ? paint.accent : paint.soft);
const lineOf = (link: Link) => ({
  fill: "none",
  stroke: inkOf(link),
  strokeWidth: 1.5,
  strokeDasharray: link.style === "dashed" ? "5 4" : undefined,
});

/** Side by side, or null when a label would have to shrink or break to fit. */
function across(steps: Step[], links: Link[]) {
  const starts = new Set(links.map((link) => link.from));
  if (steps.length > 4 || starts.size < links.length || links.some((link) => link.to !== link.from + 1)) return null;
  const gap = Math.max(GAP, ...links.map((link) => columnsOf(link.label ?? "") * COLUMN + 12));
  const width = (WIDTH - 2 - gap * (steps.length - 1)) / steps.length;
  const inner = width - PAD_X * 2;
  if (steps.some((step) => ![step.label, step.detail ?? ""].every((text) => wrapsWhole(text, inner)))) return null;
  const height = Math.max(...steps.map((step) => heightOf(step, inner)));
  // An edge label stands on its arrow, higher than a one-line box.
  const top = Math.max(1, links.some((link) => link.label) ? LINE + 6 - height / 2 : 1);
  const y = top + height / 2;
  return {
    height: top + height + 1,
    drawing: (
      <>
        {steps.map((step, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: ids come from content and may repeat
          <Node key={i} step={step} box={{ x: 1 + i * (width + gap), y: top, width, height }} />
        ))}
        {links.map((link) => {
          const x = 1 + link.from * (width + gap) + width;
          return (
            <g key={link.from} data-edge={`${link.from}-${link.to}`}>
              <path d={`M${x} ${y} H${x + gap - 6}`} {...lineOf(link)} />
              <Head x={x + gap} y={y} to="right" fill={inkOf(link)} />
              <Lines lines={link.label ? [link.label] : []} x={x + gap / 2} y={y - 24} anchor="middle" fill={paint.soft} />
            </g>
          );
        })}
      </>
    ),
  };
}

/**
 * One column. An edge to the next step runs straight down; one that skips ahead takes a lane on the
 * right and one that goes back a lane on the left. Labels sit in the gap beside the step they leave.
 */
function down(steps: Step[], links: Link[]) {
  const next = new Set<number>();
  const routed = links.map((link) => {
    if (link.to <= link.from) return { ...link, side: "left" as const };
    if (link.to > link.from + 1 || next.has(link.from)) return { ...link, side: "right" as const };
    next.add(link.from);
    return { ...link, side: "middle" as const };
  });
  const sideOf = (side: "left" | "right") => {
    // Shortest first, so it gets the inner lane and longer edges pass around it instead of through it.
    const own = routed
      .filter((link) => link.side === side)
      .sort((a, b) => Math.abs(a.to - a.from) - Math.abs(b.to - b.from));
    const lane = lanes(own.map(({ from, to }) => [Math.min(from, to), Math.max(from, to)]));
    const count = Math.max(-1, ...lane) + 1;
    const step = Math.min(14, 84 / Math.max(count, 1));
    return { lane: new Map(own.map((link, i) => [link, lane[i] ?? 0])), step, area: count ? 12 + count * step : 1 };
  };
  const left = sideOf("left");
  const right = sideOf("right");
  const x0 = left.area;
  const x1 = WIDTH - right.area;
  const middle = (x0 + x1) / 2;

  const longest = Math.max(0, ...steps.flatMap((step) => [step.label, step.detail ?? ""]).map(columnsOf));
  const width = Math.min(x1 - x0, Math.max(200, longest * COLUMN + PAD_X * 2 + 2));
  const inner = width - PAD_X * 2;

  // gaps[i] is the space above step i; the last one is below the last step.
  const gaps = Array.from({ length: steps.length + 1 }, () => ({ left: 0, right: 0, straight: 0 }));
  const labels = new Map<Link, { at: number; row: number; lines: string[] }>();
  // Straight edges first, so a skipping edge knows whether its label fits on the same line.
  for (const link of [...routed].sort((a, b) => Number(b.side === "middle") - Number(a.side === "middle"))) {
    const onLeft = link.side === "left";
    // A backward edge leaves upwards, so its label goes above, unless nothing is above.
    const at = onLeft && link.from > 0 && link.to < link.from ? link.from : link.from + 1;
    const gap = gaps[at];
    if (!gap) continue;
    const room = onLeft ? middle - x0 - 10 : x1 - middle - 12;
    const lines = wrap(link.label ?? "", room);
    const wide = columnsOf(link.label ?? "") * COLUMN;
    const shares = link.side === "right" && gap.right === 1 && gap.straight > 0 && gap.straight + wide + 16 <= room;
    labels.set(link, { at, lines, row: onLeft ? gap.left : shares ? 0 : gap.right });
    if (link.side === "middle" && lines.length === 1) gap.straight = wide;
    if (shares) gap.straight = 0;
    else if (onLeft) gap.left += lines.length;
    else gap.right += lines.length;
  }
  const tops: number[] = [];
  let y = 1;
  const boxes: Box[] = steps.map((step, i) => {
    const rows = Math.max(gaps[i]?.left ?? 0, gaps[i]?.right ?? 0);
    tops[i] = y;
    y += rows ? Math.max(GAP, rows * LINE + 12) : i ? GAP : 0;
    const box = { x: middle - width / 2, y, width, height: heightOf(step, inner) };
    y += box.height;
    return box;
  });
  tops[steps.length] = y;
  const after = Math.max(gaps[steps.length]?.left ?? 0, gaps[steps.length]?.right ?? 0);

  return {
    height: y + (after ? after * LINE + 8 : 1),
    drawing: (
      <>
        {routed.map((link, i) => {
          const a = boxes[link.from];
          const b = boxes[link.to];
          const label = labels.get(link);
          if (!a || !b || !label) return null;
          const { side } = link;
          const labelX = side === "middle" ? middle + 10 : side === "right" ? x1 : x0;
          let line: string;
          let head = <Head x={middle} y={b.y} to="down" fill={inkOf(link)} />;
          if (side === "middle") line = `M${middle} ${a.y + a.height} V${b.y - 6}`;
          else {
            const { lane, step } = side === "right" ? right : left;
            const out = 10 + (lane.get(link) ?? 0) * step;
            const laneX = side === "right" ? x1 + out : x0 - out;
            const edge = side === "right" ? a.x + a.width : a.x;
            // Out on the side the edge travels to and in on the near side, so two edges never share a stub.
            const turn = side === "right" ? 7 : -7;
            const enter = b.y + b.height / 2 - turn;
            line = `M${edge} ${a.y + a.height / 2 + turn} H${laneX} V${enter} H${edge + (side === "right" ? 6 : -6)}`;
            head = <Head x={edge} y={enter} to={side === "right" ? "left" : "right"} fill={inkOf(link)} />;
          }
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: two edges may join the same steps
            <g key={i} data-edge={`${link.from}-${link.to}`} data-side={side}>
              <path d={line} {...lineOf(link)} />
              {head}
              <Lines
                lines={label.lines}
                x={labelX}
                y={(tops[label.at] ?? 0) + 3 + label.row * LINE}
                anchor={side === "right" ? "end" : "start"}
                fill={paint.soft}
              />
            </g>
          );
        })}
        {steps.map((step, i) => {
          const box = boxes[i];
          // biome-ignore lint/suspicious/noArrayIndexKey: ids come from content and may repeat
          return box && <Node key={i} step={step} box={box} />;
        })}
      </>
    ),
  };
}

const heightOf = (step: Step, inner: number) =>
  (wrap(step.label, inner).length + wrap(step.detail ?? "", inner).length) * LINE + 16;

function Node({ step, box: { x, y, width, height } }: { step: Step; box: Box }) {
  const kind = step.kind ?? "process";
  const label = wrap(step.label, width - PAD_X * 2);
  const detail = wrap(step.detail ?? "", width - PAD_X * 2);
  const top = y + (height - (label.length + detail.length) * LINE) / 2;
  const isr = kind === "isr";
  const pill = kind === "start" || kind === "end";
  const cut = 12;
  return (
    <g data-kind={kind}>
      {kind === "decision" ? (
        <polygon
          points={`${x},${y + height / 2} ${x + cut},${y} ${x + width - cut},${y} ${x + width},${y + height / 2} ${x + width - cut},${y + height} ${x + cut},${y + height}`}
          fill={paint.surface}
          stroke={paint.high}
          strokeWidth={1.5}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={pill ? Math.min(height / 2, 20) : 4}
          fill={pill ? paint.raised : isr ? paint.tint : paint.surface}
          stroke={isr ? paint.accent : paint.muted}
          strokeWidth={isr ? 2 : 1}
        />
      )}
      <Lines lines={label} x={x + width / 2} y={top} anchor="middle" />
      <Lines
        lines={detail}
        x={x + width / 2}
        y={top + label.length * LINE}
        anchor="middle"
        fill={isr ? paint.soft : paint.muted}
      />
    </g>
  );
}
