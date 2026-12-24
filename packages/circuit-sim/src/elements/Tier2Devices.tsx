"use client";

import { type CSSProperties, type ReactNode, useId } from "react";
import {
  ADC_MAX,
  type AnalogState,
  BENCH_TIER2,
  type LcdState,
  type MotorDirection,
  type PinSnapshot,
  type Tier2State,
} from "../hal/esp32-hal.ts";
import { mono, styles } from "./styles.ts";
import "./wokwi-jsx.ts";

// Both drawings render 1:1 (300 user units = 300 px) so their 11-unit labels stay 11 px, like the board.
const WIDTH = 300;
const HEIGHT = 136;
const LABEL_PX = 11;
const IDLE = "var(--color-text-muted)";
const LIVE = "var(--color-voltage-high)";
const wireColor = (pin: PinSnapshot | undefined) => (pin && pin.volts > 0 ? LIVE : IDLE);
const hex = (address: number) => `0x${address.toString(16).toUpperCase()}`;

const MOTOR_TH: Record<MotorDirection, string> = {
  cw: "หมุนตามเข็มนาฬิกา",
  ccw: "หมุนทวนเข็มนาฬิกา",
  brake: "เบรก (IN1 และ IN2 เป็น HIGH)",
  stop: "หยุด (IN1 และ IN2 เป็น LOW)",
  coast: "ปล่อยหมุนตามแรงเฉื่อย (ENA ปิดอยู่)",
};

function Drawing({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <div style={{ overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-labelledby={titleId}
        fill="none"
        strokeWidth={1.5}
        style={{ display: "block", fontFamily: mono }}
      >
        <title id={titleId}>{title}</title>
        {children}
      </svg>
    </div>
  );
}

function Label({ x, y, anchor = "start", children }: LabelProps) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={LABEL_PX} fill="var(--color-text-secondary)">
      {children}
    </text>
  );
}
interface LabelProps {
  x: number;
  y: number;
  anchor?: "start" | "middle" | "end";
  children: string;
}

/** Active-Low opto input, the coil with its 1N4007 (cathode to 5 V), and the COM contact on NC or NO. */
function RelayDrawing({ energized, input }: { energized: boolean; input?: PinSnapshot }) {
  const coil = energized ? LIVE : IDLE;
  const contact = energized ? "NO" : "NC";
  return (
    <Drawing
      title={`โมดูลรีเลย์แบบ Opto มีไดโอด 1N4007 คร่อมคอยล์ หน้าสัมผัส COM ต่ออยู่กับ ${contact}`}
    >
      <Label x={8} y={32}>{`IN · GPIO ${BENCH_TIER2.relay.gpio}`}</Label>
      <path d="M12 36V52" stroke={wireColor(input)} />
      <rect
        x={8}
        y={52}
        width={72}
        height={56}
        rx={4}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <Label x={44} y={72} anchor="middle">
        Opto
      </Label>
      <circle cx={44} cy={90} r={6} fill={energized ? LIVE : "none"} stroke={coil} />
      <Label x={132} y={16}>
        5 V
      </Label>
      <path d="M132 24H184M80 100H184" stroke={coil} />
      <path
        d="M132 24V38a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12a6 6 0 0 1 0 12V100"
        stroke={coil}
      />
      <Label x={92} y={64}>
        COIL
      </Label>
      <path d="M184 24V52M184 68V100M176 52H192" stroke="var(--color-text-primary)" />
      <path d="M184 52L176 68H192Z" fill="var(--color-text-primary)" />
      <Label x={196} y={64}>
        1N4007
      </Label>
      <Label x={252} y={36} anchor="middle">
        NC
      </Label>
      <Label x={284} y={36} anchor="middle">
        NO
      </Label>
      <Label x={268} y={124} anchor="middle">
        COM
      </Label>
      <path d="M268 108V92" stroke="var(--color-text-primary)" />
      <path d={energized ? "M268 92L284 52" : "M268 92L252 52"} stroke="var(--color-text-primary)" />
      <circle cx={252} cy={48} r={4} fill={energized ? "none" : IDLE} stroke={IDLE} />
      <circle cx={284} cy={48} r={4} fill={energized ? LIVE : "none"} stroke={coil} />
    </Drawing>
  );
}

