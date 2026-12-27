"use client";

import type { BlynkInput, NetworkProtocol } from "@cp/curriculum-schema";
import { styles } from "./styles.ts";

/** Structurally matches @cp/code-runner NetworkEvent so circuit-sim stays decoupled. */
export interface BenchNetworkEvent {
  atMs: number;
  step: number;
  protocol: NetworkProtocol;
  action: string;
  target: string;
  payload?: string;
  field?: number;
  status?: number;
  secure?: boolean;
  warningCode?: string;
  bytes?: number;
}

export interface Tier3NetworkProps {
  events: readonly BenchNetworkEvent[];
  blynkInputs?: readonly BlynkInput[];
  onBlynkInputsChange?: (next: BlynkInput[]) => void;
  /** Explicitly show or hide Blynk simulation controls; omitted auto-detects from inputs/events. */
  showBlynkControls?: boolean;
}

const WARNING_LABEL: Record<string, string> = {
  "blynk-flood-rate-limit": "ส่ง Blynk.virtualWrite ถี่เกินไป (ต่ำกว่า 100 ms) ควรใช้ BlynkTimer",
  "thingspeak-rate-limit": "ส่ง ThingSpeak เร็วกว่า 15000 ms (เกินขีดจำกัดแพ็กเกจฟรี)",
  "mqtt-plaintext-1883": "เชื่อมต่อ MQTT แบบไม่เข้ารหัส (พอร์ต 1883) แนะนำ WiFiClientSecure พอร์ต 8883",
  "tls-insecure": "เรียก setInsecure() ซึ่งข้ามการตรวจใบรับรอง TLS",
  "espnow-payload-too-large": "ขนาดข้อมูล ESP-NOW เกินขีดจำกัด 250 ไบต์",
};

const PROTOCOL_LABEL: Record<NetworkProtocol, string> = {
  wifi: "Wi-Fi",
  http: "HTTP",
  mqtt: "MQTT",
  espnow: "ESP-NOW",
  thingspeak: "ThingSpeak",
  blynk: "Blynk",
};

function ShieldGlyph({ secure }: { secure: boolean }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M8 1.5L3 3.5V7.5C3 10.7 5.2 13.4 8 14.5C10.8 13.4 13 10.7 13 7.5V3.5L8 1.5Z" />
      {secure ? <path d="M5.75 8L7.25 9.5L10.25 6.5" /> : <path d="M8 5.25V8.5M8 10.75H8.01" />}
    </svg>
  );
}

function upsertInput(
  list: readonly BlynkInput[],
  entry: BlynkInput,
): BlynkInput[] {
  const rest = list.filter((item) => !(item.kind === entry.kind && item.pin === entry.pin));
  return [...rest, entry];
}

