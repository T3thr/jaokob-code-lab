"use client";

import { useState } from "react";
import { Diagram, Label, paint, Shell, Stepper } from "./ui";

interface Step {
  code: string;
  main: number;
  callee?: { name: string; balance: number; amount: number };
  /** Which box this step wrote. */
  wrote: "main" | "callee" | null;
  /** On its way back to main, held in no variable yet. */
  returned?: number;
  noteTh: string;
}

const STEPS: Step[] = [
  {
    code: "int balance = 1000;",
    main: 1000,
    wrote: "main",
    noteTh: "ตอนนี้มีแค่เฟรมของ main() ข้างในมี balance = 1000",
  },
  {
    code: "deposit(balance, 500)",
    main: 1000,
    callee: { name: "deposit", balance: 1000, amount: 500 },
    wrote: "callee",
    noteTh: "เรียก deposit() เฟรมใหม่วางทับด้านบน พร้อมสำเนาของค่า 1000 และ 500 (pass by value)",
  },
  {
    code: "balance = balance + amount;",
    main: 1000,
    callee: { name: "deposit", balance: 1500, amount: 500 },
    wrote: "callee",
    noteTh: "balance ที่เปลี่ยนเป็น 1500 คือสำเนาใน deposit() ส่วน balance ของ main() ยังเป็น 1000",
  },
  {
    code: "return balance;",
    main: 1000,
    wrote: null,
    returned: 1500,
    noteTh: "deposit() จบแล้วเฟรมก็หายไปพร้อมสำเนา เหลือแค่ค่า 1500 ที่ส่งกลับมา ถ้าไม่มีใครรับ ค่านี้ก็หายไป",
  },
  {
    code: "balance = deposit(balance, 500);",
    main: 1500,
    wrote: "main",
    noteTh: "main() รับค่าที่คืนมาเก็บลง balance ของตัวเอง ยอดจึงเป็น 1500 จริง",
  },
  {
    code: "withdraw(balance, 300)",
    main: 1500,
    callee: { name: "withdraw", balance: 1500, amount: 300 },
    wrote: "callee",
    noteTh: "เรียก withdraw() ได้เฟรมใหม่บนสุดของกองเหมือนเดิม พร้อมสำเนาชุดใหม่",
  },
  {
    code: "balance = balance - amount;",
    main: 1500,
    callee: { name: "withdraw", balance: 1200, amount: 300 },
    wrote: "callee",
    noteTh: "ถอนแล้วสำเนาเหลือ 1200 ส่วน main() ยังไม่รู้เรื่อง",
  },
  {
    code: "balance = withdraw(balance, 300);",
    main: 1200,
    wrote: "main",
    noteTh: "withdraw() คืน 1200 แล้วเฟรมหายไป main() เก็บค่านั้นไว้ ยอดสุดท้ายคือ 1200",
  },
];

function Frame({
  y,
  name,
  vars,
  active,
  wrote,
}: {
  y: number;
  name: string;
  vars: [string, number][];
  active: boolean;
  wrote: boolean;
}) {
  return (
    <g>
      <rect
        x={4}
        y={y}
        width={392}
        height={80}
        rx={8}
        fill={active ? paint.tint : paint.raised}
        stroke={active ? paint.accent : paint.line}
      />
      <Label x={20} y={y + 24} anchor="start" fill={paint.ink}>
        {name}()
      </Label>
      {vars.map(([variable, value], i) => (
        <g key={variable}>
          <rect
            x={20 + i * 184}
            y={y + 36}
            width={176}
            height={32}
            rx={4}
            fill={paint.surface}
            stroke={wrote && i === 0 ? paint.high : paint.line}
          />
          <Label x={32 + i * 184} y={y + 57} anchor="start">
            {variable}
          </Label>
          <Label x={184 + i * 184} y={y + 57} anchor="end" fill={paint.ink}>
            {value}
          </Label>
        </g>
      ))}
    </g>
  );
}

export function CallStack() {
  const [at, setAt] = useState(0);
  const step = STEPS[at] as Step;
  const { callee } = step;
  return (
    <Shell
      title="กองเฟรมของตู้ ATM"
      taskTh="เดินทีละขั้น แล้วเทียบ balance สองตัว: ตัวจริงใน main() กับสำเนาในฟังก์ชันที่ main() เรียก"
      status={step.noteTh}
    >
      <p className="min-w-0 overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm whitespace-pre [font-variant-ligatures:none]">
        {step.code}
      </p>
      <Diagram
        height={184}
        title={`Call stack: main() มี balance ${step.main}${callee ? ` ด้านบนคือ ${callee.name}() มี balance ${callee.balance} และ amount ${callee.amount}` : step.returned ? ` ค่าที่คืนกลับมาคือ ${step.returned}` : ""}`}
      >
        {callee ? (
          <Frame
            y={4}
            name={callee.name}
            vars={[
              ["balance", callee.balance],
              ["amount", callee.amount],
            ]}
            active
            wrote={step.wrote === "callee"}
          />
        ) : (
          <>
            <rect
              x={4}
              y={4}
              width={392}
              height={80}
              rx={8}
              fill="none"
              stroke={paint.line}
              strokeDasharray="4 4"
            />
            <Label x={200} y={49} fill={step.returned ? paint.high : paint.muted}>
              {step.returned ? `return ${step.returned}` : "ว่าง: ยังไม่ได้เรียกฟังก์ชันไหน"}
            </Label>
          </>
        )}
        <Frame
          y={100}
          name="main"
          vars={[["balance", step.main]]}
          active={!callee}
          wrote={step.wrote === "main"}
        />
      </Diagram>
      <Stepper index={at} total={STEPS.length} onChange={setAt} />
    </Shell>
  );
}