/** L298N inputs, its ground shared with the ESP32, and the motor with its turning direction. */
function MotorDrawing({
  motor,
  pins,
}: {
  motor: Tier2State["motor"];
  pins: ReadonlyMap<number, PinSnapshot>;
}) {
  const { in1, in2, ena } = BENCH_TIER2.motor;
  const { direction, speedPercent } = motor;
  const turning = direction === "cw" || direction === "ccw";
  const color = turning ? LIVE : IDLE;
  return (
    <Drawing title={`L298N ขับมอเตอร์ DC: ${MOTOR_TH[direction]} ความเร็ว ${speedPercent}%`}>
      {(
        [
          ["IN1", in1, 40],
          ["IN2", in2, 68],
          ["ENA", ena, 96],
        ] as const
      ).map(([name, gpio, y]) => (
        <g key={name}>
          <Label x={8} y={y - 4}>{`${name} · ${gpio}`}</Label>
          <path d={`M8 ${y}H80`} stroke={wireColor(pins.get(gpio))} />
        </g>
      ))}
      <rect
        x={80}
        y={16}
        width={88}
        height={92}
        rx={4}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <Label x={124} y={48} anchor="middle">
        L298N
      </Label>
      <Label x={124} y={72} anchor="middle">{`PWM ${speedPercent}%`}</Label>
      <path d="M124 108V120M112 120H136M116 124H132M120 128H128" stroke="var(--color-text-primary)" />
      <Label x={144} y={128}>
        GND ร่วมกับ ESP32
      </Label>
      <path d="M168 48H216M168 76H216" stroke={color} />
      <circle
        cx={244}
        cy={62}
        r={36}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <text
        x={244}
        y={72}
        textAnchor="middle"
        fontSize={16}
        fontWeight={500}
        fill="var(--color-text-primary)"
      >
        M
      </text>
      {turning && (
        <g transform={direction === "ccw" ? "matrix(-1 0 0 1 488 0)" : undefined}>
          <path d="M228 44A24 24 0 0 1 260 44" stroke={LIVE} />
          <path d="M264 48L256 48L264 40Z" fill={LIVE} />
        </g>
      )}
    </Drawing>
  );
}

const DEVICE: CSSProperties = { display: "grid", alignContent: "start", gap: 8, minWidth: 0 };
const NAME: CSSProperties = { fontWeight: 500 };
/** Both sensor drawings take the taller one's height, so the two sliders share a line. */
const SENSOR: CSSProperties = { display: "flex", alignItems: "center", minHeight: 80 };

function Device({
  name,
  tags,
  status,
  children,
}: {
  name: string;
  tags: string[];
  status: string;
  children: ReactNode;
}) {
  return (
    <li style={DEVICE}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <span style={NAME}>{name}</span>
        {tags.map((tag) => (
          <span key={tag} style={styles.pinTag}>
            {tag}
          </span>
        ))}
      </div>
      <span style={styles.meta}>{status}</span>
      {children}
    </li>
  );
}

function AnalogDevice({
  name,
  state,
  onChange,
  children,
}: {
  name: string;
  state: AnalogState;
  onChange: (raw: number) => void;
  children: ReactNode;
}) {
  const reading = `${state.raw} จาก ${ADC_MAX} · ${state.volts.toFixed(2)} V`;
  return (
    <Device name={name} tags={[`GPIO ${state.gpio}`]} status={reading}>
      {children}
      <input
        type="range"
        name={`adc-${state.gpio}`}
        min={0}
        max={ADC_MAX}
        step={1}
        value={state.raw}
        aria-label={`ปรับ ${name} ที่ GPIO ${state.gpio}`}
        aria-valuetext={reading}
        onChange={(event) => onChange(Number(event.target.value))}
        style={styles.slider}
      />
    </Device>
  );
}

function LcdDevice({ lcd, acked, partsKey }: { lcd?: LcdState; acked: boolean; partsKey: string }) {
  const { sda, scl, addresses } = BENCH_TIER2.lcd;
  const size = lcd ? `${lcd.columns}×${lcd.rows}` : "16×2";
  const text = lcd?.lines.join("") ?? "";
  const status = lcd
    ? `${hex(lcd.address)} · ไฟหลังจอ${lcd.backlight ? "เปิด" : "ปิด"}${acked ? " · ตอบ ACK" : ""}`
    : `จอยังว่าง เริ่มด้วย lcd.init() ที่ ${addresses.map(hex).join(" หรือ ")}`;
  return (
    <Device
      name={`LCD ${size} แบบ I2C`}
      tags={[`SDA · GPIO ${sda}`, `SCL · GPIO ${scl}`]}
      status={status}
    >
      <div key={partsKey} aria-hidden="true" inert style={{ overflowX: "auto" }}>
        {lcd?.rows === 4 ? (
          <wokwi-lcd2004 pins="i2c" text={text} backlight={lcd.backlight} />
        ) : (
          <wokwi-lcd1602 pins="i2c" text={text} backlight={lcd?.backlight ?? false} />
        )}
      </div>
      {lcd && <div style={styles.screen}>{lcd.lines.join("\n")}</div>}
    </Device>
  );
}

