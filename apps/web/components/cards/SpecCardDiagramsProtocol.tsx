import {
  accent,
  accentInk,
  danger,
  deepest,
  type Diagram,
  ink,
  muted,
  pass,
  primary,
  raised,
  strong,
  warn,
} from "./SpecCardSvg";

/** Zero-defect audit matrix plus the 4/4/2 Professor Defense rubric strip. */
const DefenseZeroDefect = (
  <>
    {[
      ["ตรวจ", 8, "start"],
      ["กับดัก", 58, "start"],
      ["เกณฑ์ผ่าน", 232, "end"],
    ].map(([label, x, anchor]) => (
      <text key={String(label)} x={x} y={12} textAnchor={anchor as "start" | "end"} fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={17} y2={17} stroke={strong} />
    {[
      ["ขอบเขต", "buf ล้น / ขาด \\0", "fgets + '\\0'", pass],
      ["ล้น (UB)", "ตรวจหลัง a + b", "ตรวจก่อนบวก", warn],
      ["Heap", "รั่วตอน error", "free + NULL", danger],
      ["หลายไฟล์", "ซ้ำข้ามไฟล์", "#ifndef + static", accentInk],
    ].map(([area, trap, rule, color], row) => (
      <g key={area} fontSize={9}>
        <text x={8} y={32 + row * 15} fill={primary}>
          {area}
        </text>
        <text x={58} y={32 + row * 15} fill={ink}>
          {trap}
        </text>
        <text x={232} y={32 + row * 15} textAnchor="end" fill={color}>
          {rule}
        </text>
      </g>
    ))}
    <rect x={8} y={88} width={224} height={24} rx={4} fill={raised} stroke={strong} />
    <text x={120} y={104} textAnchor="middle" fontSize={10} fill={primary}>
      Why 4 · Edge 4 · Trace 2 · ≥ 8/10
    </text>
  </>
);

/** MQTT QoS 0/1/2 delivery guarantee table plus wildcard and CloudAMQP E2 baseline. */
const MqttQos = (
  <>
    {[
      ["QoS", 8, "start"],
      ["ขั้นตอน", 62, "start"],
      ["รับประกัน", 232, "end"],
    ].map(([label, x, anchor]) => (
      <text key={String(label)} x={x} y={12} textAnchor={anchor as "start" | "end"} fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={17} y2={17} stroke={strong} />
    {[
      ["QoS 0", "PUBLISH", "ส่งครั้งเดียว", muted],
      ["QoS 1", "PUB → ACK", "อย่างน้อย 1 ครั้ง", pass],
      ["QoS 2", "4-step", "พอดี 1 ครั้ง", accentInk],
    ].map(([qos, flow, rule, color], row) => (
      <g key={qos} fontSize={9}>
        <text x={8} y={35 + row * 19} fill={primary}>
          {qos}
        </text>
        <text x={62} y={35 + row * 19} fill={ink}>
          {flow}
        </text>
        <text x={232} y={35 + row * 19} textAnchor="end" fill={color}>
          {rule}
        </text>
      </g>
    ))}
    <rect x={8} y={88} width={224} height={24} rx={4} fill={raised} stroke={strong} />
    <text x={120} y={104} textAnchor="middle" fontSize={9} fill={primary}>
      + (1 ชั้น) · # (หลายชั้น) · 151/149 ms
    </text>
  </>
);

/** HTTP/REST safe and idempotent semantics table (RFC 9110). */
const HttpIdempotent = (
  <>
    {[
      ["เมธอด", 8, "start"],
      ["คุณสมบัติ", 62, "start"],
      ["หน้าที่", 232, "end"],
    ].map(([label, x, anchor]) => (
      <text key={String(label)} x={x} y={12} textAnchor={anchor as "start" | "end"} fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={17} y2={17} stroke={strong} />
    {[
      ["GET", "Safe + Idem", "อ่านอย่างเดียว", pass],
      ["PUT", "Idempotent", "เขียนทับ URI", accentInk],
      ["DELETE", "Idempotent", "ลบข้อมูลเดิม", warn],
      ["POST", "Non-Idem", "สร้าง/สั่งงาน", danger],
    ].map(([method, prop, role, color], row) => (
      <g key={method} fontSize={9}>
        <text x={8} y={32 + row * 15} fill={primary}>
          {method}
        </text>
        <text x={62} y={32 + row * 15} fill={ink}>
          {prop}
        </text>
        <text x={232} y={32 + row * 15} textAnchor="end" fill={color}>
          {role}
        </text>
      </g>
    ))}
    <rect x={8} y={88} width={224} height={24} rx={4} fill={raised} stroke={strong} />
    <text x={120} y={104} textAnchor="middle" fontSize={9} fill={primary}>
      ห้ามใช้ GET สั่ง GPIO · ใช้ POST/PUT
    </text>
  </>
);

/** ESP-NOW 87-byte IEEE 802.11 Action Frame breakdown (24 + 15 + 44 + 4 = 87 B). */
const EspNow87b = (
  <>
    {[
      { x: 8, w: 54, top: "Hdr", mid: "24 B", fill: raised, stroke: strong, text: ink },
      { x: 62, w: 40, top: "Vnd", mid: "15 B", fill: raised, stroke: strong, text: ink },
      { x: 102, w: 102, top: "Payload", mid: "44 B", fill: deepest, stroke: accent, text: accentInk },
      { x: 204, w: 28, top: "FCS", mid: "4 B", fill: raised, stroke: strong, text: muted },
    ].map((seg) => (
      <g key={seg.top}>
        <text x={seg.x + seg.w / 2} y={12} textAnchor="middle" fontSize={9} fill={muted}>
          {seg.top}
        </text>
        <rect x={seg.x} y={17} width={seg.w} height={22} fill={seg.fill} stroke={seg.stroke} />
        <text x={seg.x + seg.w / 2} y={31} textAnchor="middle" fontSize={9} fill={seg.text}>
          {seg.mid}
        </text>
      </g>
    ))}
    {[
      ["Action Frame", "24+15+44+4", "87 B", primary],
      ["ขีดจำกัด v1.0", "20 peers", "≤ 250 B", pass],
    ].map(([label, detail, val, color], row) => (
      <g key={label} fontSize={9}>
        <text x={8} y={58 + row * 18} fill={primary}>
          {label}
        </text>
        <text x={110} y={58 + row * 18} fill={ink}>
          {detail}
        </text>
        <text x={232} y={58 + row * 18} textAnchor="end" fill={color}>
          {val}
        </text>
      </g>
    ))}
    <rect x={8} y={88} width={224} height={24} rx={4} fill={raised} stroke={strong} />
    <text x={120} y={104} textAnchor="middle" fontSize={9} fill={primary}>
      Core 3.x: wifi_tx_info_t · esp_now_send
    </text>
  </>
);

/** MQTT port 1883 plaintext vs setInsecure() MITM risk vs verified TLS 1.3 port 8883. */
const Tls8883 = (
  <>
    {[
      ["พอร์ต", 8, "start"],
      ["ไคลเอนต์", 50, "start"],
      ["สถานะความปลอดภัย", 232, "end"],
    ].map(([label, x, anchor]) => (
      <text key={String(label)} x={x} y={12} textAnchor={anchor as "start" | "end"} fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={17} y2={17} stroke={strong} />
    {[
      ["1883", "WiFiClient", "Plaintext ดักฟังได้", danger],
      ["8883", "setInsecure", "ข้าม CA เสี่ยง MITM", warn],
      ["8883", "setCACert", "TLS 1.3 + NTP", pass],
    ].map(([port, client, status, color], row) => (
      <g key={`${port}-${client}`} fontSize={9}>
        <text x={8} y={35 + row * 19} fill={primary}>
          {port}
        </text>
        <text x={50} y={35 + row * 19} fill={ink}>
          {client}
        </text>
        <text x={232} y={35 + row * 19} textAnchor="end" fill={color}>
          {status}
        </text>
      </g>
    ))}
    <rect x={8} y={88} width={224} height={24} rx={4} fill={raised} stroke={strong} />
    <text x={120} y={104} textAnchor="middle" fontSize={9} fill={primary}>
      configTime() ก่อนต่อ · แยกคีย์ secrets.h
    </text>
  </>
);

/** Phase 3 card diagrams, keyed by id. */
export const PROTOCOL_DIAGRAMS: Record<string, Diagram> = {
  "CARD-DEFENSE-ZERO-DEFECT": {
    body: DefenseZeroDefect,
    spec: "Why 4 + Edge 4 + Trace 2 · ผ่าน ≥ 8/10",
    altTh: "ตารางตรวจปิดบั๊ก 4 ด้าน: ขอบเขตใช้ fgets และปิดสตริงด้วย \\0, การล้นของจำนวนเต็มต้องตรวจก่อนบวก, Heap ต้อง free และตั้งเป็น NULL ทุกเส้นทาง และหลายไฟล์ใช้ #ifndef กับ static พร้อมเกณฑ์สอบอธิบายกลับ Why 4, Edge 4 และ Trace 2 ผ่านที่ 8 จาก 10 ขึ้นไป",
  },
  "CARD-PROTO-MQTT-QOS": {
    body: MqttQos,
    spec: "QoS 0 151.2 ms · QoS 1 149.4 ms (E2)",
    altTh: "ตาราง MQTT QoS: QoS 0 ส่งด้วย PUBLISH ครั้งเดียว, QoS 1 ส่ง PUB แล้วรอ ACK ถึงอย่างน้อยหนึ่งครั้ง, QoS 2 แลก 4 ขั้นตอนถึงพอดีหนึ่งครั้ง พร้อม Wildcard ระดับเดียว + และหลายระดับ #",
  },
  "CARD-PROTO-HTTP-IDEMPOTENT": {
    body: HttpIdempotent,
    spec: "RFC 9110 · GET อ่านอย่างเดียว",
    altTh: "ตาราง HTTP REST: GET เป็น Safe และ Idempotent ใช้อ่านอย่างเดียว, PUT เป็น Idempotent ใช้เขียนทับ URI, DELETE เป็น Idempotent ใช้ลบข้อมูล และ POST เป็น Non-idempotent ใช้สร้างหรือสั่งงานฮาร์ดแวร์",
  },
  "CARD-PROTO-ESPNOW-87B": {
    body: EspNow87b,
    spec: "24 + 15 + 44 + 4 = 87 B · limit ≤ 250 B",
    altTh: "แผนภาพเฟรม ESP-NOW IEEE 802.11 Action Frame ขนาด 87 ไบต์ ประกอบด้วย MAC Header 24 ไบต์, Vendor Header 15 ไบต์, Payload struct_message 44 ไบต์ และ FCS 4 ไบต์ รองรับสูงสุด 250 ไบต์และ 20 peers บน Core 3.x",
  },
  "CARD-PROTO-TLS-8883": {
    body: Tls8883,
    spec: "TLS 1.3 · configTime() + setCACert()",
    altTh: "ตารางเทียบความปลอดภัย MQTT: พอร์ต 1883 ใช้ WiFiClient แบบ Plaintext ดักฟังได้, พอร์ต 8883 ที่เรียก setInsecure ข้ามการตรวจ CA เสี่ยง MITM, ส่วนพอร์ต 8883 ที่เรียก setCACert หลัง configTime ปลอดภัยด้วย TLS 1.3",
  },
};
