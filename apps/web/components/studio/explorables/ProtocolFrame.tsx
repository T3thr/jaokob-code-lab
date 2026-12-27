"use client";

import { useState } from "react";
import { Arrow, Choice, Diagram, Label, paint, Shell } from "./ui";

type Mode = "mqtt-tls" | "mqtt-plain" | "http-rest" | "esp-now" | "backoff";

interface ModeSpec {
  id: Mode;
  label: string;
  boxes: readonly [string, string, string, string];
  summary: string;
  tone: "pass" | "warn" | "accent";
  altTh: string;
  statusTh: string;
}

const MODES: readonly [ModeSpec, ...ModeSpec[]] = [
  {
    id: "mqtt-tls",
    label: "MQTT TLS 8883",
    boxes: ["TLS 8883", "CONNECT", "PUBLISH", "PUBACK"],
    summary: "Port 8883 · CA Verified · 149.4 ms",
    tone: "pass",
    altTh: "เฟรม MQTT over TLS พอร์ต 8883: TLS 8883 แล้ว CONNECT แล้ว PUBLISH แล้ว PUBACK ยืนยันใบรับรอง CA แล้ว",
    statusTh:
      "MQTT ผ่าน TLS 1.3 พอร์ต 8883 ใช้ WiFiClientSecure กับ setCACert() เพื่อเข้ารหัสข้อมูลและป้องกัน MITM ต้องตั้งเวลา NTP ด้วย configTime() ก่อนเชื่อมต่อ ค่ามัธยฐาน RTT จริงบน CloudAMQP LavinMQ คือ QoS 0 ที่ 151.2 ms และ QoS 1 ที่ 149.4 ms (E2)",
  },
  {
    id: "mqtt-plain",
    label: "MQTT Plain 1883",
    boxes: ["TCP 1883", "CONNECT", "PUBLISH", "NO ENC"],
    summary: "Port 1883 · Plaintext · ไม่เข้ารหัส",
    tone: "warn",
    altTh: "เฟรม MQTT แบบไม่เข้ารหัสพอร์ต 1883: TCP 1883 แล้ว CONNECT แล้ว PUBLISH แล้ว NO ENC ข้อมูลและรหัสผ่านส่งเป็นข้อความเปล่า",
    statusTh:
      "MQTT พอร์ต 1883 ใช้ WiFiClient ธรรมดา ไม่มีการเข้ารหัส ชื่อผู้ใช้ รหัสผ่าน และข้อมูลเซนเซอร์ถูกส่งเป็นข้อความเปล่า บนเครือข่ายมหาวิทยาลัยพอร์ต 1883 มักถูกบล็อกหรือหมดเวลา และไม่ควรใช้กับระบบจริงที่มีความลับ",
  },
  {
    id: "http-rest",
    label: "HTTP REST",
    boxes: ["POST/PUT", "URI /26", "HEADER", "200 OK"],
    summary: "GET อ่าน · PUT Idempotent · POST สั่ง",
    tone: "accent",
    altTh: "โครงสร้างคำขอ HTTP REST: POST หรือ PUT แล้ว URI /26 แล้ว HEADER แล้วตอบกลับ 200 OK",
    statusTh:
      "HTTP/1.1 แยกหน้าที่ตามความหมาย: GET เป็น Safe และ Idempotent ใช้สำหรับอ่านเท่านั้น ห้ามใช้ GET เปลี่ยนสถานะ GPIO ส่วน PUT และ DELETE เป็น Idempotent (เรียกซ้ำได้ผลเหมือนเดิม) และ POST ใช้สร้างทรัพยากรใหม่หรือสั่งงานฮาร์ดแวร์",
  },
  {
    id: "esp-now",
    label: "ESP-NOW 44 B",
    boxes: ["HDR 24B", "VND 15B", "DATA 44B", "FCS 4B"],
    summary: "Action Frame 87 B · limit ≤ 250 B",
    tone: "accent",
    altTh: "เฟรม ESP-NOW IEEE 802.11 Action Frame ขนาด 87 ไบต์: HDR 24 ไบต์ VND 15 ไบต์ DATA 44 ไบต์ และ FCS 4 ไบต์",
    statusTh:
      "ESP-NOW ส่งตรงระดับ Data-Link 2.4 GHz โดยไม่ต้องผ่านเราเตอร์ โครง struct_message ขนาด 44 B บน Xtensa 32-bit ถูกห่อด้วย MAC Header 24 B, Vendor Header 15 B และ FCS 4 B รวมเป็น Action Frame 87 B (ขีดจำกัด v1.0 สูงสุด 250 B) และใน Core 3.x ใช้ wifi_tx_info_t ใน OnDataSent",
  },
  {
    id: "backoff",
    label: "Backoff 1->8 s",
    boxes: ["1s <<0", "2s <<1", "4s <<2", "8s <<3"],
    summary: "1000UL << shift · เพดาน 8,000 ms",
    tone: "pass",
    altTh: "ช่วงเวลารอ Exponential Backoff: 1 วินาที เลื่อนบิต 0, 2 วินาที เลื่อนบิต 1, 4 วินาที เลื่อนบิต 2 และเพดาน 8 วินาที เลื่อนบิต 3",
    statusTh:
      "เมื่อการส่งข้อมูลไป Firebase หรือ Cloud ล้มเหลว การหน่วงแบบ Exponential Backoff ด้วยสูตร 1000UL << shift (จำกัด shift ไม่เกิน 3) จะเว้นช่วง 1,000 → 2,000 → 4,000 → 8,000 ms เพื่อไม่ถล่มเซิร์ฟเวอร์ตอนเครือข่ายกลับมา",
  },
];

