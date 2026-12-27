"use client";

import { useState } from "react";
import { Choice, control, Diagram, Label, paint, Shell, Slider } from "./ui";

const PINS = [
  { id: 34, label: "GPIO 34 (ADC1)", adc2: false },
  { id: 35, label: "GPIO 35 (ADC1)", adc2: false },
  { id: 26, label: "GPIO 26 (ADC2)", adc2: true },
] as const;

/** Interactive ESP32 12-bit ADC1 -> LEDC PWM -> I2C 0x27 LCD explorer ("adc-pwm-i2c"). */
export function AdcPwmI2c() {
  const [raw, setRaw] = useState(2048);
  const [resBits, setResBits] = useState<8 | 10>(8);
  const [pin, setPin] = useState<number>(34);
  const [wifiOn, setWifiOn] = useState(false);

  const pinSpec = PINS.find((p) => p.id === pin) ?? PINS[0];
  const conflict = pinSpec.adc2 && wifiOn;
  const maxDuty = (1 << resBits) - 1;
  const voltage = (raw * 3.3) / 4095;
  const duty = conflict ? 0 : Math.round((raw / 4095) * maxDuty);
  const pct = conflict ? 0 : Math.round((raw / 4095) * 100);
  const pwmHighWidth = Math.max(2, Math.round((pct / 100) * 64));
  const lcdLine = conflict ? "ADC2+WiFi ERR" : `V=${voltage.toFixed(2)} D=${duty}`;

  const statusTh = conflict
    ? `ข้อขัดแย้งฮาร์ดแวร์: GPIO ${pin} อยู่ในชุด ADC2 ใช้ร่วมกับ Wi-Fi ไม่ได้ กรุณาย้ายไป GPIO 34 หรือ GPIO 35 (ADC1)`
    : `GPIO ${pin} อ่านได้ ${raw}/4095 (${voltage.toFixed(2)} V) → LEDC ${resBits}-bit duty ${duty}/${maxDuty} (${pct}%) → ส่งเฟรม I2C 0x27 แสดง "${lcdLine}"`;

  return (
    <Shell
      title="เส้นทางสัญญาณ ADC1 → LEDC PWM → จอ LCD I2C (0x27)"
      taskTh="เลื่อนค่า 12-bit ADC1 เลือกความละเอียด PWM และลองสลับ GPIO 26 (ADC2) คู่กับ Wi-Fi"
      status={statusTh}
    >
      <Slider
        label="ค่า 12-bit ADC (analogRead)"
        shown={`${raw}/4095 · ${voltage.toFixed(2)} V`}
        value={raw}
        max={4095}
        onChange={setRaw}
      />
      <div className="grid gap-3 @md:grid-cols-2">
        <Choice
          legend="ความละเอียด LEDC PWM"
          options={[
            { value: 8 as const, label: "8-bit (0..255)" },
            { value: 10 as const, label: "10-bit (0..1023)" },
          ]}
          value={resBits}
          onChange={setResBits}
        />
        <Choice
          legend="ขา ADC ที่เลือก"
          options={PINS.map((p) => ({ value: p.id, label: p.label }))}
          value={pin}
          onChange={setPin}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={wifiOn}
          onClick={() => setWifiOn((w) => !w)}
          className={control}
        >
          {wifiOn ? "Wi-Fi: เปิดอยู่" : "Wi-Fi: ปิดอยู่"}
        </button>
      </div>
      <Diagram
        height={184}
        title={`ADC ${raw}/4095 แรงดัน ${voltage.toFixed(2)} V ไปยัง PWM ${pct}% และ I2C 0x27 ${conflict ? "เกิดข้อขัดแย้ง ADC2" : "ปกติ"}`}
      >
        <rect
          x={8}
          y={12}
          width={384}
          height={44}
          rx={8}
          fill={paint.raised}
          stroke={conflict ? paint.error : paint.accent}
          strokeWidth={1.5}
        />
        <Label x={18} y={32} anchor="start" fill={conflict ? paint.error : paint.ink}>
          {conflict ? "ADC2 BUSY (Wi-Fi)" : `${pinSpec.adc2 ? "ADC2" : "ADC1"} ${raw} (${voltage.toFixed(2)}V)`}
        </Label>
        <rect x={210} y={24} width={166} height={18} rx={4} fill={paint.deepest} />
        <rect
          x={210}
          y={24}
          width={conflict ? 16 : Math.round((raw / 4095) * 166)}
          height={18}
          rx={4}
          fill={conflict ? paint.error : paint.accent}
        />

        <rect x={8} y={70} width={384} height={46} rx={8} fill={paint.raised} stroke={paint.line} />
        <Label x={18} y={98} anchor="start" fill={paint.ink}>
          {`PWM ${pct}%`}
        </Label>
        {conflict || pct === 0 ? (
          <path data-pwm-wave="low" d="M140 106 H360" fill="none" stroke={conflict ? paint.error : paint.pass} strokeWidth={2} />
        ) : pct === 100 ? (
          <path data-pwm-wave="high" d="M140 80 H360" fill="none" stroke={paint.pass} strokeWidth={2} />
        ) : (
          [140, 216, 292].map((sx) => (
            <path
              key={sx}
              data-pwm-wave="pulse"
              d={`M${sx} 106 V80 H${sx + pwmHighWidth} V106 H${sx + 68}`}
              fill="none"
              stroke={paint.pass}
              strokeWidth={2}
            />
          ))
        )}

        <rect
          x={8}
          y={130}
          width={384}
          height={44}
          rx={8}
          fill={paint.deepest}
          stroke={conflict ? paint.error : paint.pass}
          strokeWidth={1.5}
        />
        <Label x={18} y={157} anchor="start" fill={paint.muted}>
          I2C 0x27 ACK:
        </Label>
        <Label x={144} y={157} anchor="start" fill={conflict ? paint.error : paint.pass}>
          {lcdLine}
        </Label>
      </Diagram>
    </Shell>
  );
}
