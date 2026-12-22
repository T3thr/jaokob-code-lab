"use client";

import { useState } from "react";
import { Code, Diagram, Label, paint, Shell } from "./ui";

const TOTAL = 44;
/** struct_message from LAB 5 under the Xtensa ILP32 rules: each field starts on a multiple of its alignment. */
const FIELDS = [
  {
    id: "a",
    decl: "char a[32]",
    offset: 0,
    size: 32,
    align: 1,
    bytes: '"node-1" ปิดด้วย 00',
    whyTh: "char จัดแนวที่ 1 ไบต์ จึงวางตรงไหนก็ได้ และ 32 หารด้วย 4 ลงตัวพอดี ช่องถัดไปจึงไม่ต้องเว้น",
  },
  {
    id: "b",
    decl: "int b",
    offset: 32,
    size: 4,
    align: 4,
    bytes: "01 00 00 00 (b = 1)",
    whyTh: "int ต้องเริ่มที่ offset ที่หารด้วย 4 ลงตัว ซึ่ง 32 ก็ลงตัวพอดี ข้างในเก็บไบต์ต่ำไว้ก่อน (little-endian)",
  },
  {
    id: "c",
    decl: "float c",
    offset: 36,
    size: 4,
    align: 4,
    bytes: "00 00 D8 41 (c = 27.0f)",
    whyTh: "float ก็จัดแนวที่ 4 ไบต์ ต่อจาก b ได้ทันทีโดยไม่มีช่องว่าง",
  },
  {
    id: "d",
    decl: "bool d",
    offset: 40,
    size: 1,
    align: 1,
    bytes: "01 (d = true)",
    whyTh: "bool ใช้ไบต์เดียว ฟิลด์จริงจบตรงนี้ รวมได้ 41 ไบต์",
  },
  {
    id: "pad",
    decl: "padding",
    offset: 41,
    size: 3,
    align: 1,
    bytes: "ไม่กำหนดค่า ห้ามอ่านไปใช้",
    whyTh:
      "ขนาดของ struct ต้องหารด้วย 4 ลงตัว (ตามฟิลด์ที่จัดแนวใหญ่สุด) คอมไพเลอร์จึงเติม 3 ไบต์ท้าย เผื่อวางเป็นอาร์เรย์แล้ว b กับ c ของตัวถัดไปยังตรงแนว",
  },
] as const;

export function StackHeap() {
  const [selected, setSelected] = useState<string>("pad");
  const field = FIELDS.find((f) => f.id === selected) ?? FIELDS[0];
  const x = (offset: number) => 4 + (offset / TOTAL) * 392;
  return (
    <Shell
      title="ผังไบต์ของ struct_message"
      taskTh="แตะฟิลด์ในตาราง (แถวละ 4 ไบต์) แล้วดูว่าเริ่มที่ offset ไหน และทำไมรวมแล้วได้ 44 ไม่ใช่ 41"
      status={
        <span className="grid gap-1">
          <span className="font-mono">
            {field.decl} · offset {field.offset} ถึง {field.offset + field.size - 1} · {field.size}{" "}
            ไบต์
          </span>
          <span>{field.whyTh}</span>
          <span className="text-ink-secondary">ข้อมูลข้างใน: {field.bytes}</span>
        </span>
      }
    >
      <fieldset className="grid grid-cols-4 gap-1">
        <legend className="sr-only">ฟิลด์ของ struct_message</legend>
        {FIELDS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={selected === f.id}
            aria-label={`${f.decl} เริ่มที่ offset ${f.offset} ขนาด ${f.size} ไบต์`}
            onClick={() => setSelected(f.id)}
            className={`grid min-h-12 content-center gap-1 rounded-[4px] border px-1 py-2 text-center font-mono text-xs transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:bg-tint ${
              f.id === "d" ? "col-span-1" : f.id === "pad" ? "col-span-3" : "col-span-4"
            } ${f.id === "pad" ? "border-dashed border-warn text-warn" : "border-hairline-strong bg-raised"}`}
          >
            {f.size === 32 ? (
              <>
                <span>{f.decl}</span>
                <span
                  className="grid grid-cols-4 gap-px text-ink-muted tabular-nums"
                  aria-hidden="true"
                >
                  {Array.from({ length: 32 }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the byte offset is its identity
                    <span key={i} className="rounded-[2px] bg-surface">
                      {i}
                    </span>
                  ))}
                </span>
              </>
            ) : (
              <>
                <span>{f.decl}</span>
                <span
                  className="flex justify-around text-ink-muted tabular-nums"
                  aria-hidden="true"
                >
                  {Array.from({ length: f.size }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the byte offset is its identity
                    <span key={i}>{f.offset + i}</span>
                  ))}
                </span>
              </>
            )}
          </button>
        ))}
      </fieldset>
      <Diagram
        height={76}
        title={`แถบ 44 ไบต์ตามสัดส่วนจริง ส่วนที่เลือกคือ ${field.decl} เริ่มที่ &myData + ${field.offset}`}
      >
        <Label x={4} y={16} anchor="start">
          &myData + {field.offset}
        </Label>
        {FIELDS.map((f) => (
          <rect
            key={f.id}
            x={x(f.offset)}
            y={28}
            width={(f.size / TOTAL) * 392}
            height={24}
            fill={f.id === selected ? paint.accent : f.id === "pad" ? "none" : paint.raised}
            stroke={f.id === "pad" ? paint.warn : paint.line}
            strokeDasharray={f.id === "pad" ? "4 4" : undefined}
          />
        ))}
        {[0, 32, 44].map((offset) => (
          <Label
            key={offset}
            x={x(offset)}
            y={72}
            anchor={offset === 0 ? "start" : offset === TOTAL ? "end" : "middle"}
            fill={paint.muted}
          >
            {offset}
          </Label>
        ))}
      </Diagram>
      <p className="font-mono text-sm tabular-nums">
        32 + 4 + 4 + 1 + <span className="text-warn">3</span> = {TOTAL}{" "}
        <span className="text-ink-muted">
          <Code>sizeof(struct_message)</Code>
        </span>
      </p>
    </Shell>
  );
}
