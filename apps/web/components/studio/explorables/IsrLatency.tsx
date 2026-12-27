"use client";

import { useState } from "react";
import { Choice, control, Diagram, Label, paint, Shell } from "./ui";

const DURATIONS = [12, 120, 1200] as const;
const BUDGETS = [500, 1000, 2000] as const;

/** Interactive ISR latency timeline explorer replacing static Preview ("isr-latency"). */
export function IsrLatency() {
  const [isrUs, setIsrUs] = useState<number>(12);
  const [budgetUs, setBudgetUs] = useState<number>(500);
  const [isVolatile, setIsVolatile] = useState(true);
  const [inIram, setInIram] = useState(true);

  const entryLatencyUs = inIram ? 2 : 180;
  const totalUs = entryLatencyUs + isrUs;
  const overrun = totalUs > budgetUs;
  const scaleMax = Math.max(budgetUs * 1.25, totalUs * 1.15, 600);
  const toX = (us: number) => 28 + Math.min(340, Math.round((us / scaleMax) * 340));
  const edgeX = toX(0);
  const entryEndX = Math.max(edgeX + 10, toX(entryLatencyUs));
  const isrEndX = Math.max(entryEndX + 16, toX(totalUs));
  const budgetX = toX(budgetUs);

  const issues: string[] = [];
  if (overrun) issues.push(`เวลารวม ${totalUs} µs เกินงบคาบงาน ${budgetUs} µs เสี่ยง Watchdog หรือพลาดขอบถัดไป`);
  if (!inIram) issues.push("ไม่มี IRAM_ATTR ต้องรอดึงโค้ดจาก Flash ทำให้ latency พุ่งและอาจแครชช่วง Flash write");
  if (!isVolatile) issues.push("ไม่มี volatile คอมไพเลอร์อาจแคชค่า flag ในรีจิสเตอร์จน loop() ไม่เห็นการเปลี่ยนแปลง");

  const volatileCaveat = "หมายเหตุ: volatile กันคอมไพเลอร์แคชค่าในรีจิสเตอร์เท่านั้น แต่ไม่กัน race condition ของข้อมูลหลายไบต์ (ต้องใช้ critical section หรือ atomic)";
  const statusTh =
    issues.length === 0
      ? `ปลอดภัย: ขอบสัญญาณเข้า ISR ภายใน ${entryLatencyUs} µs ทำงาน ${isrUs} µs รวม ${totalUs} µs (อยู่ในงบ ${budgetUs} µs) และ loop() เห็นค่า flag สดผ่าน volatile · ${volatileCaveat}`
      : `${issues.join(" · ")} · ${volatileCaveat}`;

  return (
    <Shell
      title="งบเวลาและควอนตัมของ ISR (Interrupt Latency)"
      taskTh="ปรับความยาวงานใน ISR งบรอบเวลา และสวิตช์ volatile / IRAM_ATTR เพื่อดูผลต่อความหน่วงและ loop()"
      status={statusTh}
    >
      <div className="grid gap-3 @md:grid-cols-2">
        <Choice
          legend="เวลาทำงานใน ISR"
          options={DURATIONS.map((v) => ({ value: v, label: `${v} µs` }))}
          value={isrUs}
          onChange={setIsrUs}
        />
        <Choice
          legend="งบเวลารอบงาน (tick budget)"
          options={BUDGETS.map((v) => ({ value: v, label: `${v} µs` }))}
          value={budgetUs}
          onChange={setBudgetUs}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={isVolatile}
          onClick={() => setIsVolatile((v) => !v)}
          className={control}
        >
          {isVolatile ? "volatile: เปิดอยู่" : "volatile: ปิด (เสี่ยง stale)"}
        </button>
        <button
          type="button"
          aria-pressed={inIram}
          onClick={() => setInIram((v) => !v)}
          className={control}
        >
          {inIram ? "IRAM_ATTR: เปิดอยู่" : "IRAM_ATTR: ปิด (Flash miss)"}
        </button>
      </div>
      <Diagram
        height={156}
        title={`เส้นเวลา ISR: latency ${entryLatencyUs} µs, ทำงาน ${isrUs} µs, งบ ${budgetUs} µs`}
      >
        <line x1={28} y1={72} x2={376} y2={72} stroke={paint.line} strokeWidth={1.5} />
        <line x1={budgetX} y1={24} x2={budgetX} y2={80} stroke={overrun ? paint.error : paint.pass} strokeWidth={2} strokeDasharray="4 3" />
        <Label x={Math.min(340, Math.max(82, budgetX))} y={18} fill={overrun ? paint.error : paint.pass}>
          {`budget ${budgetUs}µs`}
        </Label>
        <rect
          x={edgeX}
          y={44}
          width={Math.max(8, entryEndX - edgeX)}
          height={28}
          rx={4}
          fill={inIram ? paint.raised : paint.warn}
          stroke={inIram ? paint.accent : paint.warn}
        />
        <rect
          x={entryEndX}
          y={44}
          width={Math.max(12, isrEndX - entryEndX)}
          height={28}
          rx={4}
          fill={overrun ? paint.error : paint.accent}
        />
        <Label x={200} y={96} fill={paint.ink}>
          {`latency ${entryLatencyUs}µs + ISR ${isrUs}µs = ${totalUs}µs`}
        </Label>
        <rect
          x={28}
          y={114}
          width={344}
          height={32}
          rx={6}
          fill={paint.deepest}
          stroke={isVolatile ? paint.pass : paint.warn}
          strokeWidth={1.5}
        />
        <Label x={200} y={135} fill={isVolatile ? paint.pass : paint.warn}>
          {isVolatile ? "loop(): อ่าน flag สดจาก RAM" : "loop(): อาจอ่านค่าเก่าที่แคชไว้"}
        </Label>
      </Diagram>
    </Shell>
  );
}
