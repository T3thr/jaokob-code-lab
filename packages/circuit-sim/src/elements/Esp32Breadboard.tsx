"use client";

import tokens from "@cp/design-tokens/tokens.json" with { type: "json" };
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useMemo, useState } from "react";
import { simulateBench } from "../bench.ts";
import { exportBenchDiagram, serializeDiagram } from "../export/wokwi-exporter.ts";
import {
  BENCH_TIER1,
  BENCH_TIER1_PINS,
  type BoardPin,
  ESP32_DEVKITC_V4_PINOUT,
  type HalPinCommand,
  type PinSnapshot,
} from "../hal/esp32-hal.ts";
import "./wokwi-jsx.ts";

export interface Esp32BreadboardProps {
  /** RunResult.pinCommands from @cp/code-runner (arduino-esp32 profile). */
  pinCommands?: readonly HalPinCommand[];
  startMillis?: number;
  /** The runner's final virtual time (RunResult.steps.at(-1).clockMs), so millis() matches the trace. */
  elapsedMs?: number;
  /** Author field of the exported diagram.json. */
  author?: string;
  /** Fires on press and release of the GPIO 4 button so the caller can re-run with pinEvents. */
  onButtonChange?: (pressed: boolean) => void;
}

// Radius, font and motion tokens only exist inside Tailwind's @theme inline, so read them from tokens.json;
// colors stay CSS variables so light/dark switching keeps working.
const { radiusPx: radius, font, motion } = tokens;
const mono = font.mono;
const sans = font.sans;
const styles = {
  panel: {
    display: "grid",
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
  title: { margin: 0, fontSize: 18, lineHeight: "28px", fontWeight: 600 },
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
  bench: {
    display: "grid",
    gap: 16,
    gridTemplateColumns: "repeat(auto-fit, minmax(256px, 1fr))",
    alignItems: "start",
  },
  parts: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 },
  row: { display: "flex", alignItems: "center", gap: 12, minHeight: 44 },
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

// The board draws at 1:1 (360 user units = 360 px, scrolling on narrow screens) so 11-unit labels render at 11 px.
const BOARD_SIZE = 360;
const LABEL_PX = 11;
const ROW = 16;
const TOP = 40;
const levelColor = (pin: PinSnapshot | undefined) =>
  !pin || pin.mode === "UNSET"
    ? "var(--color-bg-canvas)"
    : pin.volts > 0
      ? "var(--color-voltage-high)"
      : "var(--color-voltage-low)";
const formatMa = (ma: number | null | undefined) =>
  ma === null ? "ไม่จำกัด" : ma === undefined ? "–" : `${ma.toFixed(2)} mA`;

const WOKWI_ELEMENTS: readonly (() => Promise<unknown>)[] = [
  () => import("@wokwi/elements/dist/esm/led-element.js"),
  () => import("@wokwi/elements/dist/esm/resistor-element.js"),
  () => import("@wokwi/elements/dist/esm/pushbutton-element.js"),
];

/**
 * Registers the Wokwi custom elements. Resolves false instead of rejecting (offline, blocked chunk),
 * so the text and SVG readouts stay usable and nothing goes unhandled.
 */
export function loadWokwiElements(loaders = WOKWI_ELEMENTS): Promise<boolean> {
  return Promise.all(loaders.map((load) => Promise.resolve().then(load))).then(
    () => true,
    () => false,
  );
}

/** 38-pin ESP32-DevKitC V4 ↔ NodeMCU-32S header (same order on both boards), live pin levels and Tier 1 pin tags. */
function BoardSvg({ pins }: { pins: Map<number, PinSnapshot> }) {
  const titleId = useId();
  const builtin = pins.get(BENCH_TIER1.builtinLedGpio);
  const pinRow = (p: BoardPin) => {
    const left = p.side === "left";
    const y = TOP + (p.position - 1) * ROW;
    const cx = left ? 76 : 284;
    const live = p.gpio === null ? undefined : pins.get(p.gpio);
    const tier1 = p.gpio !== null && BENCH_TIER1_PINS.includes(p.gpio);
    return (
      <g key={`${p.side}-${p.position}`}>
        <title>{`${p.label}${p.gpio === null ? "" : ` · GPIO ${p.gpio}`} · ${p.role}`}</title>
        <circle cx={cx} cy={y} r={4} fill={levelColor(live)} stroke="var(--color-border-strong)" />
        <text
          x={left ? 84 : 276}
          y={y + 4}
          textAnchor={left ? "start" : "end"}
          fontSize={LABEL_PX}
          fill="var(--color-text-secondary)"
        >
          {p.label}
        </text>
        {tier1 && (
          <text
            x={left ? 58 : 302}
            y={y + 4}
            textAnchor={left ? "end" : "start"}
            fontSize={LABEL_PX}
            fill="var(--color-accent-ink)"
          >
            {`GPIO ${p.gpio}`}
          </text>
        )}
      </g>
    );
  };
  return (
    <div style={{ overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
        width={BOARD_SIZE}
        height={BOARD_SIZE}
        role="img"
        aria-labelledby={titleId}
        style={{ display: "block", fontFamily: mono }}
      >
        <title id={titleId}>ESP32-DevKitC V4 และ NodeMCU-32S 38 ขา พร้อมสถานะพินจำลอง</title>
        <rect
          x={64}
          y={8}
          width={232}
          height={344}
          rx={8}
          fill="var(--color-bg-raised)"
          stroke="var(--color-border-strong)"
        />
        <rect
          x={124}
          y={16}
          width={112}
          height={96}
          rx={4}
          fill="var(--color-bg-deepest)"
          stroke="var(--color-border-hairline)"
        />
        <text x={180} y={68} textAnchor="middle" fontSize={LABEL_PX} fill="var(--color-text-muted)">
          ESP-WROOM-32
        </text>
        <rect
          x={240}
          y={260}
          width={12}
          height={8}
          rx={2}
          fill={builtin?.volts ? "var(--color-voltage-high)" : "var(--color-bg-canvas)"}
          stroke="var(--color-border-strong)"
        />
        <text x={236} y={268} textAnchor="end" fontSize={LABEL_PX} fill="var(--color-text-muted)">
          LED_BUILTIN
        </text>
        <rect x={164} y={336} width={32} height={16} rx={2} fill="var(--color-bg-deepest)" />
        {ESP32_DEVKITC_V4_PINOUT.map(pinRow)}
      </svg>
    </div>
  );
}

/**
 * Virtual ESP32 Bench Tier 1: the 38-pin board, five LEDs with their series resistors, the Active-Low
 * GPIO 4 button, a pin/mA table, the circuit-alert banner and a 1-click diagram.json export (E3 only).
 */
export function Esp32Breadboard({
  pinCommands = [],
  startMillis,
  elapsedMs,
  author,
  onButtonChange,
}: Esp32BreadboardProps) {
  const [pressed, setPressed] = useState(false);
  const [elementsReady, setElementsReady] = useState(false);
  useEffect(() => {
    // Custom elements register on the client only, so server rendering never touches the DOM.
    let live = true;
    void loadWokwiElements().then((ok) => {
      if (live && ok) setElementsReady(true);
    });
    return () => {
      live = false;
    };
  }, []);
  // Remount once the classes exist: React only sets real properties (LED value) on upgraded elements.
  const partsKey = elementsReady ? "upgraded" : "static";
  const bench = useMemo(
    () => simulateBench(pinCommands, { buttonPressed: pressed, startMillis, elapsedMs }),
    [pinCommands, pressed, startMillis, elapsedMs],
  );
  const pins = new Map(bench.snapshot.pins.map((p) => [p.gpio, p]));
  const button = pins.get(BENCH_TIER1.button.gpio);

  const press = (next: boolean) => {
    if (next === pressed) return;
    setPressed(next);
    onButtonChange?.(next);
  };
  const isPressKey = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";
  const download = () => {
    const blob = new Blob([serializeDiagram(exportBenchDiagram({ author }))], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "diagram.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <section aria-label="Virtual ESP32 Bench Tier 1" style={styles.panel}>
      <header style={styles.header}>
        <h3 style={styles.title}>Virtual ESP32 Bench Tier 1</h3>
        <span style={styles.chip}>E3 · ผลจากการจำลอง</span>
        <span style={styles.meta}>millis() = {bench.snapshot.millis}</span>
        <button type="button" onClick={download} style={{ ...styles.control, marginLeft: "auto" }}>
          ส่งออก diagram.json (Bench Tier 1)
        </button>
      </header>

      {bench.alerts.length > 0 && (
        <div role="alert" style={styles.alert}>
          <strong style={{ fontWeight: 600, color: "var(--color-semantic-error)" }}>
            คำเตือนความปลอดภัยของวงจร
          </strong>
          <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
            {bench.alerts.map((a) => (
              <li key={`${a.code}-${a.gpio}-${a.partId ?? ""}`}>
                <span
                  style={{
                    ...styles.meta,
                    color:
                      a.severity === "danger"
                        ? "var(--color-semantic-error)"
                        : "var(--color-semantic-warn)",
                  }}
                >
                  {a.severity === "danger" ? "อันตราย" : "ระวัง"} · {a.code}
                </span>{" "}
                {a.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={styles.bench}>
        <BoardSvg pins={pins} />
        <ul style={styles.parts} aria-label="อุปกรณ์บนเบรดบอร์ด">
          {BENCH_TIER1.leds.map((led) => {
            const branch = bench.branches.find((b) => b.ledId === led.id);
            return (
              <li key={led.id} style={styles.row}>
                <span style={styles.pinTag}>GPIO {led.gpio}</span>
                <span key={partsKey} aria-hidden="true" style={styles.row}>
                  <wokwi-resistor value={String(led.ohms)} />
                  <wokwi-led color={led.color} value={branch?.lit ?? false} />
                </span>
                <span style={styles.meta}>
                  {led.label} · {led.ohms} Ω · {branch?.lit ? "ติด" : "ดับ"} ·{" "}
                  {formatMa(branch?.currentMa)}
                </span>
              </li>
            );
          })}
          <li style={styles.row}>
            <span style={styles.pinTag}>GPIO {BENCH_TIER1.button.gpio}</span>
            <button
              type="button"
              aria-pressed={pressed}
              style={{
                ...styles.control,
                display: "flex",
                alignItems: "center",
                gap: 8,
                touchAction: "none",
              }}
              onPointerDown={() => press(true)}
              onPointerUp={() => press(false)}
              onPointerCancel={() => press(false)}
              onPointerLeave={() => press(false)}
              onKeyDown={(event) => {
                if (!isPressKey(event) || event.repeat) return;
                event.preventDefault();
                press(true);
              }}
              onKeyUp={(event) => {
                if (isPressKey(event)) press(false);
              }}
              onBlur={() => press(false)}
            >
              <span key={partsKey} aria-hidden="true">
                <wokwi-pushbutton color="green" pressed={pressed} />
              </span>
              {BENCH_TIER1.button.label} {pressed ? "กดค้าง" : "ปล่อย"} · อ่านได้{" "}
              {button?.volts ? "HIGH 3.3 V" : "LOW 0 V"}
            </button>
          </li>
        </ul>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={styles.table}>
          <caption style={{ ...styles.meta, textAlign: "left", paddingBottom: 8 }}>
            สถานะพินและกระแส (E3 จำลอง, V_f ≈ 2.0 V)
          </caption>
          <thead>
            <tr>
              {["GPIO", "ป้ายขา", "โหมด", "สถานะ", "แรงดัน", "กระแส"].map((h) => (
                <th
                  key={h}
                  scope="col"
                  style={{ ...styles.cell, fontWeight: 500, color: "var(--color-text-secondary)" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bench.snapshot.pins.map((p) => (
              <tr key={p.gpio}>
                <td style={styles.cell}>{p.gpio}</td>
                <td style={styles.cell}>{p.label}</td>
                <td style={styles.cell}>{p.mode}</td>
                <td
                  style={{
                    ...styles.cell,
                    color:
                      levelColor(p) === "var(--color-bg-canvas)"
                        ? "var(--color-text-muted)"
                        : levelColor(p),
                  }}
                >
                  {p.state}
                </td>
                <td style={styles.cell}>{p.volts.toFixed(1)} V</td>
                <td style={styles.cell}>{formatMa(p.currentMa)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
