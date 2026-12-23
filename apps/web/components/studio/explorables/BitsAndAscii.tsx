"use client";

import { useState } from "react";
import { Arrow, bin, Code, control, Diagram, hex, Label, paint, Shell } from "./ui";

const WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];
const PRESETS = [
  { value: 65, label: "'A'" },
  { value: 48, label: "'0'" },
  { value: 32, label: "' '" },
  { value: 10, label: "'\\n'" },
];

const isLetter = (byte: number) => /^[A-Za-z]$/.test(String.fromCharCode(byte));
function glyph(byte: number) {
  if (byte === 10) return "'\\n'";
  if (byte > 127) return "นอก ASCII";
  if (byte < 32 || byte === 127) return "รหัสควบคุม";
  return `'${String.fromCharCode(byte)}'`;
}

/** Eight switches, one byte: the same bits read as decimal, hex and a character. */
export function BitsAndAscii() {
  const [byte, setByte] = useState(65);
  const on = WEIGHTS.filter((weight) => byte & weight);
  const letter = isLetter(byte);
  const shown = glyph(byte);
  return (
    <Shell
      title="แผงสวิตช์ 8 บิต"
      taskTh="กดสวิตช์ทีละบิต แล้วดูว่าเลขฐานสิบขยับเท่ากับน้ำหนักของบิตนั้นพอดี"
      status={
        <>
          <Code>
            {on.length ? on.join(" + ") : "0"} = {byte}
          </Code>{" "}
          {letter
            ? `ตัวอักษร ${shown} ถ้าสลับบิตน้ำหนัก 32 จะได้ ${glyph(byte ^ 32)}`
            : `ตาราง ASCII อ่านไบต์นี้เป็น ${shown}`}
        </>
      }
    >
      {/* The whole byte on one row; four per row on a phone, where each row is one hex digit. */}
      <fieldset className="grid grid-cols-4 gap-1 @md:grid-cols-8">
        <legend className="sr-only">สวิตช์ 8 บิต</legend>
        {WEIGHTS.map((weight, i) => {
          const set = (byte & weight) !== 0;
          return (
            <button
              key={weight}
              type="button"
              aria-pressed={set}
              aria-label={`บิต ${7 - i} น้ำหนัก ${weight}`}
              onClick={() => setByte(byte ^ weight)}
              className={`${control} min-h-14 flex-col gap-0 px-0 font-mono tabular-nums`}
            >
              <span className="text-xs text-ink-muted">{weight}</span>
              <span className={set ? "text-v-high" : "text-v-low"}>{set ? 1 : 0}</span>
            </button>
          );
        })}
      </fieldset>
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["ฐานสิบ", `${byte}`],
          ["ฐานสิบหก", `0x${hex(byte)}`],
          ["ASCII", shown],
        ].map(([name, value]) => (
          <div key={name} className="min-w-0 border-l border-hairline-strong pl-3">
            <dt className="text-xs leading-5 text-ink-muted">{name}</dt>
            <dd className="font-mono text-base tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            aria-label={`ตั้งค่าเป็น ${preset.value === 32 ? "ช่องว่าง" : preset.label}`}
            onClick={() => setByte(preset.value)}
            className={`${control} font-mono`}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setByte(letter ? byte ^ 32 : 65)}
          className={control}
        >
          สลับตัวพิมพ์ใหญ่-เล็ก (บิต 32)
        </button>
      </div>
      <Diagram
        height={104}
        title={`ไบต์ ${bin(byte, 8)} เดินทางจาก stdin ผ่าน scanf เข้าตัวแปร c ที่มีค่า ${byte} แล้ว printf ส่งออก stdout เป็น ${shown}`}
      >
        {[
          { x: 4, head: "stdin", value: shown },
          { x: 148, head: "char c", value: `${byte}` },
          { x: 292, head: "stdout", value: shown },
        ].map((box) => (
          <g key={box.head}>
            <rect
              x={box.x}
              y={32}
              width={104}
              height={64}
              rx={8}
              fill={paint.raised}
              stroke={paint.line}
            />
            <Label x={box.x + 52} y={56} fill={paint.muted}>
              {box.head}
            </Label>
            <Label x={box.x + 52} y={80} fill={paint.ink}>
              {box.value}
            </Label>
          </g>
        ))}
        <Arrow x1={110} x2={146} y={64} color={paint.accent} />
        <Arrow x1={254} x2={290} y={64} color={paint.accent} />
        <Label x={128} y={20}>
          scanf %c
        </Label>
        <Label x={272} y={20}>
          printf %c
        </Label>
      </Diagram>
    </Shell>
  );
}