function readInputValue(list: readonly BlynkInput[], kind: BlynkInput["kind"], pin: number, fallback: number): number {
  const found = list.find((item) => item.kind === kind && item.pin === pin);
  const num = Number(found?.value);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Bench Tier 3 Network Packet Inspector: displays deterministic offline protocol events
 * (Wi-Fi, HTTP, MQTT, ESP-NOW, ThingSpeak, Blynk) with TLS/plaintext badges, rate-limit alerts,
 * and interactive Blynk virtual/digital/analog test controls.
 */
export function Tier3Network({ events, blynkInputs = [], onBlynkInputsChange, showBlynkControls }: Tier3NetworkProps) {
  const warnings = [...new Set(events.flatMap((e) => (e.warningCode ? [e.warningCode] : [])))];
  const blynkVisible =
    Boolean(onBlynkInputsChange) &&
    (showBlynkControls !== undefined
      ? showBlynkControls
      : blynkInputs.length > 0 || events.some((e) => e.protocol === "blynk"));
  const hasMqttTls = events.some((e) => e.protocol === "mqtt" && e.secure === true);
  const hasMqttPlain = events.some(
    (e) => e.protocol === "mqtt" && (e.warningCode === "mqtt-plaintext-1883" || e.target.endsWith(":1883")),
  );
  const v0 = readInputValue(blynkInputs, "virtual", 0, 0);
  const v3 = readInputValue(blynkInputs, "virtual", 3, 0);
  const pin2 = readInputValue(blynkInputs, "digital", 2, 1);
  const pin4 = readInputValue(blynkInputs, "analog", 4, 0);

  const toggleControl = (kind: BlynkInput["kind"], pin: number, nextValue: number) => {
    onBlynkInputsChange?.(upsertInput(blynkInputs, { kind, pin, value: nextValue, atMs: 0 }));
  };

  return (
    <section
      aria-label="ตัวตรวจแพ็กเก็ตเครือข่าย"
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 12,
        paddingTop: 16,
        borderTop: "1px solid var(--color-border-hairline)",
      }}
    >
      <div style={styles.header}>
        <h4 style={{ margin: 0, fontSize: 14, lineHeight: "20px", fontWeight: 600 }}>
          ตัวตรวจแพ็กเก็ตเครือข่าย
        </h4>
        <span style={styles.meta}>{events.length} รายการ</span>
        {hasMqttTls && (
          <span
            style={{
              ...styles.chip,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              color: "var(--color-semantic-pass)",
            }}
          >
            <ShieldGlyph secure />
            TLS 8883
          </span>
        )}
        {hasMqttPlain && (
          <span
            style={{
              ...styles.chip,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              color: "var(--color-semantic-warn)",
            }}
          >
            <ShieldGlyph secure={false} />
            Plaintext 1883
          </span>
        )}
      </div>

      {warnings.length > 0 && (
        <div role="alert" style={styles.alert}>
          <strong style={{ fontWeight: 600, color: "var(--color-semantic-warn)" }}>
            คำเตือนเครือข่ายและอัตราการส่ง
          </strong>
          <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
            {warnings.map((code) => (
              <li key={code} style={{ fontSize: 12, lineHeight: "16px" }}>
                <span style={{ ...styles.meta, color: "var(--color-semantic-warn)" }}>{code}</span>{" "}
                {WARNING_LABEL[code] ?? code}
              </li>
            ))}
          </ul>
        </div>
      )}

      {blynkVisible && (
        <fieldset
          aria-label="แผงจำลองคำสั่ง Blynk"
          style={{
            margin: 0,
            display: "grid",
            gap: 8,
            padding: 12,
            borderRadius: 12,
            border: "1px solid var(--color-border-hairline)",
            background: "var(--color-bg-raised)",
          }}
        >
          <span style={{ fontSize: 12, lineHeight: "16px", fontWeight: 500, color: "var(--color-text-secondary)" }}>
            คำสั่งจำลองจาก Blynk Dashboard
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              aria-pressed={v0 === 1}
              onClick={() => toggleControl("virtual", 0, v0 === 1 ? 0 : 1)}
              style={styles.control}
            >
              Blynk V0: {v0 === 1 ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              aria-pressed={v3 === 1}
              onClick={() => toggleControl("virtual", 3, v3 === 1 ? 0 : 1)}
              style={styles.control}
            >
              Blynk V3: {v3 === 1 ? "CW" : "CCW"}
            </button>
            <button
              type="button"
              aria-pressed={pin2 === 0}
              onClick={() => toggleControl("digital", 2, pin2 === 0 ? 1 : 0)}
              style={styles.control}
            >
              Pin 2 (Active-LOW): {pin2 === 0 ? "ON (0)" : "OFF (1)"}
            </button>
          </div>
          <label style={{ display: "grid", gap: 4, fontSize: 12, lineHeight: "16px", color: "var(--color-text-secondary)" }}>
            <span>Analog Pin 4 (PWM 0 ถึง 1023): {pin4}</span>
            <input
              type="range"
              min={0}
              max={1023}
              step={1}
              value={pin4}
              aria-label="ปรับ Blynk Analog Pin 4"
              onChange={(event) => toggleControl("analog", 4, Number(event.target.value))}
              style={styles.slider}
            />
          </label>
        </fieldset>
      )}

      {events.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, lineHeight: "16px", color: "var(--color-text-muted)" }}>
          ยังไม่มีแพ็กเก็ตเครือข่ายในรอบนี้ ลองกดรันสเก็ตช์ที่ใช้ Wi-Fi, HTTP, MQTT, ESP-NOW, ThingSpeak หรือ Blynk
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={styles.table}>
            <thead>
              <tr>
                {["เวลา", "โพรโทคอล", "คำสั่ง", "ปลายทาง", "ข้อมูล / สถานะ", "ความปลอดภัย"].map((h) => (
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
              {events.map((e, i) => {
                const detail = [
                  e.field !== undefined ? `F${e.field}` : "",
                  e.payload ?? "",
                  e.status !== undefined ? `HTTP/status ${e.status}` : "",
                  e.bytes !== undefined ? `${e.bytes} B` : "",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: network events are an append-only time-ordered log
                  <tr key={`${e.step}-${e.protocol}-${e.action}-${i}`}>
                    <td style={styles.cell}>{e.atMs} ms</td>
                    <td style={styles.cell}>
                      <span style={{ ...styles.pinTag, color: "var(--color-text-primary)" }}>
                        {PROTOCOL_LABEL[e.protocol]}
                      </span>
                    </td>
                    <td style={styles.cell}>{e.action}</td>
                    <td style={styles.cell}>{e.target}</td>
                    <td style={styles.cell}>{detail || "–"}</td>
                    <td
                      style={{
                        ...styles.cell,
                        color: e.warningCode
                          ? "var(--color-semantic-warn)"
                          : e.secure === true
                            ? "var(--color-semantic-pass)"
                            : "var(--color-text-muted)",
                      }}
                    >
                      {e.warningCode
                        ? e.warningCode
                        : e.secure === true
                          ? "TLS"
                          : e.secure === false
                            ? "Plaintext"
                            : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
