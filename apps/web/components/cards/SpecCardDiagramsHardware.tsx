import {
  accent,
  accentInk,
  Cells,
  danger,
  deepest,
  type Diagram,
  high,
  ink,
  muted,
  pass,
  primary,
  raised,
  strong,
  Tip,
  warn,
} from "./SpecCardSvg";

/** handler holds the address of one of three functions with the same signature. */
const PtrCallback = (
  <>
    <text x={8} y={16} fontSize={10} fill={primary}>
      void (*handler)(int);
    </text>
    <rect x={8} y={44} width={84} height={36} rx={6} fill={raised} stroke={accent} />
    <text x={50} y={58} textAnchor="middle" fontSize={10} fill={ink}>
      handler
    </text>
    <text x={50} y={73} textAnchor="middle" fontSize={9} fill={muted}>
      4 ไบต์
    </text>
    {["printLine", "onChange", "NULL"].map((name, row) => (
      <g key={name}>
        <rect
          x={144}
          y={26 + row * 26}
          width={88}
          height={20}
          rx={4}
          fill={row === 1 ? raised : "none"}
          stroke={row === 1 ? accent : strong}
          strokeDasharray={name === "NULL" ? "3 2" : undefined}
        />
        <text x={188} y={40 + row * 26} textAnchor="middle" fontSize={10} fill={row === 1 ? primary : muted}>
          {name === "NULL" ? name : `${name}()`}
        </text>
      </g>
    ))}
    <path d="M92 62 H139" stroke={accent} strokeWidth={1.5} />
    <Tip x={143} y={62} color={accent} />
    <text x={8} y={112} fontSize={10} fill={pass}>
      if (handler != NULL) handler(2);
    </text>
  </>
);

