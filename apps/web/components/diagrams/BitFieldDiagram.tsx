import { COLUMN, columnsOf, lanes, paint } from "@/lib/svg";
import { Frame, LINE, Lines, pair, WIDTH } from "./Frame";

export interface BitFieldDiagramProps {
  title: string;
  caption?: string;
  /** Binary digits, most significant first, or a number. A negative number shows its two's complement. */
  bits: string | number;
  width?: 4 | 8 | 16;
  /** Bit positions, 0 = LSB. */
  highlightBits?: number[];
  groups?: { from: number; to: number; label: string }[];
  annotations?: { label: string; value: string }[];
}

/** Exactly `width` digits. What does not fit is dropped from the top, as C does for an unsigned type. */
function digitsOf(bits: string | number, width: number): string[] {
  const text =
    typeof bits === "number"
      ? BigInt.asUintN(width, BigInt(Number.isFinite(bits) ? Math.trunc(bits) : 0)).toString(2)
      : bits.replace(/^0b|[\s_']/gi, "");
  return [...text.padStart(width, "0").slice(-width)];
}

const CELL = 36;

/** One register, MSB on the left, with its bit numbers, named fields and readings in other bases. */
export function BitFieldDiagram({
  title,
  caption,
  bits,
  width = 8,
  highlightBits = [],
  groups = [],
  annotations = [],
}: BitFieldDiagramProps) {
  const digits = digitsOf(bits, width);
  const pitch = Math.min(72, WIDTH / width);
  const start = (WIDTH - pitch * width) / 2;
  /** Left edge of a bit's cell. */
  const xOf = (bit: number) => start + (width - 1 - bit) * pitch;
  const top = LINE * 2 + 4;

  const fields = groups.flatMap(({ from, to, label }) => {
    const high = Math.min(Math.max(from, to), width - 1);
    const low = Math.max(Math.min(from, to), 0);
    return high < low ? [] : [{ high, low, label }];
  });
  const lane = lanes(fields.map(({ high, low }) => [low, high]));
  const brackets = fields.map((field, i) => {
    const x1 = xOf(field.high) + 2;
    const x2 = xOf(field.low) + pitch - 2;
    return { ...field, lane: lane[i] ?? 0, x1, x2, fits: columnsOf(field.label) * COLUMN <= x2 - x1 + 4 };
  });
  const bracketTop = top + CELL + 8;
  const bracketEnd = bracketTop + (Math.max(-1, ...lane) + 1) * (LINE + 12);

  // A name too long for its bracket is listed under the register with its bit range instead.
  const listed = brackets
    .filter((field) => !field.fits)
    .map(({ high, low, label }) => ({ label: high === low ? `บิต ${high}` : `บิต ${high}-${low}`, value: label }));
  let bottom = fields.length ? bracketEnd : top + CELL + 8;
  const rows = [...listed, ...annotations].map((row) => {
    const text = pair(row.label, row.value, WIDTH);
    const at = bottom + 4;
    bottom = at + text.height + 4;
    return { text, at };
  });

  return (
    <Frame
      title={title}
      caption={caption}
      height={bottom}
      summary={[
        `${width} บิต เรียงจาก MSB ไป LSB: ${digits.join("")}`,
        ...highlightBits.filter((bit) => bit >= 0 && bit < width).map((bit) => `เน้นบิต ${bit}`),
        ...fields.map(({ high, low, label }) => `บิต ${high} ถึง ${low}: ${label}`),
        ...annotations.map(({ label, value }) => `${label}: ${value}`),
      ]}
    >
      <Lines lines={["MSB"]} x={start + 1} y={0} fill={paint.muted} />
      <Lines lines={["LSB"]} x={WIDTH - start - 1} y={0} fill={paint.muted} anchor="end" />
      {digits.map((digit, i) => {
        const bit = width - 1 - i;
        const marked = highlightBits.includes(bit);
        const on = digit === "1";
        return (
          <g key={bit} data-bit={bit} data-marked={marked || undefined}>
            <Lines
              lines={[String(bit)]}
              x={xOf(bit) + pitch / 2}
              y={LINE}
              fill={marked ? paint.accent : paint.muted}
              anchor="middle"
            />
            <rect
              x={xOf(bit) + 2}
              y={top}
              width={pitch - 4}
              height={CELL}
              rx={4}
              fill={on ? paint.high : "none"}
              stroke={marked ? paint.accent : paint.muted}
              strokeWidth={marked ? 3 : 1}
            />
            <Lines
              lines={[digit]}
              x={xOf(bit) + pitch / 2}
              y={top + 8}
              fill={on ? paint.surface : paint.low}
              anchor="middle"
            />
          </g>
        );
      })}
      {brackets.map(({ x1, x2, high, low, label, fits, lane: depth }) => {
        const y = bracketTop + depth * (LINE + 12);
        return (
          <g key={`${high}-${low}-${label}`} data-group={`${high}-${low}`}>
            <path d={`M${x1} ${y - 4} V${y} H${x2} V${y - 4}`} fill="none" stroke={paint.soft} />
            {fits && <Lines lines={[label]} x={(x1 + x2) / 2} y={y + 2} anchor="middle" fill={paint.soft} />}
          </g>
        );
      })}
      {rows.map(({ text, at }) => (
        <g key={at}>
          <line x1={0} x2={WIDTH} y1={at} y2={at} stroke={paint.line} />
          <Lines lines={text.names} x={0} y={at + 4} fill={paint.muted} />
          <Lines lines={text.values} x={WIDTH} y={at + 4 + LINE * text.below} anchor="end" />
        </g>
      ))}
    </Frame>
  );
}
