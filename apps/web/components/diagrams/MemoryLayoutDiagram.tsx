import { COLUMN, columnsOf, paint, wrap } from "@/lib/svg";
import { Frame, Head, LINE, Lines, pair, WIDTH } from "./Frame";

export interface MemoryLayoutDiagramProps {
  title: string;
  caption?: string;
  cells: {
    label: string;
    value?: string;
    /** Worked out from the cells before it when left out. */
    offset?: string | number;
    bytes?: number;
    kind?: "data" | "padding" | "pointer" | "null" | "freed" | "highlight";
  }[];
  /** The sum of the cells when left out, unless the offsets are addresses, which need not adjoin. */
  totalBytes?: number;
  note?: string;
}

// Never colour alone: each kind also differs in dash, hatch, strike, weight or the mark at its right edge.
const KIND = {
  data: { stroke: paint.muted, ink: paint.ink, th: "" },
  padding: { stroke: paint.muted, ink: paint.muted, th: "ช่องเติม" },
  pointer: { stroke: paint.accent, ink: paint.accent, th: "ตัวชี้" },
  null: { stroke: paint.muted, ink: paint.muted, th: "ชี้ไปที่ NULL" },
  freed: { stroke: paint.error, ink: paint.error, th: "คืนแล้ว" },
  highlight: { stroke: paint.accent, ink: paint.ink, th: "จุดที่ต้องดู" },
};
/** Byte slots drawn for one cell; a longer one shows a break, and its size in figures. */
const SLOTS = 16;
const PAD = 8;
const GAP = 4;

type Cell = MemoryLayoutDiagramProps["cells"][number];

/** Each cell's offset as written, or counted on from the cell before in the same base. */
function offsetsOf(cells: Cell[]): (string | undefined)[] {
  let next: number | undefined = 0;
  let hex = false;
  return cells.map(({ offset, bytes }) => {
    if (offset !== undefined) {
      next = Number(offset);
      hex = /^0x/i.test(String(offset));
    }
    const at = next;
    next = at === undefined || Number.isNaN(at) || bytes === undefined ? undefined : at + bytes;
    if (offset !== undefined) return String(offset);
    if (at === undefined || Number.isNaN(at) || bytes === undefined) return undefined;
    return hex ? `0x${at.toString(16).toUpperCase()}` : String(at);
  });
}