/** OUTPUTS[] rows are the four Bench Tier 1 LEDs; each row is 1 + 3 + 4 + 1 + 3 = 12 bytes. */
const StructTable = (
  <>
    {[
      ["i", 14],
      ["pin", 52],
      ["name", 112],
      ["on", 176],
    ].map(([label, x]) => (
      <text key={label} x={x} y={12} textAnchor="middle" fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    {[
      ["26", '"LED2"', "true"],
      ["27", '"LED3"', "false"],
      ["25", '"LED4"', "false"],
      ["33", '"LED5"', "false"],
    ].map(([pin, name, on], row) => (
      <g key={pin} fontSize={10}>
        <text x={14} y={31 + row * 20} textAnchor="middle" fill={muted}>
          {row}
        </text>
        <rect x={28} y={18 + row * 20} width={176} height={18} fill={row === 0 ? raised : "none"} stroke={strong} />
        <text x={52} y={31 + row * 20} textAnchor="middle" fill={primary}>
          {pin}
        </text>
        <text x={112} y={31 + row * 20} textAnchor="middle" fill={ink}>
          {name}
        </text>
        <text x={176} y={31 + row * 20} textAnchor="middle" fill={on === "true" ? high : muted}>
          {on}
        </text>
      </g>
    ))}
    <path d="M208 18 H212 V96 H208" stroke={muted} fill="none" />
    <text x={216} y={60} fontSize={9} fill={muted}>
      48 B
    </text>
    <text x={8} y={114} fontSize={9} fill={ink}>
      sizeof(OUTPUTS) / sizeof(OUTPUTS[0]) = 4
    </text>
  </>
);

/** A 44-byte packet passes the length gate; a 48-byte one is dropped before memcpy. */
const SafeCopy = (
  <>
    <text x={8} y={14} fontSize={10} fill={muted}>
      แพ็กเก็ตที่รับมา
    </text>
    <text x={232} y={14} textAnchor="end" fontSize={10} fill={muted}>
      myData 44 B
    </text>
    {[
      { y: 22, width: 66, len: "len = 44", ok: true },
      { y: 58, width: 72, len: "len = 48", ok: false },
    ].map((packet) => (
      <g key={packet.len}>
        <rect x={8} y={packet.y} width={packet.width} height={24} rx={4} fill={raised} stroke={packet.ok ? strong : danger} />
        <text x={41} y={packet.y + 16} textAnchor="middle" fontSize={10} fill={primary}>
          {packet.len}
        </text>
        <path d={`M${8 + packet.width} ${packet.y + 12} H${packet.ok ? 161 : 104}`} stroke={packet.ok ? pass : danger} strokeWidth={1.5} />
      </g>
    ))}
    <Tip x={165} y={34} color={pass} />
    <rect x={166} y={22} width={66} height={24} rx={4} fill="none" stroke={pass} />
    <text x={199} y={38} textAnchor="middle" fontSize={10} fill={pass}>
      memcpy
    </text>
    <path d="M100 66 L108 74 M108 66 L100 74" stroke={danger} strokeWidth={1.5} />
    <text x={116} y={74} fontSize={10} fill={danger}>
      ทิ้งทั้งแพ็กเก็ต
    </text>
    <text x={8} y={110} fontSize={10} fill={primary}>
      if (len == sizeof(myData)) memcpy(…);
    </text>
  </>
);

/** ISR writes the flag in RAM, loop() reads the same byte; a cached register copy would go stale. */
const IsrVolatile = (
  <>
    {[
      { x: 8, label: "ISR" },
      { x: 176, label: "loop()" },
    ].map((box) => (
      <g key={box.label}>
        <rect x={box.x} y={16} width={56} height={32} rx={6} fill={raised} stroke={strong} />
        <text x={box.x + 28} y={36} textAnchor="middle" fontSize={11} fill={primary}>
          {box.label}
        </text>
      </g>
    ))}
    <rect x={92} y={16} width={56} height={32} rx={6} fill="none" stroke={accent} strokeWidth={1.5} />
    <text x={120} y={30} textAnchor="middle" fontSize={9} fill={muted}>
      RAM
    </text>
    <text x={120} y={42} textAnchor="middle" fontSize={9} fill={accentInk}>
      pressed
    </text>
    <path d="M64 32 H88 M148 32 H172" stroke={accent} strokeWidth={1.5} />
    <Tip x={92} y={32} color={accent} />
    <Tip x={176} y={32} color={accent} />
    <text x={8} y={68} fontSize={10} fill={pass}>
      volatile = อ่าน RAM ใหม่ทุกครั้ง
    </text>
    <text x={8} y={92} fontSize={10} fill={danger}>
      count++ ยังแทรกกลางได้:
    </text>
    {["อ่าน", "บวก 1", "เขียน"].map((label, i) => (
      <g key={label}>
        <rect x={8 + i * 60} y={98} width={48} height={16} rx={4} fill="none" stroke={warn} />
        <text x={32 + i * 60} y={110} textAnchor="middle" fontSize={9} fill={warn}>
          {label}
        </text>
      </g>
    ))}
  </>
);

/** Flash code needs its cache, IRAM code does not: only the second still runs during a flash write. */
const IsrIram = (
  <>
    <text x={8} y={16} fontSize={10} fill={primary}>
      void IRAM_ATTR onPress() {"{ … }"}
    </text>
    {[
      { x: 8, name: "แฟลช + แคช", state: "หยุดตอนเขียนแฟลช", ok: false },
      { x: 128, name: "IRAM ในชิป", state: "ทำงานได้เสมอ", ok: true },
    ].map((bank) => (
      <g key={bank.name} textAnchor="middle">
        <rect x={bank.x} y={26} width={104} height={38} rx={6} fill={bank.ok ? raised : "none"} stroke={bank.ok ? pass : strong} strokeDasharray={bank.ok ? undefined : "3 2"} />
        <text x={bank.x + 52} y={42} fontSize={10} fill={primary}>
          {bank.name}
        </text>
        <text x={bank.x + 52} y={56} fontSize={9} fill={bank.ok ? pass : muted}>
          {bank.state}
        </text>
      </g>
    ))}
    <text x={8} y={84} fontSize={10} fill={pass}>
      ทำได้: millis() ตั้งธง volatile
    </text>
    <text x={8} y={100} fontSize={10} fill={danger}>
      ห้าม: delay() Serial.print()
    </text>
    <text x={44} y={114} fontSize={10} fill={danger}>
      malloc()
    </text>
  </>
);

/** Collector voltage at turn-off on a 5 V coil: a spike without the diode, 5.7 V with it. */
const FlybackDiode = (
  <>
    <path d="M36 14 V30 M36 74 V90" stroke={ink} strokeWidth={1.5} />
    <path d="M36 30 q14 5.5 0 11 q14 5.5 0 11 q14 5.5 0 11 q14 5.5 0 11" fill="none" stroke={ink} strokeWidth={1.5} />
    <path d="M36 22 H76 V42 M76 60 V82 H36" fill="none" stroke={pass} strokeWidth={1.5} />
    <path d="M68 60 H84 L76 44 Z" fill={pass} />
    <path d="M68 43 H84" stroke={pass} strokeWidth={2} />
    <text x={36} y={10} textAnchor="middle" fontSize={9} fill={muted}>
      +5 V
    </text>
    <text x={8} y={55} fontSize={9} fill={ink}>
      คอยล์
    </text>
    <text x={64} y={96} fontSize={9} fill={pass}>
      1N4007
    </text>
    <text x={36} y={100} textAnchor="middle" fontSize={9} fill={muted}>
      Q1
    </text>
    <line x1={112} x2={232} y1={84} y2={84} stroke={strong} />
    <polyline points="112,82 146,82 150,18 158,62 168,76 184,78 232,78" fill="none" stroke={danger} strokeWidth={1.5} strokeDasharray="3 2" />
    <polyline points="112,82 146,82 146,72 180,72 186,76 232,76" fill="none" stroke={pass} strokeWidth={2} />
    <text x={158} y={22} fontSize={9} fill={danger}>
      ไม่มีไดโอด
    </text>
    <text x={158} y={34} fontSize={9} fill={danger}>
      หลายร้อย V
    </text>
    <text x={232} y={64} textAnchor="end" fontSize={9} fill={pass}>
      ≈ 5.7 V
    </text>
    <text x={232} y={114} textAnchor="end" fontSize={11} fill={primary}>
      V = -L × (dI ÷ dt)
    </text>
  </>
);

const L298n = (
  <>
    {[
      ["IN1", 24],
      ["IN2", 72],
      ["ENA", 120],
      ["มอเตอร์", 188],
    ].map(([label, x]) => (
      <text key={label} x={x} y={12} textAnchor="middle" fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={18} y2={18} stroke={strong} />
    {[
      ["HIGH", "LOW", "PWM", "ตามเข็ม", pass],
      ["LOW", "HIGH", "PWM", "ทวนเข็ม", pass],
      ["HIGH", "HIGH", "HIGH", "เบรก", warn],
      ["LOW", "LOW", "HIGH", "เบรก", warn],
      ["×", "×", "LOW", "ปล่อยไหล", ink],
    ].map(([in1, in2, ena, result, color], row) => (
      <g key={`${in1}${in2}${ena}`} fontSize={10} textAnchor="middle">
        <text x={24} y={33 + row * 15} fill={in1 === "HIGH" ? high : ink}>
          {in1}
        </text>
        <text x={72} y={33 + row * 15} fill={in2 === "HIGH" ? high : ink}>
          {in2}
        </text>
        <text x={120} y={33 + row * 15} fill={ena === "LOW" ? ink : accentInk}>
          {ena}
        </text>
        <text x={188} y={33 + row * 15} fill={color}>
          {result}
        </text>
      </g>
    ))}
    <text x={8} y={114} fontSize={10} fill={muted}>
      GPIO 17 · 19 · 18 และ GND ร่วมกัน
    </text>
  </>
);

const NodemcuToEsp32 = (
  <>
    <text x={8} y={12} fontSize={10} fill={muted}>
      NodeMCU V.3
    </text>
    <text x={136} y={12} fontSize={10} fill={muted}>
      ESP32 V4
    </text>
    <line x1={8} x2={232} y1={18} y2={18} stroke={strong} />
    {[
      ["D1 SCL", "GPIO 22"],
      ["D2 SDA", "GPIO 21"],
      ["D3 รีเลย์ / ENA", "GPIO 16 / 18"],
      ["D5 IN1", "GPIO 17"],
      ["D6 IN2", "GPIO 19"],
      ["A0 0–1023", "GPIO 34 0–4095"],
    ].map(([from, to], row) => (
      <g key={from} fontSize={10}>
        <text x={8} y={32 + row * 15} fill={ink}>
          {from}
        </text>
        <path d={`M108 ${28 + row * 15} H124`} stroke={accent} strokeWidth={1.5} />
        <Tip x={128} y={28 + row * 15} color={accent} />
        <text x={136} y={32 + row * 15} fill={primary}>
          {to}
        </text>
      </g>
    ))}
  </>
);

/** Ideal 12-bit transfer line: raw 0 to 4095 against 0 to 3.3 V, mid-scale marked. */
const Adc1 = (
  <>
    <path d="M36 10 V88 H196" fill="none" stroke={strong} />
    <path d="M36 88 L188 14" stroke={high} strokeWidth={2} />
    <path d="M36 51 H112 V88" fill="none" stroke={muted} strokeDasharray="3 2" />
    <circle cx={112} cy={51} r={3} fill={accent} />
    <g fontSize={9} fill={muted}>
      <text x={32} y={18} textAnchor="end">
        4095
      </text>
      <text x={32} y={54} textAnchor="end" fill={accentInk}>
        2048
      </text>
      <text x={32} y={91} textAnchor="end">
        0
      </text>
      <text x={36} y={100}>0 V</text>
      <text x={112} y={100} textAnchor="middle" fill={accentInk}>
        1.65 V
      </text>
      <text x={188} y={100} textAnchor="middle">
        3.3 V
      </text>
    </g>
    <text x={132} y={74} fontSize={9} fill={ink}>
      GPIO 34 รับเข้า
    </text>
    <text x={120} y={115} textAnchor="middle" fontSize={10} fill={primary}>
      V = raw × 3.3 ÷ 4095
    </text>
  </>
);

/** 3V3 → 10 kΩ → AO → LDR → GND, with the three example rows of the card. */
const LdrDivider = (
  <>
    <path d="M32 14 V24 M32 48 V68 M32 92 V102 M20 102 H44 M32 58 H62" stroke={ink} strokeWidth={1.5} />
    <rect x={24} y={24} width={16} height={24} rx={2} fill={raised} stroke={strong} />
    <rect x={24} y={68} width={16} height={24} rx={2} fill={raised} stroke={high} />
    <path d="M8 66 L18 74 M8 76 L18 84" stroke={high} strokeWidth={1.5} />
    <g fontSize={9}>
      <text x={32} y={10} textAnchor="middle" fill={muted}>
        3V3
      </text>
      <text x={46} y={40} fill={ink}>
        10 kΩ
      </text>
      <text x={66} y={61} fill={accentInk}>
        AO
      </text>
      <text x={46} y={84} fill={ink}>
        LDR
      </text>
      <text x={32} y={114} textAnchor="middle" fill={muted}>
        GND
      </text>
    </g>
    <text x={104} y={24} fontSize={9} fill={muted}>
      แสง
    </text>
    <text x={176} y={24} textAnchor="end" fontSize={9} fill={muted}>
      V
    </text>
    <text x={232} y={24} textAnchor="end" fontSize={9} fill={muted}>
      raw
    </text>
    <line x1={104} x2={232} y1={30} y2={30} stroke={strong} />
    {[
      ["สว่าง", "0.30", "372"],
      ["กลาง", "1.65", "2048"],
      ["มืด", "3.00", "3723"],
    ].map(([light, volts, raw], row) => (
      <g key={light} fontSize={10}>
        <text x={104} y={46 + row * 18} fill={ink}>
          {light}
        </text>
        <text x={176} y={46 + row * 18} textAnchor="end" fill={primary}>
          {volts}
        </text>
        <text x={232} y={46 + row * 18} textAnchor="end" fill={primary}>
          {raw}
        </text>
      </g>
    ))}
    <text x={104} y={106} fontSize={10} fill={pass}>
      ยิ่งสว่าง ค่ายิ่งต่ำ
    </text>
  </>
);

/** First byte on the bus for address 0x27: seven address bits, then W = 0, then the display's ACK. */
const I2cLcd = (
  <>
    <text x={8} y={14} fontSize={10} fill={muted}>
      SDA 21 · SCL 22 · pull-up 3.3 V
    </text>
    <text x={8} y={42} fontSize={9} fill={ink}>
      START
    </text>
    <Cells bits="0100111" x={44} y={28} w={18} h={20} />
    <Cells bits="0" x={174} y={28} w={18} h={20} mark={[0]} />
    <text x={200} y={42} fontSize={9} fill={pass}>
      ACK
    </text>
    <path d="M44 53 V57 H168 V53" fill="none" stroke={muted} />
    <text x={106} y={70} textAnchor="middle" fontSize={10} fill={accentInk}>
      0x27
    </text>
    <text x={182} y={70} textAnchor="middle" fontSize={10} fill={ink}>
      W
    </text>
    <rect x={44} y={80} width={152} height={32} rx={4} fill={deepest} stroke={strong} />
    <text x={52} y={93} fontSize={10} fill={primary}>
      Light 50%
    </text>
    <text x={52} y={107} fontSize={10} fill={primary}>
      Fan 128
    </text>
  </>
);

/** Two 200 µs periods at 5000 Hz per row, drawn to scale: 80 units per period. */
const PwmLedc = (
  <>
    {[
      { duty: 64, label: "25%" },
      { duty: 128, label: "50%" },
      { duty: 191, label: "75%" },
    ].map(({ duty, label }, row) => {
      const top = 8 + row * 28;
      const on = Math.round((duty / 255) * 80);
      return (
        <g key={duty}>
          <polyline
            points={`8,${top + 18} 8,${top} ${8 + on},${top} ${8 + on},${top + 18} 88,${top + 18} 88,${top} ${88 + on},${top} ${88 + on},${top + 18} 168,${top + 18}`}
            fill="none"
            stroke={high}
            strokeWidth={2}
          />
          <text x={176} y={top + 14} fontSize={10} fill={primary}>
            {duty}
          </text>
          <text x={232} y={top + 14} textAnchor="end" fontSize={10} fill={muted}>
            {label}
          </text>
        </g>
      );
    })}
    <path d="M8 90 V96 H88 V90" fill="none" stroke={muted} />
    <text x={48} y={110} textAnchor="middle" fontSize={9} fill={muted}>
      200 µs
    </text>
    <text x={232} y={110} textAnchor="end" fontSize={9} fill={ink}>
      ledcAttach(18, 5000, 8)
    </text>
  </>
);

/** Phase 2 card diagrams, keyed by id. */
export const HARDWARE_DIAGRAMS: Record<string, Diagram> = {
  "CARD-PTR-CALLBACK": {
    body: PtrCallback,
    spec: "void (*handler)(int) · ตรวจ NULL ก่อนเรียก",
    altTh: "ตัวแปร handler ขนาด 4 ไบต์เก็บที่อยู่ของฟังก์ชัน onChange ไม่ได้ชี้ไปที่ printLine หรือ NULL และโค้ดตรวจว่าไม่ใช่ NULL ก่อนเรียก handler(2)",
  },
  "CARD-STRUCT-TABLE": {
    body: StructTable,
    spec: "4 แถว × 12 B = 48 B บน ESP32",
    altTh: "ตาราง OUTPUTS 4 แถว ขา 26, 27, 25, 33 ชื่อ LED2 ถึง LED5 แถวแรกเปิดอยู่ แถวละ 12 ไบต์ รวม 48 ไบต์ จำนวนแถวหาได้จาก sizeof ของตารางหารด้วย sizeof ของแถวแรก",
  },
  "CARD-MEM-SAFE-COPY": {
    body: SafeCopy,
    spec: "ขนาดไม่ตรง = ทิ้ง ไม่คัดลอกบางส่วน",
    altTh: "แพ็กเก็ตยาว 44 ไบต์ตรงกับ myData จึงผ่านไป memcpy ส่วนแพ็กเก็ตยาว 48 ไบต์ถูกทิ้งทั้งก้อนก่อนคัดลอก",
  },
  "CARD-ISR-VOLATILE": {
    body: IsrVolatile,
    spec: "volatile ≠ atomic",
    altTh: "ISR เขียนธง pressed ลง RAM แล้ว loop() อ่านไบต์เดียวกันจาก RAM ทุกครั้งเพราะเป็น volatile ส่วน count++ ยังแบ่งเป็นอ่าน บวก 1 และเขียน จึงถูกแทรกกลางได้",
  },
  "CARD-ISR-IRAM-ATTR": {
    body: IsrIram,
    spec: "attachInterrupt(…, onPress, FALLING)",
    altTh: "โค้ดในแฟลชหยุดรอได้ตอนกำลังเขียนแฟลช ส่วนโค้ดใน IRAM ทำงานได้เสมอ ใน ISR เรียก millis() และตั้งธงได้ แต่ห้าม delay, Serial.print และ malloc",
  },
  "CARD-HW-FLYBACK-DIODE": {
    body: FlybackDiode,
    spec: "1N4007 · Cathode ไปฝั่ง +5 V",
    altTh: "คอยล์รีเลย์ 5 โวลต์มีไดโอด 1N4007 ต่อกลับขั้วคร่อมไว้ กราฟแรงดันตอนตัดไฟ: ไม่มีไดโอดพุ่งหลายร้อยโวลต์ มีไดโอดค้างราว 5.7 โวลต์",
  },
  "CARD-HW-L298N-HBRIDGE": {
    body: L298n,
    spec: "IN เลือกทิศ · ENA คุมความเร็ว",
    altTh: "ตาราง L298N: IN1 HIGH กับ IN2 LOW หมุนตามเข็ม, LOW กับ HIGH หมุนทวนเข็ม, ค่าเหมือนกันขณะ ENA เป็น HIGH คือเบรก และ ENA เป็น LOW คือปล่อยไหล",
  },
  "CARD-HW-NODEMCU-TO-ESP32": {
    body: NodemcuToEsp32,
    spec: "ย้ายตามหน้าที่ ไม่ใช่ตามเลข GPIO",
    altTh: "ตารางแปลงขา: D1 ไป GPIO 22, D2 ไป GPIO 21, D3 ไป GPIO 16 หรือ 18, D5 ไป GPIO 17, D6 ไป GPIO 19 และ A0 ช่วง 0 ถึง 1023 ไป GPIO 34 ช่วง 0 ถึง 4095",
  },
  "CARD-BUS-ADC1-GPIO34": {
    body: Adc1,
    spec: "12 บิต · หนึ่งขั้น ≈ 0.81 mV",
    altTh: "กราฟเส้นตรงอุดมคติของ ADC1: 0 โวลต์อ่านได้ 0, 1.65 โวลต์อ่านได้ 2048 และ 3.3 โวลต์อ่านได้ 4095",
  },
  "CARD-HW-LDR-DIVIDER": {
    body: LdrDivider,
    spec: "V = 3.3 × R_LDR ÷ (10 kΩ + R_LDR)",
    altTh: "วงจร 3V3 ผ่าน 10 กิโลโอห์มไปจุด AO แล้วผ่าน LDR ลงกราวด์ สว่างได้ 0.30 โวลต์ raw 372 กลางได้ 1.65 โวลต์ raw 2048 มืดได้ 3.00 โวลต์ raw 3723",
  },
  "CARD-BUS-I2C-LCD": {
    body: I2cLcd,
    spec: "0x27 (PCF8574) หรือ 0x3F (PCF8574A)",
    altTh: "ไบต์แรกบนบัส I2C: START ตามด้วยแอดเดรส 7 บิต 0100111 คือ 0x27 บิต W เป็น 0 แล้วจอตอบ ACK ด้านล่างเป็นจอสองบรรทัดแสดง Light 50% และ Fan 128",
  },
  "CARD-BUS-PWM-LEDC": {
    body: PwmLedc,
    spec: "5000 Hz · 8 บิต · duty 0–255",
    altTh: "คลื่น PWM ความถี่ 5000 เฮิรตซ์ คาบ 200 ไมโครวินาที สามแบบ: duty 64 คือ 25 เปอร์เซ็นต์ 128 คือ 50 เปอร์เซ็นต์ และ 191 คือ 75 เปอร์เซ็นต์",
  },
};
