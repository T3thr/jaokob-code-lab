"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { Choice, Diagram, Label, paint, Shell } from "./ui";

const VCC = 3.3;
const V_F = 2.0;
const LIMIT_MA = 20;
const SCALE_MA = 30;
const OHMS = [47, 220, 330, 1000] as const;

/** GPIO 23 → resistor → LED1 → GND, with the current Ohm's law gives for the chosen parts. */
export function BitsAndOhms() {
  const [level, setLevel] = useState<"HIGH" | "LOW">("HIGH");
  const [ohms, setOhms] = useState<number>(220);
  const on = level === "HIGH";
  const current = on ? ((VCC - V_F) / ohms) * 1000 : 0;
  const danger = current > LIMIT_MA;
  const led = !on ? "ดับ" : danger ? "กระแสเกิน" : current < 2 ? "ติดหรี่" : "ติดสว่าง";
  const wire = danger ? paint.error : on ? paint.high : paint.low;
  const bar = (ma: number) => 4 + (Math.min(ma, SCALE_MA) / SCALE_MA) * 392;
  return (
    <Shell
      title="กฎของโอห์มบนขา GPIO 23"
      taskTh="สลับระดับแรงดันและตัวต้านทาน แล้วดูกระแสกับสถานะของ LED1"
      status={
        danger ? (
          <span className="flex items-start gap-2 text-danger">
            <TriangleAlertIcon size={16} strokeWidth={1.5} aria-hidden className="mt-1 shrink-0" />
            <span>
              {current.toFixed(2)} mA เกิน {LIMIT_MA} mA ต่อขา ห้ามต่อแบบนี้บนบอร์ดจริง ขาชิปและ LED เสียหายได้
              เปลี่ยนไปใช้ 220 Ω ขึ้นไป
            </span>
          </span>
        ) : on ? (
          `(3.3 - 2.0) ÷ ${ohms} = ${current.toFixed(2)} mA ยังไม่เกิน ${LIMIT_MA} mA ต่อขา LED1 ${led}`
        ) : (
          "LOW คือ 0 V ไม่มีแรงดันมาดันกระแส ไม่ว่าจะใช้ตัวต้านทานเท่าไร LED1 ก็ดับ"
        )
      }
    >
      <div className="flex flex-wrap gap-4">
        <Choice
          legend="digitalWrite(23, ...)"
          options={[
            { value: "HIGH", label: "HIGH 3.3 V" },
            { value: "LOW", label: "LOW 0 V" },
          ]}
          value={level}
          onChange={setLevel}
        />
        <Choice
          legend="ตัวต้านทาน"
          options={OHMS.map((value) => ({ value: value as number, label: `${value} Ω` }))}
          value={ohms}
          onChange={setOhms}
        />
      </div>
      <Diagram
        height={216}
        title={`GPIO 23 เป็น ${level} ต่อผ่าน ${ohms} โอห์มไปยัง LED1 แล้วลงกราวด์ กระแส ${current.toFixed(2)} มิลลิแอมป์ LED ${led}`}
      >
        <rect
          x={4}
          y={16}
          width={100}
          height={112}
          rx={8}
          fill={paint.raised}
          stroke={paint.line}
        />
        <Label x={54} y={48} fill={paint.accent}>
          GPIO 23
        </Label>
        <Label x={54} y={72} fill={paint.ink}>
          {on ? "3.3 V" : "0 V"}
        </Label>
        <Label x={54} y={116} fill={paint.muted}>
          GND
        </Label>
        <path d="M104 44 H156 M244 44 H292" fill="none" stroke={wire} strokeWidth={2} />
        <rect x={156} y={28} width={88} height={32} rx={8} fill={paint.raised} stroke={wire} />
        <Label x={200} y={49} fill={paint.ink}>
          {ohms} Ω
        </Label>
        <path d="M292 32 V56 L316 44 Z" fill={on ? wire : "none"} stroke={wire} strokeWidth={1.5} />
        <path d="M316 32 V56" stroke={wire} strokeWidth={2} />
        {/* Light is drawn as schematic rays, more of them for more current: no glow. */}
        {on && (
          <path
            d={`M302 24 L310 16 M312 26 L320 18${current >= 2 ? " M292 22 L300 14 M322 30 L330 22" : ""}`}
            stroke={wire}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        )}
        <Label x={304} y={80}>
          LED1
        </Label>
        <Label x={304} y={100} fill={danger ? paint.error : paint.muted}>
          {led}
        </Label>
        <path
          d="M316 44 H376 V112 H104"
          fill="none"
          stroke={on ? wire : paint.low}
          strokeWidth={2}
        />
        <Label x={4} y={156} anchor="start" fill={danger ? paint.error : paint.ink}>
          I = {current.toFixed(2)} mA
        </Label>
        <Label x={396} y={156} anchor="end" fill={paint.muted}>
          เพดาน {LIMIT_MA} mA
        </Label>
        <rect x={4} y={168} width={392} height={12} rx={4} fill={paint.deepest} />
        <rect x={4} y={168} width={bar(current) - 4} height={12} rx={4} fill={wire} />
        <path d={`M${bar(LIMIT_MA)} 162 V186`} stroke={paint.error} strokeWidth={2} />
        <Label x={4} y={204} anchor="start" fill={paint.muted}>
          0
        </Label>
        <Label x={bar(LIMIT_MA)} y={204} fill={paint.muted}>
          20
        </Label>
        <Label x={396} y={204} anchor="end" fill={paint.muted}>
          30
        </Label>
      </Diagram>
      <p className="text-xs leading-5 text-ink-muted">
        Vꜰ (แรงดันตกคร่อมไปข้างหน้า) ของ LED สีแดงในตัวจำลองคงที่ที่ 2.0 V (หลักฐาน E3) LED จริงแต่ละดวงต่างจากนี้เล็กน้อย
      </p>
    </Shell>
  );
}
