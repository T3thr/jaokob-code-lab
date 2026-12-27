"use client";

import { useState } from "react";
import { Choice, control, Diagram, Label, paint, Shell } from "./ui";

type LinkageMode = "extern" | "static" | "duplicate";

/** Interactive multi-file .h include guard, static vs extern, and ODR linker simulator ("multifile-linker"). */
export function MultifileLinker() {
  const [guardOn, setGuardOn] = useState(true);
  const [linkage, setLinkage] = useState<LinkageMode>("extern");

  const hasError = !guardOn || linkage === "duplicate";
  const symCode = !guardOn
    ? "ERR redef"
    : linkage === "duplicate"
      ? "ERR ODR x2"
      : linkage === "static"
        ? "t local"
        : "D + U OK";

  const statusTh = !guardOn
    ? "คอมไพล์พัง (redefinition): ไม่ใส่ #ifndef include guard ทำให้ sensor.h ถูกแปะซ้ำสองรอบในไฟล์เดียว"
    : linkage === "duplicate"
      ? "Linker พัง (duplicate symbol / ODR): นิยามตัวแปร global int count ซ้ำทั้งใน main.c และ sensor.c ต้องใช้ extern ใน .h และนิยามจริงเพียงไฟล์เดียว"
      : linkage === "static"
        ? "ผ่าน (internal linkage): static int count มองเห็นได้เฉพาะใน sensor.c จึงไม่ชนกับชื่อเดียวกันใน main.c"
        : "ผ่าน (external linkage): main.c อ้างอิงสัญลักษณ์ U (ยังไม่นิยามในไฟล์นี้) และ Linker จับคู่กับ D (นิยามแล้ว) ใน sensor.c ได้อย่างสมบูรณ์";

  const stroke = hasError ? paint.error : paint.pass;

  return (
    <Shell
      title="จำลอง Include Guard, static vs extern และ Linker"
      taskTh="เปิด/ปิด #ifndef guard และสลับชนิด linkage เพื่อดูตารางสัญลักษณ์ที่ Linker เห็น"
      status={statusTh}
    >
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={guardOn}
          onClick={() => setGuardOn((g) => !g)}
          className={control}
        >
          {guardOn ? "#ifndef guard: เปิดอยู่" : "#ifndef guard: ปิด (ซ้ำ)"}
        </button>
      </div>
      <Choice
        legend="การประกาศสัญลักษณ์ count"
        options={[
          { value: "extern", label: "extern int count" },
          { value: "static", label: "static int count" },
          { value: "duplicate", label: "duplicate (ODR)" },
        ]}
        value={linkage}
        onChange={setLinkage}
      />
      <Diagram
        height={180}
        title={`Linker Symbol Table: guard ${guardOn ? "เปิด" : "ปิด"}, linkage ${linkage}, ผล ${symCode}`}
      >
        {[
          { x: 10, label: "main.c", sub: linkage === "extern" ? "U count" : "D count" },
          { x: 141, label: "sensor.h", sub: guardOn ? "#ifndef OK" : "No guard" },
          { x: 272, label: "sensor.c", sub: linkage === "static" ? "d local" : "D count" },
        ].map((box) => (
          <g key={box.label}>
            <rect
              x={box.x}
              y={14}
              width={118}
              height={54}
              rx={8}
              fill={paint.raised}
              stroke={box.label === "sensor.h" && !guardOn ? paint.error : paint.line}
              strokeWidth={1.5}
            />
            <Label x={box.x + 59} y={36} fill={paint.ink}>
              {box.label}
            </Label>
            <Label x={box.x + 59} y={56} fill={box.label === "sensor.h" && !guardOn ? paint.error : paint.muted}>
              {box.sub}
            </Label>
          </g>
        ))}

        <line x1={69} y1={68} x2={160} y2={106} stroke={stroke} strokeWidth={1.5} />
        <line x1={331} y1={68} x2={240} y2={106} stroke={stroke} strokeWidth={1.5} />

        <rect
          x={40}
          y={106}
          width={320}
          height={58}
          rx={8}
          fill={paint.deepest}
          stroke={stroke}
          strokeWidth={2}
        />
        <Label x={200} y={130} fill={paint.ink}>
          Linker Symbol Table
        </Label>
        <Label x={200} y={152} fill={stroke}>
          {`count → ${symCode}`}
        </Label>
      </Diagram>
    </Shell>
  );
}
