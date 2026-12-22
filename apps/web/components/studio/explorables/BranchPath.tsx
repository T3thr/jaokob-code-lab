"use client";

import { type ReactNode, useState } from "react";
import { Choice, Code, Diagram, Label, paint, Shell, Slider } from "./ui";

type Mode = "ladder" | "switch" | "assign" | "and";
interface Gate {
  test: string;
  /** null: the gate was never evaluated. */
  taken: boolean | null;
  out: string;
}

const GRADES = [
  { min: 80, grade: "A" },
  { min: 75, grade: "B+" },
  { min: 70, grade: "B" },
];
const MENU = ["Deposit", "Withdraw", "Balance"];

/** Conditions run down the left; the one that holds sends the flow to its output on the right. */
function Flow({ gates, otherwise, title }: { gates: Gate[]; otherwise: string; title: string }) {
  const fell = gates.every((gate) => gate.taken === false);
  const last = gates.length * 64 + 8;
  return (
    <Diagram height={last + 48} title={title}>
      {gates.map((gate, i) => {
        const y = 8 + i * 64;
        const color = gate.taken ? paint.accent : paint.line;
        const reached = gate.taken !== null;
        return (
          <g key={gate.test} opacity={reached ? 1 : 0.6}>
            <path
              d={`M20 ${y} H172 L188 ${y + 20} L172 ${y + 40} H20 L4 ${y + 20} Z`}
              fill={reached ? paint.raised : "none"}
              stroke={reached ? paint.accent : paint.line}
              strokeDasharray={reached ? undefined : "4 4"}
            />
            <Label x={96} y={y + 25} fill={reached ? paint.ink : paint.muted}>
              {gate.test}
            </Label>
            <path
              d={`M188 ${y + 20} H276 M270 ${y + 16} L276 ${y + 20} L270 ${y + 24}`}
              fill="none"
              stroke={color}
              strokeWidth={gate.taken ? 2 : 1}
            />
            <Label x={232} y={y + 12} fill={gate.taken ? paint.accent : paint.muted}>
              {gate.taken === null ? "ข้าม" : "จริง"}
            </Label>
            <rect
              x={280}
              y={y}
              width={116}
              height={40}
              rx={8}
              fill={gate.taken ? paint.tint : "none"}
              stroke={color}
              strokeWidth={gate.taken ? 2 : 1}
            />
            <Label x={338} y={y + 25} fill={gate.taken ? paint.ink : paint.muted}>
              {gate.out}
            </Label>
            <path
              d={`M96 ${y + 40} V${y + 64}`}
              stroke={gate.taken === false ? paint.accent : paint.line}
              strokeWidth={gate.taken === false ? 2 : 1}
            />
            <Label x={108} y={y + 57} anchor="start" fill={paint.muted}>
              เท็จ
            </Label>
          </g>
        );
      })}
      <rect
        x={4}
        y={last}
        width={184}
        height={40}
        rx={8}
        fill={fell ? paint.tint : "none"}
        stroke={fell ? paint.accent : paint.line}
        strokeWidth={fell ? 2 : 1}
      />
      <Label x={96} y={last + 25} fill={fell ? paint.ink : paint.muted}>
        {otherwise}
      </Label>
    </Diagram>
  );
}

