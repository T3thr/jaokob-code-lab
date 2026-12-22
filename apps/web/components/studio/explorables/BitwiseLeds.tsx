"use client";

import { useState } from "react";
import { bin, Choice, Code, control, Diagram, Label, paint, Shell } from "./ui";

/** Bit 3 is drawn first, so the lamps read like the binary number. */
const LEDS = [
  { bit: 3, gpio: 33 },
  { bit: 2, gpio: 25 },
  { bit: 1, gpio: 27 },
  { bit: 0, gpio: 26 },
];

export function BitwiseLeds() {
  const [step, setStep] = useState(1);
  const [held, setHeld] = useState(false);
  const [maskBit, setMaskBit] = useState(1);
  const walking = 1 << step;
  const bits = held ? walking ^ 0b1111 : walking;
  const mask = 1 << maskBit;
  const masked = bits & mask;
  return (
    <Shell
      title="ไฟวิ่ง 4 ดวงกับปุ่ม BTN1"
      taskTh="เลื่อน step ให้ไฟวิ่ง กดปุ่มค้างเพื่อกลับทุกบิต แล้วใช้มาสก์ถามทีละบิตว่าเปิดอยู่ไหม"
      status={
        <span className="grid gap-1">
          <Code>
            1 &lt;&lt; {step} = {bin(walking, 4)}
            {held && ` แล้ว ${bin(walking, 4)} ^ 1111 = ${bin(bits, 4)}`}
          </Code>
          <span>
            <Code>
              {bin(bits, 4)} & {bin(mask, 4)} = {bin(masked, 4)}
            </Code>{" "}
            {masked ? "ไม่ใช่ 0 แปลว่าบิตนี้เปิด สั่ง HIGH" : "ได้ 0 แปลว่าบิตนี้ปิด สั่ง LOW"}
          </span>
        </span>
      }
    >
      <div className="flex flex-wrap items-end gap-4">
        <Choice
          legend="step (วนด้วย & 0b11)"
          options={[0, 1, 2, 3].map((value) => ({ value, label: `${value}` }))}
          value={step}
          onChange={setStep}
        />
        <button
          type="button"
          aria-pressed={held}
          onClick={() => setHeld(!held)}
          className={control}
        >
          กด BTN1 ค้าง (<Code>^ 0b1111</Code>)
        </button>
      </div>
      <Diagram
        height={268}
        title={`LED ที่ติดคือ ${LEDS.filter((led) => bits & (1 << led.bit))
          .map((led) => `GPIO ${led.gpio}`)
          .join(
            ", ",
          )} ปุ่ม BTN1 ${held ? "กดอยู่ GPIO 4 อ่านได้ LOW" : "ปล่อยอยู่ Pull-up 45 กิโลโอห์มดึง GPIO 4 เป็น HIGH"}`}
      >
        {LEDS.map((led, i) => {
          const lit = (bits & (1 << led.bit)) !== 0;
          const cx = 52 + i * 98;
          return (
            <g key={led.gpio}>
              {led.bit === maskBit && (
                <rect
                  x={cx - 44}
                  y={4}
                  width={88}
                  height={104}
                  rx={8}
                  fill={paint.tint}
                  stroke={paint.accent}
                />
              )}
              <circle
                cx={cx}
                cy={36}
                r={14}
                fill={lit ? paint.high : paint.surface}
                stroke={lit ? paint.high : paint.low}
                strokeWidth={2}
              />
              <Label x={cx} y={76} fill={lit ? paint.high : paint.low}>
                {lit ? 1 : 0}
              </Label>
              <Label x={cx} y={98}>
                GPIO {led.gpio}
              </Label>
            </g>
          );
        })}
        <line x1={4} x2={396} y1={120} y2={120} stroke={paint.line} />
        {/* 3.3 V → 45 kΩ → node → BTN1 → GND, with GPIO 4 reading the node. */}
        <Label x={4} y={153} anchor="start" fill={paint.high}>
          3.3 V
        </Label>
        <path
          d="M52 148 H76 M164 148 H224"
          stroke={held ? paint.low : paint.high}
          strokeWidth={2}
        />
        <rect
          x={76}
          y={132}
          width={88}
          height={32}
          rx={8}
          fill={paint.raised}
          stroke={paint.line}
        />
        <Label x={120} y={153}>
          45 kΩ
        </Label>
        <circle cx={196} cy={148} r={4} fill={held ? paint.low : paint.high} />
        <rect
          x={224}
          y={128}
          width={172}
          height={40}
          rx={8}
          fill={paint.raised}
          stroke={paint.accent}
        />
        <Label x={310} y={153} fill={held ? paint.low : paint.high}>
          GPIO 4 = {held ? "LOW (0)" : "HIGH (1)"}
        </Label>
        <path
          d={`M196 152 V184 M196 220 V240 ${held ? "M196 184 V220" : "M196 220 L216 188"}`}
          stroke={held ? paint.low : paint.muted}
          strokeWidth={2}
          fill="none"
        />
        <path d="M180 240 H212 M186 246 H206 M192 252 H200" stroke={paint.low} strokeWidth={2} />
        <Label x={176} y={208} anchor="end">
          BTN1
        </Label>
        <Label x={228} y={208} anchor="start" fill={paint.muted}>
          {held ? "กดอยู่ (ลงกราวด์)" : "ปล่อย (วงจรเปิด)"}
        </Label>
        <Label x={176} y={250} anchor="end" fill={paint.muted}>
          GND
        </Label>
      </Diagram>
      <Choice
        legend="มาสก์ที่ใช้ถาม (bits & mask)"
        options={[3, 2, 1, 0].map((value) => ({ value, label: `0b${bin(1 << value, 4)}` }))}
        value={maskBit}
        onChange={setMaskBit}
      />
      <p className="text-xs leading-5 text-ink-muted">
        BTN1 เป็น Active-Low: กดแล้วขาอ่านได้ 0 โค้ดจึงเขียน <Code>pressed = !digitalRead(4)</Code>
      </p>
    </Shell>
  );
}
