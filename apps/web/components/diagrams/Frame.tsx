import { type ReactNode, useId } from "react";
import { columnsOf, COLUMN, paint, wrap } from "@/lib/svg";

/**
 * Every lesson diagram draws 360 units wide in 14-unit text: 11 px or more down to a 283 px wide
 * drawing. The narrowest a lesson gives is 286 px, inside a DeepDive in the 768 px split view.
 */
export const WIDTH = 360;
/** Height of one line of text. */
export const LINE = 20;
/** The tallest a `oneScreen` drawing renders, in px: under the fold line of a 900 px laptop with its caption. */
const ONE_SCREEN = 520;

/**
 * The figure around a drawing, a card where the reading column (its nearest @container) can spare the
 * padding. In a narrower one it bleeds into the column's own 16 px gutters instead. `summary` says in words what the drawing shows: role="img" hides its text.
 */
export function Frame({
  title,
  caption,
  note,
  summary,
  height,
  oneScreen = false,
  children,
}: {
  title: string;
  caption?: string;
  note?: string;
  summary: readonly string[];
  height: number;
  /** Scanned as one table, so it stops growing at ONE_SCREEN. Taller content than that keeps its 14 px text instead. */
  oneScreen?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const empty = summary.length === 0;
  return (
    <figure
      data-slot="diagram"
      className="not-prose my-6 grid min-w-0 grid-cols-1 gap-3 border-y border-hairline bg-surface p-4 @max-sm:-mx-4 @sm:rounded-[12px] @sm:border"
    >
      <figcaption className="grid min-w-0 gap-1 wrap-anywhere">
        <span className="text-base leading-6 font-medium">{title}</span>
        {caption && <span className="text-sm leading-6 text-ink-secondary">{caption}</span>}
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${empty ? LINE : height}`}
        role="img"
        aria-labelledby={id}
        aria-describedby={`${id}-summary`}
        className={`w-full max-w-[560px] justify-self-center font-mono tabular-nums [font-variant-ligatures:none] ${oneScreen && height <= ONE_SCREEN ? "max-h-[520px]" : ""}`}
      >
        <title id={id}>{title}</title>
        <desc id={`${id}-summary`}>{empty ? NOTHING : summary.join(" · ")}</desc>
        {empty ? <Lines lines={[NOTHING]} x={WIDTH / 2} y={0} anchor="middle" fill={paint.muted} /> : children}
      </svg>
      {note && <p className="text-sm leading-6 wrap-anywhere text-ink-secondary">{note}</p>}
    </figure>
  );
}
const NOTHING = "ยังไม่มีข้อมูลให้วาด";

/** Lines of text from the top edge `y` down. */
export function Lines({
  lines,
  x,
  y,
  fill = paint.ink,
  anchor = "start",
  struck = false,
}: {
  lines: readonly string[];
  x: number;
  y: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  struck?: boolean;
}) {
  return lines.map((line, i) => (
    <text
      // biome-ignore lint/suspicious/noArrayIndexKey: a line's place is its identity
      key={i}
      x={x}
      y={y + LINE * i + 15}
      fontSize={14}
      fill={fill}
      textAnchor={anchor}
      textDecoration={struck ? "line-through" : undefined}
    >
      {line}
    </text>
  ));
}

/** A name with its value at the right edge, or on the lines below when one line cannot hold both. */
export function pair(name: string, value: string | undefined, width: number) {
  const names = wrap(name, width);
  const values = wrap(value ?? "", width);
  const beside =
    names.length === 1 && values.length === 1 && (columnsOf(name) + columnsOf(value ?? "") + 2) * COLUMN <= width;
  const below = beside ? 0 : names.length;
  return { names, values, below, height: LINE * (below + values.length) };
}

/** A filled arrowhead with its tip at x, y. Drawn, not a <marker>: marker ids would clash on one page. */
export function Head({
  x,
  y,
  to,
  fill,
}: {
  x: number;
  y: number;
  to: "right" | "left" | "down";
  fill: string;
}) {
  const [a, b] = {
    right: [`${x - 7},${y - 4}`, `${x - 7},${y + 4}`],
    left: [`${x + 7},${y - 4}`, `${x + 7},${y + 4}`],
    down: [`${x - 4},${y - 7}`, `${x + 4},${y - 7}`],
  }[to];
  return <polygon points={`${x},${y} ${a} ${b}`} fill={fill} />;
}
