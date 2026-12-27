"use client";

import { useState } from "react";
import { Choice, control, Diagram, Label, paint, Shell, Slider } from "./ui";

type BridgeMode = "coast" | "cw" | "ccw" | "brake" | "shoot";

interface BridgeSpec {
  id: BridgeMode;
  label: string;
  in1: 0 | 1;
  in2: 0 | 1;
  q: readonly [boolean, boolean, boolean, boolean];
  stateTh: string;
  detailTh: string;
  color: "muted" | "pass" | "accent" | "warn" | "error";
}

const MODES: readonly [BridgeSpec, ...BridgeSpec[]] = [
  {
    id: "coast",
    label: "Coast 0/0",
    in1: 0,
    in2: 0,
    q: [false, false, false, false],
    stateTh: "ปล่อยไหล (High-Z)",
    detailTh: "สวิตช์ทั้ง 4 ตัวเปิดวงจร ไม่มีกระแสจ่ายเข้ามอเตอร์ มอเตอร์จะค่อย ๆ หยุดตามแรงเฉื่อย",
    color: "muted",
  },
  {
    id: "cw",
    label: "CW 1/0",
    in1: 1,
    in2: 0,
    q: [true, false, false, true],
    stateTh: "หมุนตามเข็ม (CW)",
    detailTh: "Q1 และ Q4 นำกระแสจากแหล่งจ่าย +V ผ่านมอเตอร์จากซ้ายไปขวาลง GND",
    color: "pass",
  },
  {
    id: "ccw",
    label: "CCW 0/1",
    in1: 0,
    in2: 1,
    q: [false, true, true, false],
    stateTh: "หมุนทวนเข็ม (CCW)",
    detailTh: "Q2 และ Q3 นำกระแสกลับทิศจากขวาไปซ้ายผ่านมอเตอร์ลง GND",
    color: "accent",
  },
  {
    id: "brake",
    label: "Brake 1/1",
    in1: 1,
    in2: 1,
    q: [false, false, true, true],
    stateTh: "เบรกไฟฟ้า (Short Brake)",
    detailTh: "ต่อขั้วมอเตอร์ทั้งสองฝั่งลง GND ร่วมกัน เกิดกระแสต้านทำให้หยุดเร็วกว่าแบบ Coast",
    color: "warn",
  },
  {
    id: "shoot",
    label: "Shoot-Through",
    in1: 1,
    in2: 1,
    q: [true, false, true, false],
    stateTh: "อันตราย: ลัดวงจรขาเดียวกัน (Discrete H-Bridge)",
    detailTh: "จำลองความผิดปกติในวงจร H-Bridge แบบประกอบแยกเมื่อ Q1 และ Q3 เปิดพร้อมกัน (+V ลง GND ตรง) ซึ่งต่างจาก L298N ที่เมื่อส่ง IN1=1/IN2=1 จะทำ Short Brake อย่างปลอดภัยเพราะมีวงจรป้องกันภายใน",
    color: "error",
  },
];

const COLOR_MAP: Record<BridgeSpec["color"], string> = {
  muted: paint.muted,
  pass: paint.pass,
  accent: paint.accent,
  warn: paint.warn,
  error: paint.error,
};

