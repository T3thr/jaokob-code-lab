"use client";

import { useState } from "react";
import { Choice, Code, Diagram, hex, Label, paint, Shell, Stepper } from "./ui";

/** What the learner typed: 42, Enter, A, Enter. */
const QUEUE = ["4", "2", "\\n", "A", "\\n"];

interface Frame {
  /** Characters already taken from the front of the queue. */
  taken: number;
  n: number | null;
  c: number | null;
  noteTh: string;
}

const start: Frame[] = [
  {
    taken: 0,
    n: null,
    c: null,
    noteTh: "พิมพ์ 42 กด Enter แล้วพิมพ์ A กด Enter ทุกปุ่มเข้าไปต่อคิวใน stdin แม้แต่ Enter ก็ด้วย",
  },
  {
    taken: 2,
    n: 42,
    c: null,
    noteTh: "scanf(\"%d\", &n) หยิบ 4 กับ 2 แล้วหยุดเมื่อเจอ '\\n' ตัวนี้จึงค้างอยู่หัวคิว",
  },
];
const FRAMES: Record<"plain" | "space", Frame[]> = {
  plain: [
    ...start,
    {
      taken: 3,
      n: 42,
      c: 10,
      noteTh: "scanf(\"%c\", &c) หยิบตัวแรกที่เจอ คือ '\\n' ที่ค้างอยู่ c เลยได้ 10 แทนที่จะเป็น 'A'",
    },
  ],
  space: [
    ...start,
    { taken: 3, n: 42, c: null, noteTh: "ช่องว่างหน้า %c สั่งให้ข้ามช่องว่างและ '\\n' ทั้งหมดที่ค้างอยู่ก่อน" },
    { taken: 4, n: 42, c: 65, noteTh: "ถึงตา 'A' แล้ว scanf(\" %c\", &c) จึงได้ 65 ตามที่ตั้งใจ" },
  ],
};

const FLOAT_42 = [0x00, 0x00, 0x28, 0x42];

export function StdinBuffer() {
  const [mode, setMode] = useState<"plain" | "space">("plain");
  const [at, setAt] = useState(0);
  const frames = FRAMES[mode];
  const frame = frames[Math.min(at, frames.length - 1)] as Frame;
  const waiting = QUEUE.slice(frame.taken).join(" ");
  // char is one byte, int and float are four; bytes are little-endian, as the ESP32 stores them.
  const rows = [
    { type: "char c", bytes: frame.c === null ? [null] : [frame.c] },
    { type: "int n", bytes: frame.n === null ? [null, null, null, null] : [frame.n, 0, 0, 0] },
    { type: "float", bytes: FLOAT_42 },
  ];
  return (
    <Shell
      title="คิวตัวอักษรใน stdin"
      taskTh="เดินทีละขั้น แล้วดูว่า Enter ที่ค้างในคิวไปโผล่ในตัวแปรไหน"
      status={frame.noteTh}
    >
      <Choice
        legend="คำสั่งอ่านตัวอักษรหลังอ่านตัวเลข"
        options={[
          { value: "plain", label: 'scanf("%c")' },
          { value: "space", label: 'scanf(" %c")' },
        ]}
        value={mode}
        onChange={(next) => {
          setMode(next);
          setAt(0);
        }}
      />
      <Diagram
        height={264}
        title={`คิว stdin เหลือ ${waiting} ตัวแปร n ${frame.n === null ? "ยังไม่ถูกเขียน" : `เท่ากับ ${frame.n}`} ตัวแปร c ${frame.c === null ? "ยังไม่ถูกเขียน" : `เท่ากับ ${frame.c}`} ขนาด char 1 ไบต์ int 4 ไบต์ float 4 ไบต์`}
      >
        <Label x={4} y={16} anchor="start" fill={paint.muted}>
          stdin
        </Label>
        {QUEUE.map((char, i) => {
          const gone = i < frame.taken;
          const head = i === frame.taken;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a character's place in the queue is its identity
            <g key={i} opacity={gone ? 0.6 : 1}>
              <rect
                x={4 + i * 72}
                y={28}
                width={64}
                height={44}
                rx={8}
                fill={gone ? "none" : head ? paint.tint : paint.raised}
                stroke={head ? paint.accent : paint.line}
                strokeDasharray={gone ? "4 4" : undefined}
              />
              <Label x={36 + i * 72} y={55} fill={gone ? paint.muted : paint.ink}>
                {char}
              </Label>
              {head && (
                <Label x={36 + i * 72} y={92} fill={paint.accent}>
                  หัวคิว
                </Label>
              )}
            </g>
          );
        })}
        <line x1={4} x2={396} y1={108} y2={108} stroke={paint.line} />
        {rows.map((row, r) => (
          <g key={row.type}>
            <Label x={4} y={140 + r * 48} anchor="start" fill={paint.ink}>
              {row.type}
            </Label>
            {row.bytes.map((byte, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a byte's offset is its identity
              <g key={i}>
                <rect
                  x={84 + i * 56}
                  y={120 + r * 48}
                  width={52}
                  height={32}
                  rx={4}
                  fill={byte === null ? "none" : paint.raised}
                  stroke={paint.line}
                />
                <Label
                  x={110 + i * 56}
                  y={141 + r * 48}
                  fill={byte === null ? paint.muted : paint.ink}
                >
                  {byte === null ? "?" : hex(byte)}
                </Label>
              </g>
            ))}
            <Label x={396} y={140 + r * 48} anchor="end">
              {row.bytes.length} ไบต์
            </Label>
          </g>
        ))}
      </Diagram>
      <p className="text-xs leading-5 text-ink-muted">
        แถว <Code>float</Code> คือ <Code>42.0f</Code> วางไว้เทียบ กว้าง 4 ไบต์เท่า <Code>int</Code>{" "}
        แต่บิตข้างในคนละแบบ เครื่องหมาย ? คือกล่องที่ยังไม่ถูกเขียน
      </p>
      <Stepper index={at} total={frames.length} onChange={setAt} />
    </Shell>
  );
}