const STROKE: Record<ModeSpec["tone"], string> = {
  pass: paint.pass,
  warn: paint.warn,
  accent: paint.accent,
};

/** Interactive protocol frame explorer for Stage 7 (MQTT TLS/Plain, HTTP REST, ESP-NOW 87 B, Backoff). */
export function ProtocolFrame() {
  const [mode, setMode] = useState<Mode>("mqtt-tls");
  const spec = MODES.find((item) => item.id === mode) ?? MODES[0];
  const color = STROKE[spec.tone];
  const gap = 12;
  const width = (392 - gap * 3) / 4;

  return (
    <Shell
      title="โครงสร้างเฟรมและการส่งข้อมูลเครือข่าย IoT"
      taskTh="สลับโพรโทคอลเพื่อดูลำดับเฟรม ความปลอดภัย และขีดจำกัดไบต์ที่อ้างอิงจาก LAB 1 ถึง LAB 7"
      status={spec.statusTh}
    >
      <Choice
        legend="เลือกโพรโทคอลหรือกลไกเครือข่าย"
        options={MODES.map(({ id, label }) => ({ value: id, label }))}
        value={mode}
        onChange={setMode}
      />
      <Diagram height={124} title={spec.altTh}>
        {spec.boxes.map((box, i) => {
          const left = 4 + i * (width + gap);
          const highlight = i === spec.boxes.length - 1;
          return (
            <g key={`${spec.id}-${box}`}>
              <rect
                x={left}
                y={18}
                width={width}
                height={48}
                rx={8}
                fill={paint.raised}
                stroke={highlight ? color : paint.line}
                strokeWidth={highlight ? 2 : 1}
              />
              <Label x={left + width / 2} y={47} fill={highlight ? color : paint.ink}>
                {box}
              </Label>
              {i > 0 && <Arrow x1={left - gap} x2={left} y={42} color={color} />}
            </g>
          );
        })}
        <rect x={4} y={82} width={392} height={30} rx={6} fill={paint.deepest} stroke={paint.line} />
        <Label x={200} y={102} fill={paint.soft}>
          {spec.summary}
        </Label>
      </Diagram>
    </Shell>
  );
}