/** Interactive L298N H-Bridge current-path visualizer ("l298n-hbridge"). */
export function L298nHbridge() {
  const [mode, setMode] = useState<BridgeMode>("cw");
  const [duty, setDuty] = useState(128);
  const [flyback, setFlyback] = useState(true);

  const spec = MODES.find((m) => m.id === mode) ?? MODES[0];
  const color = COLOR_MAP[spec.color];
  const speedPct = spec.id === "cw" || spec.id === "ccw" ? Math.round((duty / 255) * 100) : 0;
  const flybackNote = flyback
    ? "มี Flyback Diode ดักแรงดันย้อนกลับตอนตัดกระแสขดลวด"
    : "คำเตือน: ถอด Flyback Diode ออก เสี่ยงแรงดันเหนี่ยวนำสูงย้อนทำลายทรานซิสเตอร์และ ESP32";

  return (
    <Shell
      title="วงจร H-Bridge (L298N) และทิศทางกระแสมอเตอร์"
      taskTh="สลับสถานะ IN1/IN2 และปรับ PWM บนขา ENA เพื่อดูเส้นทางกระแสผ่าน Q1 ถึง Q4 และบทบาทของ Flyback Diode"
      status={`${spec.stateTh} · ENA duty ${duty}/255 (${speedPct}%) · ${spec.detailTh} · ${flybackNote}`}
    >
      <Choice
        legend="สถานะสวิตช์ H-Bridge (IN1 / IN2)"
        options={MODES.map(({ id, label }) => ({ value: id, label }))}
        value={mode}
        onChange={setMode}
      />
      <Slider
        label="ENA PWM Duty (8-bit)"
        shown={`${duty}/255 (${Math.round((duty / 255) * 100)}%)`}
        value={duty}
        max={255}
        onChange={setDuty}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={flyback}
          onClick={() => setFlyback((f) => !f)}
          className={control}
        >
          {flyback ? "Flyback Diode: ต่อครบ (ปลอดภัย)" : "Flyback Diode: ไม่มี (เสี่ยงพัง)"}
        </button>
      </div>
      <Diagram
        height={176}
        title={`L298N H-Bridge: ${spec.stateTh} IN1=${spec.in1} IN2=${spec.in2} ENA=${duty}/255`}
      >
        <line x1={110} y1={22} x2={290} y2={22} stroke={paint.high} strokeWidth={2} />
        <Label x={200} y={15} fill={paint.high}>
          +V Motor
        </Label>
        <line x1={110} y1={146} x2={290} y2={146} stroke={paint.low} strokeWidth={2} />
        <Label x={200} y={164} fill={paint.soft}>
          GND
        </Label>
        <line x1={110} y1={22} x2={110} y2={146} stroke={paint.line} strokeWidth={1.5} />
        <line x1={290} y1={22} x2={290} y2={146} stroke={paint.line} strokeWidth={1.5} />
        <line x1={110} y1={84} x2={290} y2={84} stroke={spec.id === "cw" || spec.id === "ccw" ? color : paint.line} strokeWidth={spec.id === "cw" || spec.id === "ccw" ? 2.5 : 1.5} />
        {spec.id === "shoot" && (
          <line x1={110} y1={22} x2={110} y2={146} stroke={paint.error} strokeWidth={4} />
        )}
        {[
          { label: "Q1", x: 74, y: 36, on: spec.q[0] },
          { label: "Q2", x: 254, y: 36, on: spec.q[1] },
          { label: "Q3", x: 74, y: 100, on: spec.q[2] },
          { label: "Q4", x: 254, y: 100, on: spec.q[3] },
        ].map((sw) => (
          <g key={sw.label} data-switch={sw.label} data-on={sw.on || undefined}>
            <rect
              x={sw.x}
              y={sw.y}
              width={72}
              height={32}
              rx={6}
              fill={sw.on ? paint.tint : paint.raised}
              stroke={sw.on ? color : paint.line}
              strokeWidth={sw.on ? 2 : 1}
            />
            <Label x={sw.x + 36} y={sw.y + 21} fill={sw.on ? paint.ink : paint.muted}>
              {`${sw.label} ${sw.on ? "ON" : "OFF"}`}
            </Label>
          </g>
        ))}
        <circle cx={200} cy={84} r={24} fill={paint.deepest} stroke={color} strokeWidth={2} />
        <Label x={200} y={89} fill={color}>
          M
        </Label>
        <Label x={200} y={128} fill={flyback ? paint.pass : paint.warn}>
          {flyback ? "D1-D4 clamp OK" : "No flyback"}
        </Label>
      </Diagram>
    </Shell>
  );
}