/** Memory as a column of cells, lowest offset on top, with one slot per byte under each cell. */
export function MemoryLayoutDiagram({ title, caption, cells, totalBytes, note }: MemoryLayoutDiagramProps) {
  const offsets = offsetsOf(cells);
  const addresses = offsets.some((offset) => /^0x/i.test(offset ?? ""));
  const place = addresses ? "ที่อยู่" : "offset";
  const total =
    totalBytes ??
    (!addresses && cells.every((cell) => cell.bytes !== undefined)
      ? cells.reduce((sum, cell) => sum + (cell.bytes ?? 0), 0)
      : undefined);
  const hasOffsets = offsets.some((offset) => offset !== undefined);
  const hasBytes = cells.some((cell) => cell.bytes !== undefined);
  const widest = Math.max(columnsOf(place), ...offsets.map((offset) => columnsOf(offset ?? "")));
  const left = hasOffsets ? Math.min(widest, 12) * COLUMN + PAD : 1;
  const right = WIDTH - (hasBytes ? 5 * COLUMN : 1);
  const slot = (right - left - PAD * 2) / SLOTS;

  let bottom = hasOffsets || hasBytes ? LINE + GAP : 1;
  const rows = cells.map((cell, i) => {
    const kind = cell.kind ?? "data";
    const mark = kind === "pointer" || kind === "null" ? 28 : 0;
    const text = pair(cell.label, cell.value, right - left - PAD * 2 - mark);
    const offset = wrap(offsets[i] ?? "", left - PAD);
    const top = bottom;
    const height = PAD + Math.max(text.height, LINE * Math.max(offset.length, 1)) + (cell.bytes ? 14 : PAD - 2);
    bottom = top + height + GAP;
    return { cell, kind, mark, text, offset, top, height, ...KIND[kind] };
  });

  return (
    <Frame
      title={title}
      caption={caption}
      note={note}
      height={bottom + (total === undefined ? 0 : LINE)}
      summary={rows.map(({ cell, th }, i) =>
        [
          offsets[i] === undefined ? "" : `${place} ${offsets[i]}`,
          cell.value ? `${cell.label} = ${cell.value}` : cell.label,
          cell.bytes === undefined ? "" : `${cell.bytes} ไบต์`,
          th,
        ]
          .filter(Boolean)
          .join(" "),
      )}
    >
      {hasOffsets && <Lines lines={[place]} x={0} y={0} fill={paint.muted} />}
      {hasBytes && <Lines lines={["ไบต์"]} x={WIDTH} y={0} fill={paint.muted} anchor="end" />}
      {rows.map(({ cell, kind, mark, text, offset, top, height, stroke, ink }) => (
        <g key={top} data-kind={kind}>
          <Lines lines={offset} x={0} y={top + PAD} fill={paint.soft} />
          <rect
            x={left}
            y={top}
            width={right - left}
            height={height}
            rx={4}
            fill={kind === "highlight" ? paint.tint : "none"}
            stroke={stroke}
            strokeWidth={kind === "highlight" ? 2 : 1}
            strokeDasharray={kind === "padding" || kind === "freed" ? "4 3" : undefined}
          />
          <Lines lines={text.names} x={left + PAD} y={top + PAD} fill={ink} struck={kind === "freed"} />
          <Lines
            lines={text.values}
            x={right - PAD - mark}
            y={top + PAD + LINE * text.below}
            fill={kind === "data" || kind === "highlight" ? paint.soft : ink}
            anchor="end"
          />
          {mark > 0 && (
            <path
              d={`M${right - PAD - 20} ${top + PAD + 10} H${right - PAD - 2}${kind === "null" ? " m0 -7 v14" : ""}`}
              stroke={stroke}
              strokeWidth={1.5}
              fill="none"
            />
          )}
          {kind === "pointer" && <Head x={right - PAD} y={top + PAD + 10} to="right" fill={stroke} />}
          {cell.bytes !== undefined && (
            <>
              <Slots
                x={left + PAD}
                y={top + height - 12}
                width={slot}
                bytes={cell.bytes}
                hatched={kind === "padding"}
                color={stroke}
              />
              <Lines
                lines={[cell.bytes.toLocaleString("en-US")]}
                x={WIDTH}
                y={top + PAD}
                fill={paint.soft}
                anchor="end"
              />
            </>
          )}
        </g>
      ))}
      {total !== undefined && (
        <Lines lines={[`รวม ${total.toLocaleString("en-US")} ไบต์`]} x={WIDTH} y={bottom} anchor="end" />
      )}
    </Frame>
  );
}

function Slots({
  x,
  y,
  width,
  bytes,
  hatched,
  color,
}: {
  x: number;
  y: number;
  width: number;
  bytes: number;
  hatched: boolean;
  color: string;
}) {
  const shown = Array.from({ length: Math.min(bytes, SLOTS) }, (_, i) => x + i * width);
  return shown.map((at, i) =>
    bytes > SLOTS && (i === SLOTS - 4 || i === SLOTS - 3) ? (
      <path key={at} d={`M${at + 3} ${y + 7} l4 -8`} stroke={color} />
    ) : (
      <g key={at}>
        <rect
          x={at}
          y={y}
          width={width - 2}
          height={6}
          rx={1}
          fill={hatched ? "none" : color}
          stroke={color}
          strokeWidth={hatched ? 1 : 0}
        />
        {hatched && <path d={`M${at + 2} ${y + 6} l5 -6`} stroke={color} />}
      </g>
    ),
  );
}