export function BranchPath() {
  const [mode, setMode] = useState<Mode>("ladder");
  const [score, setScore] = useState(77);
  const [menu, setMenu] = useState(2);
  const [x, setX] = useState(0);
  const [assign, setAssign] = useState<"==" | "=">("=");
  const [and, setAnd] = useState<"&" | "&&">("&");
  const [pair, setPair] = useState<"2,1" | "6,3">("2,1");

  let gates: Gate[];
  let otherwise: string;
  let status: ReactNode;
  let controls: ReactNode;
  if (mode === "ladder") {
    const hit = GRADES.findIndex((g) => score >= g.min);
    gates = GRADES.map((g, i) => ({
      test: `score >= ${g.min}`,
      taken: hit !== -1 && i > hit ? null : i === hit,
      out: g.grade,
    }));
    otherwise = "else: ต่ำกว่า B";
    status =
      hit === -1
        ? `คะแนน ${score} ไม่ผ่านประตูไหนเลย จึงตกมาที่ else`
        : `คะแนน ${score} เข้าประตู score >= ${GRADES[hit]?.min} เป็นบานแรกที่จริง ได้ ${GRADES[hit]?.grade}${hit < 2 ? " โปรแกรมข้ามประตูที่เหลือไปเลย" : ""}`;
    controls = (
      <Slider
        label="คะแนน (score)"
        shown={`${score}`}
        value={score}
        max={100}
        onChange={setScore}
      />
    );
  } else if (mode === "switch") {
    gates = MENU.map((out, i) => ({ test: `case ${i + 1}:`, taken: menu === i + 1, out }));
    otherwise = "default: เมนูผิด";
    status = MENU[menu - 1]
      ? `switch (choice) เทียบค่า ${menu} แล้วกระโดดไป case ${menu} ทันที จบด้วย break จึงไม่ไหลลง case ถัดไป`
      : `ไม่มี case ${menu} โปรแกรมจึงไปที่ default`;
    controls = (
      <Choice
        legend="เลขเมนูตู้ ATM (choice)"
        options={[1, 2, 3, 9].map((value) => ({ value, label: `${value}` }))}
        value={menu}
        onChange={setMenu}
      />
    );
  } else if (mode === "assign") {
    // An assignment is an expression whose value is what it stored: 5, so always true.
    const taken = assign === "=" ? true : x === 5;
    gates = [{ test: `x ${assign} 5`, taken, out: "ทำใน if" }];
    otherwise = "else";
    status =
      assign === "=" ? (
        <>
          <span className="text-warn">กับดัก:</span> <Code>x = 5</Code> ยัด 5 ทับค่าเดิม ({x})
          แล้วทั้งนิพจน์มีค่า 5 ซึ่งไม่ใช่ 0 เงื่อนไขจึงจริงเสมอ หลังบรรทัดนี้ x เท่ากับ 5
        </>
      ) : (
        <>
          <Code>x == 5</Code> แค่ถามว่าเท่ากันไหม ได้ {taken ? "1 (จริง)" : "0 (เท็จ)"} และ x ยังเป็น {x}{" "}
          เหมือนเดิม
        </>
      );
    controls = (
      <div className="flex flex-wrap gap-4">
        <Choice
          legend="ตัวดำเนินการ"
          options={[
            { value: "=", label: "=" },
            { value: "==", label: "==" },
          ]}
          value={assign}
          onChange={setAssign}
        />
        <Choice
          legend="ค่า x ก่อนตรวจ"
          options={[
            { value: 0, label: "0" },
            { value: 5, label: "5" },
          ]}
          value={x}
          onChange={setX}
        />
      </div>
    );
  } else {
    const [a, b] = pair === "2,1" ? [2, 1] : [6, 3];
    const value = and === "&" ? a & b : a && b ? 1 : 0;
    gates = [{ test: `${a} ${and} ${b}`, taken: value !== 0, out: "ทำใน if" }];
    otherwise = "else";
    status =
      and === "&" ? (
        <>
          <Code>
            {a} & {b}
          </Code>{" "}
          เทียบทีละบิต:{" "}
          <Code>
            {a.toString(2).padStart(4, "0")} & {b.toString(2).padStart(4, "0")} ={" "}
            {value.toString(2).padStart(4, "0")}
          </Code>{" "}
          {value === 0 ? (
            <span className="text-warn">ได้ 0 คือเท็จ ทั้งที่สองฝั่งไม่ใช่ 0</span>
          ) : (
            `ได้ ${value} จึงเป็นจริง แต่ที่ถูกก็เพราะบิตบังเอิญตรงกัน`
          )}
        </>
      ) : (
        <>
          <Code>
            {a} && {b}
          </Code>{" "}
          ถามว่าทั้งสองฝั่งไม่ใช่ 0 ใช่ไหม ได้ 1 (จริง) ถ้าฝั่งซ้ายเป็น 0 จะไม่แตะฝั่งขวาเลย
        </>
      );
    controls = (
      <div className="flex flex-wrap gap-4">
        <Choice
          legend="ตัวดำเนินการ"
          options={[
            { value: "&", label: "&" },
            { value: "&&", label: "&&" },
          ]}
          value={and}
          onChange={setAnd}
        />
        <Choice
          legend="ค่าสองฝั่ง"
          options={[
            { value: "2,1", label: "2 กับ 1" },
            { value: "6,3", label: "6 กับ 3" },
          ]}
          value={pair}
          onChange={setPair}
        />
      </div>
    );
  }
  const taken = gates.find((gate) => gate.taken);

  return (
    <Shell
      title="เส้นทางของเงื่อนไข"
      taskTh="เปลี่ยนค่าแล้วตามเส้นหนาไปว่าโปรแกรมเลี้ยวเข้าทางไหน"
      status={status}
    >
      <Choice<Mode>
        legend="เรื่องที่อยากลอง"
        options={[
          { value: "ladder", label: "if / else if" },
          { value: "switch", label: "switch" },
          { value: "assign", label: "= กับ ==" },
          { value: "and", label: "& กับ &&" },
        ]}
        value={mode}
        onChange={setMode}
      />
      {controls}
      <Flow
        gates={gates}
        otherwise={otherwise}
        title={`ผังเงื่อนไข ทางที่โปรแกรมเลือกคือ ${taken ? `${taken.test} ไปที่ ${taken.out}` : otherwise}`}
      />
    </Shell>
  );
}
