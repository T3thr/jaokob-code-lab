"use client";

import { useState } from "react";
import { Choice, Code, control, Diagram, Label, paint, Shell, Slider } from "./ui";

const SPAN = 4000;
const TAP = 300;
/** SOS_PATTERN[] of the lesson, up to the 4 s this window shows: even entries are LED on. */
const SOS = [200, 200, 200, 200, 200, 600, 600, 200, 600, 200, 600, 600];
const x = (ms: number) => 8 + (Math.min(ms, SPAN) / SPAN) * 384;
const LONG_ON = [{ from: 0, to: 2000 }];
const SOS_ON = SOS.flatMap((length, i) => {
  const from = SOS.slice(0, i).reduce((sum, ms) => sum + ms, 0);
  return i % 2 === 0 ? [{ from, to: from + length }] : [];
});

/** 150 ms before millis() wraps, the worked example of the lesson. */
const NEAR_WRAP = 4294967146;
const group = (value: number) => value.toLocaleString("en-US");

function Lane({
  name,
  on,
  reads,
  tapAt,
  seen,
  title,
}: {
  name: string;
  on: { from: number; to: number }[];
  /** Times loop() reads the button. */
  reads: number[];
  tapAt: number;
  seen: boolean;
  title: string;
}) {
  const color = seen ? paint.pass : paint.error;
  return (
    <Diagram height={184} title={title}>
      <Label x={8} y={16} anchor="start" fill={paint.ink}>
        {name}
      </Label>
      <rect
        x={x(tapAt)}
        y={28}
        width={x(tapAt + TAP) - x(tapAt)}
        height={104}
        fill={paint.tint}
        stroke={color}
        strokeDasharray={seen ? undefined : "4 4"}
      />
      <Label x={8} y={44} anchor="start" fill={paint.muted}>
        LED1
      </Label>
      <path d={`M8 72 H392`} stroke={paint.low} strokeWidth={2} />
      {on.map((slot) => (
        <rect
          key={slot.from}
          x={x(slot.from)}
          y={52}
          width={x(slot.to) - x(slot.from)}
          height={20}
          fill={paint.high}
        />
      ))}
      <Label x={8} y={100} anchor="start" fill={paint.muted}>
        อ่านปุ่ม
      </Label>
      <path d="M8 128 H392" stroke={paint.line} />
      <path
        d={reads.map((ms) => `M${x(ms)} 112 V128`).join(" ")}
        stroke={paint.accent}
        strokeWidth={reads.length > 4 ? 1 : 3}
      />
      <Label x={Math.min(340, Math.max(60, x(tapAt + TAP / 2)))} y={150} fill={color}>
        {seen ? "เห็นการกด" : "การกดหาย"}
      </Label>
      {[0, 1000, 2000, 3000, 4000].map((ms) => (
        <Label
          key={ms}
          x={x(ms)}
          y={176}
          anchor={ms === 0 ? "start" : ms === SPAN ? "end" : "middle"}
          fill={paint.muted}
        >
          {ms}
        </Label>
      ))}
    </Diagram>
  );
}

/** delay(2000) against a millis() state machine, given the same 0.3 s tap. */
export function FsmTimeline() {
  const [tapAt, setTapAt] = useState(1000);
  const [rollover, setRollover] = useState(false);
  const [elapsed, setElapsed] = useState(10);
  // The blocking loop reads the button once, after both delay(2000) calls.
  const blockingSees = tapAt + TAP >= SPAN;

  const base = rollover ? NEAR_WRAP : 0;
  const now = (base + elapsed) >>> 0;
  const nextAt = (base + 200) >>> 0;
  const signed = (now - nextAt) | 0;
  const naive = now >= nextAt;
  const safe = signed >= 0;

  return (
    <Shell
      title="ยืนรอกับดูนาฬิกา"
      taskTh="เลื่อนเวลาที่กดปุ่ม 0.3 วินาที แล้วเทียบว่าโค้ดแบบไหนเห็นการกด"
      status={
        blockingSees
          ? `กดที่ ${tapAt} ms ตรงกับจังหวะที่ delay() เพิ่งจบพอดี แบบบล็อกจึงเห็น แต่เป็นเรื่องบังเอิญ ส่วน millis() เห็นทุกครั้ง`
          : `กดที่ ${tapAt} ถึง ${tapAt + TAP} ms โค้ดแบบบล็อกยืนรออยู่ใน delay(2000) การกดจึงหายไป ส่วน millis() วนอ่านทุกราว 10 ms เห็นการกดนี้ราว 30 รอบ`
      }
    >
      <Slider
        label="เวลาที่เริ่มกด BTN1"
        shown={`${tapAt} ms`}
        value={tapAt}
        max={3900}
        step={100}
        onChange={setTapAt}
      />
      <div className="grid min-w-0 grid-cols-1 gap-4 @2xl:grid-cols-2">
        <Lane
          name="delay(2000)"
          on={LONG_ON}
          reads={[SPAN]}
          tapAt={tapAt}
          seen={blockingSees}
          title={`แบบบล็อก อ่านปุ่มครั้งเดียวที่ 4000 มิลลิวินาที ${blockingSees ? "เห็น" : "พลาด"}การกดที่ ${tapAt} มิลลิวินาที`}
        />
        <Lane
          name="millis() + SOS FSM"
          on={SOS_ON}
          reads={Array.from({ length: 41 }, (_, i) => i * 100)}
          tapAt={tapAt}
          seen
          title={`แบบไม่บล็อก ไฟเล่นรหัส SOS และอ่านปุ่มตลอดเวลา จึงเห็นการกดที่ ${tapAt} มิลลิวินาที`}
        />
      </div>
      <div className="grid gap-3 border-t border-hairline pt-4">
        <p className="text-sm leading-6 text-ink-secondary">
          <Code>millis()</Code> วนกลับเป็น 0 ทุก 2³² ms (ราว 49.7 วัน) เงื่อนไขแบบไหนยังตอบถูก
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <button
            type="button"
            aria-pressed={rollover}
            onClick={() => setRollover(!rollover)}
            className={control}
          >
            ใกล้จุดวนรอบ 2³²
          </button>
          <Choice
            legend="ผ่านไปแล้ว (นัดไว้ที่ 200 ms)"
            options={[
              { value: 10, label: "10 ms" },
              { value: 200, label: "200 ms" },
            ]}
            value={elapsed}
            onChange={setElapsed}
          />
        </div>
        <dl
          className="grid gap-2 font-mono text-sm tabular-nums [font-variant-ligatures:none]"
          aria-live="polite"
        >
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-ink-muted">now, nextAt</dt>
            <dd>
              {group(now)}, {group(nextAt)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-ink-muted">now &gt;= nextAt</dt>
            <dd className={naive === safe ? "" : "text-danger"}>
              {naive ? "จริง" : "เท็จ"}
              {naive !== safe && " (ผิด: ยังไม่ถึงนัด)"}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-ink-muted">(long)(now - nextAt) &gt;= 0</dt>
            <dd className="text-pass">
              {signed} {safe ? "จริง" : "เท็จ"} (ถูก)
            </dd>
          </div>
        </dl>
      </div>
    </Shell>
  );
}
