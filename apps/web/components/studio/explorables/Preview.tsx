"use client";

import { Arrow, Diagram, Label, paint, Shell } from "./ui";

const PREVIEWS = {
  "isr-latency": {
    title: "จากขอบสัญญาณถึง ISR",
    noteTh: "เมื่อขาเปลี่ยนระดับ ชิปต้องพักงานใน loop() ก่อนจึงเข้า ISR ได้ ช่วงรอสั้น ๆ นี้คือ latency",
    boxes: ["ขอบขา", "พัก", "ISR", "loop()"],
  },
  "protocol-frame": {
    title: "เฟรม I²C หนึ่งไบต์",
    noteTh: "ผู้ส่งเริ่มด้วย START แล้วเรียกแอดเดรส ฝั่งรับตอบ ACK ก่อนรับข้อมูล ปิดท้ายด้วย STOP",
    boxes: ["START", "ADDR", "ACK", "DATA", "ACK", "STOP"],
  },
};

/** Stage 4+ kinds have no widget yet: a still diagram that says so, never an empty box. */
export function Preview({ kind }: { kind: keyof typeof PREVIEWS }) {
  const { title, noteTh, boxes } = PREVIEWS[kind];
  const gap = 12;
  const width = (392 - gap * (boxes.length - 1)) / boxes.length;
  return (
    <Shell title={title} taskTh="ผังย่อของเรื่องนี้ ส่วนแบบกดเล่นได้ยังไม่เปิดให้ลอง" status={noteTh}>
      <Diagram height={64} title={`${title}: ${boxes.join(" แล้ว ")}`}>
        {boxes.map((box, i) => {
          const left = 4 + i * (width + gap);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: ACK appears twice; the slot is the identity
            <g key={i}>
              <rect
                x={left}
                y={12}
                width={width}
                height={40}
                rx={8}
                fill={paint.raised}
                stroke={paint.line}
              />
              <Label x={left + width / 2} y={37} fill={paint.ink}>
                {box}
              </Label>
              {i > 0 && <Arrow x1={left - gap} x2={left} y={32} color={paint.accent} />}
            </g>
          );
        })}
      </Diagram>
    </Shell>
  );
}
