import { COLUMN, columnsOf, paint, wrap } from "@/lib/svg";
import { Frame, LINE, Lines, WIDTH } from "./Frame";

export interface PinoutWiringDiagramProps {
  title: string;
  caption?: string;
  board?: string;
  connections: {
    gpio: string;
    role: string;
    component: string;
    detail?: string;
    caution?: "safe" | "warn" | "danger";
  }[];
}

// The word and the dash say it too, never colour alone.
const CAUTION = {
  none: { color: paint.soft, th: "", dash: undefined },
  safe: { color: paint.pass, th: "ปลอดภัย", dash: undefined },
  warn: { color: paint.warn, th: "ควรระวัง", dash: "6 4" },
  danger: { color: paint.error, th: "อันตราย", dash: "2 4" },
};
const BOARD = 120;
const PART = 140;
const PAD = 8;
/** Above and below a row's text, and between rows: eight two-line rows stay on one screen. */
const TIGHT = 4;

/** The board's edge on the left, one pin per row, each wired straight across to its part. */
export function PinoutWiringDiagram({
  title,
  caption,
  board = "ESP32-DevKitC V4",
  connections,
}: PinoutWiringDiagramProps) {
  const name = wrap(board, WIDTH);
  const top = name.length * LINE + 4;
  let bottom = top + TIGHT;
  const rows = connections.map((connection) => {
    const caution = CAUTION[connection.caution ?? "none"];
    const pin = [wrap(connection.gpio, BOARD - PAD * 2), wrap(connection.role, BOARD - PAD * 2)] as const;
    const room = WIDTH - PART - PAD * 2;
    const part = wrap(connection.component, room);
    const detail = wrap(connection.detail ?? "", room);
    // "detail · caution" on one line when both fit; the caution keeps its own colour either way.
    const beside = (columnsOf(detail.at(-1) ?? "") + 3) * COLUMN;
    const inline = Boolean(caution.th && detail.length) && beside + columnsOf(caution.th) * COLUMN <= room;
    const lines = part.length + detail.length + (caution.th && !inline ? 1 : 0);
    const height = Math.max(lines, pin[0].length + pin[1].length) * LINE + TIGHT * 2;
    const y = bottom;
    bottom += height + TIGHT;
    const word = { x: PART + PAD + (inline ? beside : 0), line: lines - 1 };
    return { connection, caution, pin, part, detail, inline, word, lines, y, height, middle: y + height / 2 };
  });

  return (
    <Frame
      title={title}
      caption={caption}
      height={bottom + 1}
      oneScreen
      summary={connections.map(
        ({ gpio, role, component, detail, caution }) =>
          `${gpio} (${role}) ต่อกับ ${component}${detail ? `: ${detail}` : ""}${caution ? ` ${CAUTION[caution].th}` : ""}`,
      )}
    >
      <Lines lines={name} x={0} y={0} fill={paint.muted} />
      <rect x={1} y={top} width={BOARD - 1} height={bottom - top} rx={8} fill={paint.raised} stroke={paint.muted} />
      {rows.map(({ connection, caution, pin, part, detail, inline, word, lines, y, height, middle }) => {
        const pinTop = middle - ((pin[0].length + pin[1].length) * LINE) / 2;
        const partTop = middle - (lines * LINE) / 2;
        return (
          <g key={y} data-caution={connection.caution ?? "none"}>
            <Lines lines={pin[0]} x={BOARD - PAD - 4} y={pinTop} anchor="end" />
            <Lines lines={pin[1]} x={BOARD - PAD - 4} y={pinTop + pin[0].length * LINE} anchor="end" fill={paint.soft} />
            <path
              d={`M${BOARD + 5} ${middle} H${PART}`}
              stroke={caution.color}
              strokeWidth={2}
              strokeDasharray={caution.dash}
            />
            <rect x={BOARD - 5} y={middle - 5} width={10} height={10} rx={2} fill={paint.surface} stroke={caution.color} strokeWidth={2} />
            <rect
              x={PART}
              y={y}
              width={WIDTH - PART - 1}
              height={height}
              rx={4}
              fill={paint.surface}
              stroke={caution.color}
              strokeWidth={connection.caution === "danger" ? 2 : 1}
            />
            <Lines lines={part} x={PART + PAD} y={partTop} />
            <Lines
              lines={inline ? [...detail.slice(0, -1), `${detail.at(-1)} ·`] : detail}
              x={PART + PAD}
              y={partTop + part.length * LINE}
              fill={paint.soft}
            />
            <Lines
              lines={caution.th ? [caution.th] : []}
              x={word.x}
              y={partTop + word.line * LINE}
              fill={caution.color}
            />
          </g>
        );
      })}
    </Frame>
  );
}
