import type { Card } from "@cp/curriculum-schema";
import type { ReactNode } from "react";

// Every diagram draws in one 240 × 120 plate. Text is 9–11 units, which stays ≥ 11 px at the
// narrowest card (a 390 px phone renders the plate about 1.3× larger).
export const primary = "var(--color-text-primary)";
export const ink = "var(--color-text-secondary)";
export const muted = "var(--color-text-muted)";
export const strong = "var(--color-border-strong)";
export const raised = "var(--color-bg-raised)";
export const deepest = "var(--color-bg-deepest)";
export const high = "var(--color-voltage-high)";
export const accent = "var(--color-accent-primary)";
export const accentInk = "var(--color-accent-ink)";
export const pass = "var(--color-semantic-pass)";
export const danger = "var(--color-semantic-error)";
export const warn = "var(--color-semantic-warn)";

/** A row of bit cells, MSB first; `mark` outlines the bits an operation changed. */
export function Cells({ bits, x, y, w = 16, h = 18, mark = [] }: { bits: string; x: number; y: number; w?: number; h?: number; mark?: number[] }) {
  return (
    <>
      {[...bits].map((bit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a bit's position is its identity
        <g key={i}>
          <rect
            x={x + i * w}
            y={y}
            width={w - 2}
            height={h}
            rx={2}
            fill={bit === "1" ? high : "none"}
            stroke={mark.includes(i) ? accent : strong}
            strokeWidth={mark.includes(i) ? 1.5 : 1}
          />
          <text x={x + i * w + (w - 2) / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={bit === "1" ? "var(--color-bg-surface)" : "var(--color-voltage-low)"}>
            {bit}
          </text>
        </g>
      ))}
    </>
  );
}

/** A small filled arrowhead pointing right, at its tip. */
export const Tip = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <path d={`M${x - 5} ${y - 3} L${x} ${y} L${x - 5} ${y + 3} Z`} fill={color} />
);

export interface Diagram {
  body: ReactNode;
  /** The headline spec a datasheet would print beside the drawing. */
  spec: string;
  /** What the drawing shows, for the SVG's accessible name. */
  altTh: string;
}

/** Neutral drawings for future cards that have no bespoke diagram yet: no borrowed numbers. */
export function fallback(card: Card): Diagram {
  const bodies: Record<Card["visualKind"], ReactNode> = {
    "bit-diagram": (
      <>
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, i) => (
          <text key={bit} x={35 + i * 24} y={40} textAnchor="middle" fontSize={10} fill={muted}>
            {bit}
          </text>
        ))}
        <Cells bits="00000000" x={24} y={48} w={24} h={26} />
      </>
    ),
    "truth-table": (
      <>
        {["A", "B", "A&B", "A|B", "A^B"].map((label, i) => (
          <text key={label} x={16 + i * 44} y={20} fontSize={10} fill={muted}>
            {label}
          </text>
        ))}
        {[
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ].map(([a = 0, b = 0], r) =>
          [a, b, a & b, a | b, a ^ b].map((v, c) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional
            <text key={`${r}-${c}`} x={16 + c * 44} y={44 + r * 18} fontSize={11} fill={v ? high : ink}>
              {v}
            </text>
          )),
        )}
      </>
    ),
    "resistor-band": (
      <>
        <path d="M16 60 H64 M176 60 H224" stroke={ink} strokeWidth={2} />
        <rect x={64} y={46} width={112} height={28} rx={10} fill={raised} stroke={strong} />
      </>
    ),
    waveform: (
      <polyline points="16,80 16,40 64,40 64,80 112,80 112,40 160,40 160,80 208,80 208,40 224,40" fill="none" stroke={high} strokeWidth={2} />
    ),
    "code-snippet": (
      <>
        <rect x={8} y={32} width={24} height={56} fill={deepest} />
        {[1, 2, 3].map((n) => (
          <text key={n} x={26} y={30 + n * 18} textAnchor="end" fontSize={10} fill={muted}>
            {n}
          </text>
        ))}
        <text x={40} y={66} fontSize={11} fill={ink}>
          {card.titleEn.length > 30 ? `${card.titleEn.slice(0, 29)}…` : card.titleEn}
        </text>
      </>
    ),
  };
  return { body: bodies[card.visualKind], spec: card.titleEn, altTh: `แผนภาพของ ${card.titleTh}` };
}
