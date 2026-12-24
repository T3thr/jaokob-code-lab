import type { ReactNode } from "react";
import { COLUMN, columnsOf, paint, wrap } from "@/lib/svg";
import { Frame, LINE, Lines, WIDTH } from "./Frame";

export interface TimingDiagramProps {
  title: string;
  caption?: string;
  unit?: "ms" | "us";
  /** End of the time axis. Left out, it is the first tick after the last change. */
  total?: number;
  signals: { name: string; levels: { at: number; high: boolean; label?: string }[] }[];
  markers?: { at: number; label: string }[];
}

const LEFT = 20;
const RIGHT = WIDTH - 4;
const WAVE = 28;

/** A 1, 2 or 5 step that cuts `span` into five parts or fewer. */
function tickStep(span: number): number {
  const power = 10 ** Math.floor(Math.log10(span / 5));
  return power * ([1, 2, 5].find((m) => m * power * 5 >= span * (1 - 1e-9)) ?? 10);
}
const tidy = (value: number) => Number(value.toPrecision(12));

/** Digital waveforms on one time axis, with dashed lines at the events that matter. */
export function TimingDiagram({ title, caption, unit = "ms", total, signals, markers = [] }: TimingDiagramProps) {
  const unitText = unit === "us" ? "µs" : "ms";
  const last = Math.max(0, ...signals.flatMap((s) => s.levels.map((l) => l.at)), ...markers.map((m) => m.at));
  const guess = tickStep(last || 1);
  const fixed = total !== undefined && total > 0;
  const end = fixed ? total : tidy((Math.floor(last / guess + 1e-9) + 1) * guess);
  const step = fixed ? tickStep(end) : guess;
  const xOf = (at: number) => LEFT + (Math.min(Math.max(at, 0), end) / end) * (RIGHT - LEFT);

  // One row per event, so neither close events nor long names ever share a line.
  let bottom = 0;
  const events = markers
    .filter((marker) => marker.at >= 0 && marker.at <= end)
    .sort((a, b) => a.at - b.at)
    .map((marker) => {
      const x = xOf(marker.at);
      const flip = x > (LEFT + RIGHT) / 2;
      const lines = wrap(marker.label, (flip ? x : WIDTH - x) - 8);
      const y = bottom;
      bottom += Math.max(lines.length, 1) * LINE;
      return { ...marker, x, flip, lines, y };
    });

  const channels = signals.map(({ name, levels }) => {
    const sorted = levels.filter((level) => level.at < end).sort((a, b) => a.at - b.at);
    const names = wrap(name, WIDTH);
    const top = bottom + 8;
    const high = top + names.length * LINE + 4;
    const spans = sorted
      .map((level, i) => {
        const x1 = xOf(level.at);
        const x2 = xOf(sorted[i + 1]?.at ?? end);
        return { ...level, x1, x2, y: level.high ? high : high + WAVE };
      })
      // Two levels at one instant: the later one wins.
      .filter((span) => span.x2 > span.x1);
    const fits = (span: (typeof spans)[number]) => columnsOf(span.label ?? "") * COLUMN + 8 <= span.x2 - span.x1;
    // A label wider than its pulse is listed under the wave with its time.
    const listed = spans
      .filter((span) => span.label && !fits(span))
      .flatMap((span) => wrap(`${tidy(span.at)} ${unitText}: ${span.label}`, WIDTH - LEFT));
    bottom = high + WAVE + 6 + listed.length * LINE;
    return { name, names, top, high, spans, fits, listed };
  });

  const axis = bottom + 6;
  const ticks = Array.from({ length: Math.floor(end / step + 1e-9) + 1 }, (_, i) => tidy(i * step));
  // Long figures (a 32-bit millis() count) leave room for the first and last only.
  const widest = Math.max(...ticks.map((tick) => columnsOf(tick.toLocaleString("en-US")))) * COLUMN + 8;
  const every = Math.ceil(widest / Math.max(1, xOf(step) - LEFT));

  return (
    <Frame
      title={title}
      caption={caption}
      height={axis + 8 + LINE * 2}
      summary={
        signals.length + events.length === 0
          ? []
          : [
              ...channels.map(
                ({ name, spans }) =>
                  `${name}: ${spans.map((s) => `${tidy(s.at)} ${unitText} ${s.high ? "HIGH" : "LOW"}${s.label ? ` (${s.label})` : ""}`).join(", ")}`,
              ),
              ...events.map((event) => `${event.label} ที่ ${tidy(event.at)} ${unitText}`),
            ]
      }
    >
      {channels.map(({ top, high, spans }) => (
        <g key={top}>
          <Lines lines={["H"]} x={0} y={high - 7} fill={paint.muted} />
          <Lines lines={["L"]} x={0} y={high + WAVE - 13} fill={paint.muted} />
          {spans.map(
            (span) =>
              span.high && (
                <rect key={span.x1} x={span.x1} y={high} width={span.x2 - span.x1} height={WAVE} fill={paint.raised} />
              ),
          )}
        </g>
      ))}
      {events.map(({ x, y }) => (
        <line
          key={y}
          data-slot="marker"
          x1={x}
          x2={x}
          y1={y + 2}
          y2={axis}
          stroke={paint.accent}
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
      ))}
      {channels.map(({ top, names, high, spans, fits, listed }) => (
        <g key={top}>
          <Halo color={paint.surface}>
            <Lines lines={names} x={0} y={top} />
          </Halo>
          <path
            data-slot="wave"
            d={spans.map((span, i) => `${i ? "V" : `M${span.x1} `}${span.y} H${span.x2}`).join(" ")}
            fill="none"
            stroke={paint.high}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {spans.map(
            (span) =>
              span.label &&
              fits(span) && (
                <Halo key={span.x1} color={span.high ? paint.raised : paint.surface}>
                  <Lines
                    lines={[span.label]}
                    x={(span.x1 + span.x2) / 2}
                    y={high + 4}
                    anchor="middle"
                    fill={paint.soft}
                  />
                </Halo>
              ),
          )}
          <Halo color={paint.surface}>
            <Lines lines={listed} x={LEFT} y={high + WAVE + 6} fill={paint.soft} />
          </Halo>
        </g>
      ))}
      <path
        d={`M${LEFT} ${axis} H${RIGHT} ${ticks.map((tick) => `M${xOf(tick)} ${axis} v5`).join(" ")}`}
        fill="none"
        stroke={paint.muted}
      />
      {ticks.map((tick, i) => {
        const x = xOf(tick);
        if (i % every) return null;
        const half = (columnsOf(tick.toLocaleString("en-US")) * COLUMN) / 2;
        return (
          <Lines
            key={tick}
            lines={[tick.toLocaleString("en-US")]}
            x={Math.min(Math.max(x, half), WIDTH - half)}
            y={axis + 7}
            anchor="middle"
            fill={paint.muted}
          />
        );
      })}
      <Lines lines={[`เวลา (${unitText})`]} x={WIDTH} y={axis + 7 + LINE} anchor="end" fill={paint.muted} />
      {events.map(({ x, y, flip, lines }) => (
        <Halo key={y} color={paint.surface}>
          <Lines lines={lines} x={flip ? x - 6 : x + 6} y={y} anchor={flip ? "end" : "start"} fill={paint.accent} />
        </Halo>
      ))}
    </Frame>
  );
}

/** Outlines text in the colour behind it, so an event line that runs past does not cross the words. */
const Halo = ({ color, children }: { color: string; children: ReactNode }) => (
  <g stroke={color} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
    {children}
  </g>
);
