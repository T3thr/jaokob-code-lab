import tokens from "@cp/design-tokens/tokens.json" with { type: "json" };
import type { CSSProperties } from "react";

// Radius, font and motion tokens only exist inside Tailwind's @theme inline, so read them from tokens.json;
// colors stay CSS variables so light/dark switching keeps working.
const { radiusPx: radius, font, motion } = tokens;
export const mono = font.mono;
const sans = font.sans;
/** Inline styles shared by the bench components: this package ships no CSS and no Tailwind classes. */
export const styles = {
  panel: {
    display: "grid",
    // The 360 px board scrolls inside a narrow phone instead of widening the page.
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: 16,
    padding: 16,
    borderRadius: radius.panel,
    border: "1px solid var(--color-border-hairline)",
    background: "var(--color-bg-surface)",
    color: "var(--color-text-primary)",
    fontFamily: sans,
    fontSize: 14,
    lineHeight: "20px",
  },
  header: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 },
  title: { margin: 0, fontSize: 16, lineHeight: "24px", fontWeight: 600 },
  chip: {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: "16px",
    padding: "4px 8px",
    borderRadius: radius.chip,
    border: "1px solid var(--color-border-hairline)",
    color: "var(--color-semantic-warn)",
  },
  meta: {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: "16px",
    color: "var(--color-text-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  control: {
    minHeight: 44,
    padding: "8px 12px",
    borderRadius: radius.control,
    border: "1px solid var(--color-border-strong)",
    background: "var(--color-bg-raised)",
    color: "var(--color-text-primary)",
    fontFamily: sans,
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer",
    transition: `background-color ${motion.durationMs.press}ms ${motion.ease}`,
  },
  bench: { display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" },
  parts: { flex: "1 1 256px", listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 },
  row: { display: "flex", alignItems: "center", gap: 12, minHeight: 44 },
  part: { display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 12 },
  pinTag: {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: "16px",
    padding: "4px 8px",
    borderRadius: radius.chip,
    border: "1px solid var(--color-border-strong)",
    color: "var(--color-accent-ink)",
    whiteSpace: "nowrap",
  },
  summary: {
    minHeight: 44,
    padding: "12px 0",
    boxSizing: "border-box",
    fontWeight: 500,
    color: "var(--color-text-secondary)",
    cursor: "pointer",
  },
  others: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 },
  slider: {
    width: "100%",
    minHeight: 44,
    margin: 0,
    accentColor: "var(--color-accent-primary)",
    cursor: "pointer",
  },
  screen: {
    margin: 0,
    padding: 12,
    overflowX: "auto",
    borderRadius: radius.control,
    border: "1px solid var(--color-border-hairline)",
    background: "var(--color-bg-deepest)",
    fontFamily: mono,
    fontSize: 14,
    lineHeight: "20px",
    whiteSpace: "pre",
  },
  alert: {
    display: "grid",
    gap: 8,
    padding: 12,
    borderRadius: radius.card,
    border: "1px solid var(--color-semantic-error)",
    background: "var(--color-bg-raised)",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontFamily: mono,
    fontSize: 12,
    lineHeight: "16px",
    fontVariantNumeric: "tabular-nums",
  },
  cell: {
    padding: "8px 8px",
    borderBottom: "1px solid var(--color-border-subtle)",
    textAlign: "left",
  },
} satisfies Record<string, CSSProperties>;