const { pot: POT, ldr: LDR, lcd: LCD, relay: RELAY, motor: MOTOR } = BENCH_TIER2;
/** The GPIOs behind each device, which decide the lessons it belongs to. */
export const TIER2_DEVICE_PINS = {
  pot: [POT.gpio],
  ldr: [LDR.gpio],
  lcd: [LCD.sda, LCD.scl],
  relay: [RELAY.gpio],
  motor: [MOTOR.in1, MOTOR.in2, MOTOR.ena],
} as const;

export interface Tier2DevicesProps {
  state: Tier2State;
  pins: ReadonlyMap<number, PinSnapshot>;
  /** Changes once the Wokwi classes register, so React sets real properties on upgraded elements. */
  partsKey: string;
  onAnalogChange: (gpio: number, raw: number) => void;
  label: string;
  /** Whether a device on these GPIOs belongs to this list. */
  shows: (...gpios: number[]) => boolean;
}

/**
 * Bench Tier 2: two ADC1 sensors with sliders, the I2C LCD, the opto-relay and the L298N motor. Every
 * value is also plain text, so the panel works before, or without, the lazy Wokwi elements.
 */
export function Tier2Devices({
  state,
  pins,
  partsKey,
  onAnalogChange,
  label,
  shows,
}: Tier2DevicesProps) {
  const { pot, ldr, lcds, relay, motor, i2cAcks } = state;
  const has = (device: keyof typeof TIER2_DEVICE_PINS) => shows(...TIER2_DEVICE_PINS[device]);
  const { in1, in2, ena } = BENCH_TIER2.motor;
  return (
    <ul
      aria-label={label}
      style={{
        listStyle: "none",
        margin: 0,
        padding: "16px 0 0",
        borderTop: "1px solid var(--color-border-hairline)",
        display: "grid",
        gap: 24,
        gridTemplateColumns: "repeat(auto-fit, minmax(256px, 1fr))",
      }}
    >
      {has("pot") && (
        <AnalogDevice name="POT-1" state={pot} onChange={(raw) => onAnalogChange(pot.gpio, raw)}>
          {/* The slider below is the control; inert keeps the drawing's own hidden input out of the tab order. */}
          <span key={partsKey} aria-hidden="true" inert style={SENSOR}>
            <wokwi-potentiometer min={0} max={ADC_MAX} value={pot.raw} />
          </span>
        </AnalogDevice>
      )}
      {has("ldr") && (
        <AnalogDevice name="LDR" state={ldr} onChange={(raw) => onAnalogChange(ldr.gpio, raw)}>
          <span key={partsKey} aria-hidden="true" inert style={SENSOR}>
            <wokwi-photoresistor-sensor ledPower />
          </span>
        </AnalogDevice>
      )}
      {has("lcd") &&
        (lcds.length ? lcds : [undefined]).map((lcd) => (
          <LcdDevice
            key={lcd?.address ?? "blank"}
            lcd={lcd}
            acked={lcd !== undefined && i2cAcks.includes(lcd.address)}
            partsKey={partsKey}
          />
        ))}
      {has("relay") && (
        <Device
          name="รีเลย์ Opto + 1N4007"
          tags={[`GPIO ${relay.gpio}`]}
          status={
            relay.energized
              ? "ทำงาน (IN เป็น LOW) · COM ต่อกับ NO"
              : "ไม่ทำงาน · COM ต่อกับ NC (โมดูลเป็น Active-Low)"
          }
        >
          <RelayDrawing energized={relay.energized} input={pins.get(relay.gpio)} />
        </Device>
      )}
      {has("motor") && (
        <Device
          name="L298N + มอเตอร์ DC"
          tags={[`IN1 · GPIO ${in1}`, `IN2 · GPIO ${in2}`, `ENA · GPIO ${ena}`]}
          status={`${MOTOR_TH[motor.direction]} · ความเร็ว ${motor.speedPercent}%`}
        >
          <MotorDrawing motor={motor} pins={pins} />
        </Device>
      )}
      {(has("relay") || has("motor")) && (
        <li style={{ ...styles.meta, fontFamily: styles.panel.fontFamily, gridColumn: "1 / -1" }}>
          รีเลย์, L298N และมอเตอร์เป็นอุปกรณ์เฉพาะของโต๊ะทดลองนี้ ถ้าเปิดไฟล์ diagram.json ในเว็บ Wokwi จะยังไม่เห็นสามชิ้นนี้
        </li>
      )}
    </ul>
  );
}
