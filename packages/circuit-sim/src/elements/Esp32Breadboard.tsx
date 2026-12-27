"use client";

import type { BlynkInput } from "@cp/curriculum-schema";
import { type KeyboardEvent, useEffect, useId, useMemo, useState } from "react";
import { simulateBench } from "../bench.ts";
import { exportBenchDiagram, serializeDiagram } from "../export/wokwi-exporter.ts";
import {
  BENCH_TIER1,
  BENCH_TIER1_PINS,
  BENCH_TIER2_ANALOG,
  BENCH_TIER2_PINS,
  type BoardPin,
  ESP32_DEVKITC_V4_PINOUT,
  type HalHardwareEvent,
  type HalPinCommand,
  type PinSnapshot,
} from "../hal/esp32-hal.ts";
import { mono, styles } from "./styles.ts";
import { TIER2_DEVICE_PINS, Tier2Devices } from "./Tier2Devices.tsx";
import { type BenchNetworkEvent, Tier3Network } from "./Tier3Network.tsx";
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
  /** Default 1. Tier 2 and up add the sensors, LCD, relay and motor driver. */
  benchTier?: 1 | 2 | 3;
  /** RunResult.hardwareEvents from @cp/code-runner. */
  hardwareEvents?: readonly HalHardwareEvent[];
  /** 12-bit readings per GPIO; a pin left out keeps the slider's own value. */
  analogLevels?: Readonly<Record<number, number>>;
  /** Fires while a Tier 2 slider moves so the caller can re-run with the new analogLevels. */
  onAnalogChange?: (gpio: number, raw: number) => void;
  /**
   * The GPIOs a lesson works with. On Tier 2 and up its devices come first and the rest fold away;
   * left out, every device shows.
   */
  requiredPins?: readonly number[];
  /** Simulated Phase 3 network events (Wi-Fi, HTTP, MQTT, ESP-NOW, ThingSpeak, Blynk). */
  networkEvents?: readonly BenchNetworkEvent[];
  /** Current Blynk dashboard test inputs shown in Tier 3 controls. */
  blynkInputs?: readonly BlynkInput[];
  /** Fires when the learner toggles a Blynk control in Tier 3 inspector. */
  onBlynkInputsChange?: (next: BlynkInput[]) => void;
  /** Explicitly show or hide Blynk simulation controls inside Tier 3 inspector. */
  showBlynkControls?: boolean;
}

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
const WOKWI_TIER2_ELEMENTS: typeof WOKWI_ELEMENTS = [
  () => import("@wokwi/elements/dist/esm/potentiometer-element.js"),
  () => import("@wokwi/elements/dist/esm/photoresistor-sensor-element.js"),
  () => import("@wokwi/elements/dist/esm/lcd1602-element.js"),
  () => import("@wokwi/elements/dist/esm/lcd2004-element.js"),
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

/** 38-pin ESP32-DevKitC V4 ↔ NodeMCU-32S header (same order on both boards), live pin levels and bench pin tags. */
function BoardSvg({
  pins,
  tagged,
}: {
  pins: Map<number, PinSnapshot>;
  tagged: readonly number[];
}) {
  const titleId = useId();
  const builtin = pins.get(BENCH_TIER1.builtinLedGpio);
  const pinRow = (p: BoardPin) => {
    const left = p.side === "left";
    const y = TOP + (p.position - 1) * ROW;
    const cx = left ? 76 : 284;
    const live = p.gpio === null ? undefined : pins.get(p.gpio);
    const onBench = p.gpio !== null && tagged.includes(p.gpio);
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
        {onBench && (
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
    // Its full 360 px beside the parts: an equal split would cut the right-hand GPIO tags.
    <div style={{ flex: `0 1 ${BOARD_SIZE}px`, minWidth: 0, overflowX: "auto" }}>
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
 * `benchTier` 2 and up add the Tier 2 devices; the default renders exactly the Tier 1 bench.
 */
export function Esp32Breadboard({
  pinCommands = [],
  startMillis,
  elapsedMs,
  author,
  onButtonChange,
  benchTier = 1,
  hardwareEvents,
  analogLevels,
  onAnalogChange,
  requiredPins,
  networkEvents,
  blynkInputs,
  onBlynkInputsChange,
  showBlynkControls,
}: Esp32BreadboardProps) {
  const tier2 = benchTier > 1;
  const inLesson = (...gpios: number[]) =>
    !tier2 || !requiredPins || gpios.some((gpio) => requiredPins.includes(gpio));
  const exportTier = tier2 ? 2 : 1;
  const [pressed, setPressed] = useState(false);
  const [sliders, setSliders] = useState<Record<number, number>>(BENCH_TIER2_ANALOG);
  const [elementsReady, setElementsReady] = useState(false);
  useEffect(() => {
    // Custom elements register on the client only, so server rendering never touches the DOM.
    let live = true;
    const loaders = tier2 ? [...WOKWI_ELEMENTS, ...WOKWI_TIER2_ELEMENTS] : WOKWI_ELEMENTS;
    void loadWokwiElements(loaders).then((ok) => {
      if (live && ok) setElementsReady(true);
    });
    return () => {
      live = false;
    };
  }, [tier2]);
  // Remount once the classes exist: React only sets real properties (LED value) on upgraded elements.
  const partsKey = elementsReady ? "upgraded" : "static";
  const bench = useMemo(
    () =>
      simulateBench(pinCommands, {
        buttonPressed: pressed,
        startMillis,
        elapsedMs,
        tier: benchTier,
        hardwareEvents,
        analogLevels: benchTier > 1 ? { ...sliders, ...analogLevels } : analogLevels,
      }),
    [
      pinCommands,
      pressed,
      startMillis,
      elapsedMs,
      benchTier,
      hardwareEvents,
      sliders,
      analogLevels,
    ],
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
    const blob = new Blob([serializeDiagram(exportBenchDiagram({ author, tier: exportTier }))], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "diagram.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const ledPart = (led: (typeof BENCH_TIER1.leds)[number]) => {
    const branch = bench.branches.find((b) => b.ledId === led.id);
    return (
      <li key={led.id} style={styles.part}>
        <span style={styles.pinTag}>GPIO {led.gpio}</span>
        <span key={partsKey} aria-hidden="true" style={styles.row}>
          <wokwi-resistor value={String(led.ohms)} />
          <wokwi-led color={led.color} value={branch?.lit ?? false} />
        </span>
        {/* Its own line: beside the parts it would sit under the floating tutor pill. */}
        <span style={{ ...styles.meta, flexBasis: "100%" }}>
          {led.label} · {led.ohms} Ω · {branch?.lit ? "ติด" : "ดับ"} ·{" "}
          {formatMa(branch?.currentMa)}
        </span>
      </li>
    );
  };
  const buttonPart = (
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
        {/* A picture of the button: its own shadow <button> must not take the pointer from this one. */}
        <span key={partsKey} aria-hidden="true" style={{ pointerEvents: "none" }}>
          <wokwi-pushbutton color="green" pressed={pressed} />
        </span>
        {BENCH_TIER1.button.label} {pressed ? "กดค้าง" : "ปล่อย"} · อ่านได้{" "}
        {button?.volts ? "HIGH 3.3 V" : "LOW 0 V"}
      </button>
    </li>
  );
  const lessonLeds = BENCH_TIER1.leds.filter((led) => inLesson(led.gpio));
  const otherLeds = BENCH_TIER1.leds.filter((led) => !inLesson(led.gpio));
  const lessonButton = inLesson(BENCH_TIER1.button.gpio);
  const tier2Devices = bench.tier2 && {
    state: bench.tier2,
    pins,
    partsKey,
    onAnalogChange: (gpio: number, raw: number) => {
      setSliders((levels) => ({ ...levels, [gpio]: raw }));
      onAnalogChange?.(gpio, raw);
    },
  };
  const tier2Pins = Object.values(TIER2_DEVICE_PINS);
  const foldsTier2 = tier2Pins.some((gpios) => !inLesson(...gpios));
  const folds = foldsTier2 || otherLeds.length > 0 || !lessonButton;

  return (
    <section aria-label={`Virtual ESP32 Bench Tier ${benchTier}`} style={styles.panel}>
      <header style={styles.header}>
        <h3 style={styles.title}>บอร์ด ESP32 จำลอง</h3>
        <span style={styles.chip}>E3 · ผลจากการจำลอง</span>
        <span style={styles.meta}>millis() = {bench.snapshot.millis}</span>
        <button
          type="button"
          onClick={download}
          aria-label={`ส่งออก diagram.json (Bench Tier ${exportTier})`}
          style={{ ...styles.control, marginLeft: "auto" }}
        >
          ส่งออก diagram.json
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
        <BoardSvg
          pins={pins}
          tagged={tier2 ? [...BENCH_TIER1_PINS, ...BENCH_TIER2_PINS] : BENCH_TIER1_PINS}
        />
        {(lessonLeds.length > 0 || lessonButton) && (
          <ul style={styles.parts} aria-label="อุปกรณ์บนเบรดบอร์ด">
            {lessonLeds.map(ledPart)}
            {lessonButton && buttonPart}
          </ul>
        )}
      </div>

      {tier2Devices && tier2Pins.some((gpios) => inLesson(...gpios)) && (
        <Tier2Devices {...tier2Devices} label="อุปกรณ์ Bench Tier 2" shows={inLesson} />
      )}

      {folds && (
        <details>
          <summary style={styles.summary}>อุปกรณ์อื่นบนบอร์ด</summary>
          <div style={styles.others}>
            {(otherLeds.length > 0 || !lessonButton) && (
              <ul style={styles.parts} aria-label="อุปกรณ์อื่นบนเบรดบอร์ด">
                {otherLeds.map(ledPart)}
                {!lessonButton && buttonPart}
              </ul>
            )}
            {tier2Devices && foldsTier2 && (
              <Tier2Devices
                {...tier2Devices}
                label="อุปกรณ์อื่นของ Bench Tier 2"
                shows={(...gpios) => !inLesson(...gpios)}
              />
            )}
          </div>
        </details>
      )}

      {(benchTier === 3 || (networkEvents !== undefined && networkEvents.length > 0)) && (
        <Tier3Network
          events={networkEvents ?? []}
          blynkInputs={blynkInputs}
          onBlynkInputsChange={onBlynkInputsChange}
          showBlynkControls={showBlynkControls}
        />
      )}

      <div style={{ overflowX: "auto" }}>
        <table style={styles.table}>
          <caption style={{ ...styles.meta, textAlign: "left", paddingBottom: 8 }}>
            สถานะพินและกระแสจากการจำลอง (Vꜰ ≈ 2.0 V)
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
                  {p.dutyPercent === undefined ? p.state : `${p.state} ${p.dutyPercent}%`}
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
