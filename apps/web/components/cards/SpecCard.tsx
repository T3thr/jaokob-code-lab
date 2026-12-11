import type { Card } from "@cp/curriculum-schema";
import { LockIcon } from "lucide-react";
import type { ReactNode } from "react";

// Every diagram draws in one 240 × 120 plate. Text is 9–11 units, which stays ≥ 11 px at the
// narrowest card (a 390 px phone renders the plate about 1.3× larger).
const primary = "var(--color-text-primary)";
const ink = "var(--color-text-secondary)";
const muted = "var(--color-text-muted)";
const strong = "var(--color-border-strong)";
const raised = "var(--color-bg-raised)";
const deepest = "var(--color-bg-deepest)";
const high = "var(--color-voltage-high)";
const accent = "var(--color-accent-primary)";
const accentInk = "var(--color-accent-ink)";
const pass = "var(--color-semantic-pass)";
const danger = "var(--color-semantic-error)";
const warn = "var(--color-semantic-warn)";

/** A row of bit cells, MSB first; `mark` outlines the bits an operation changed. */
function Cells({ bits, x, y, w = 16, h = 18, mark = [] }: { bits: string; x: number; y: number; w?: number; h?: number; mark?: number[] }) {
  return (
    <>
      {[...bits].map((bit, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a bit's position is its identity
        <g key={i}>
          <rect
            x={x + i * w}
            y={y}
            width={w - 2}
            height={h}
            rx={2}
            fill={bit === "1" ? high : "none"}
            stroke={mark.includes(i) ? accent : strong}
            strokeWidth={mark.includes(i) ? 1.5 : 1}
          />
          <text x={x + i * w + (w - 2) / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={bit === "1" ? "var(--color-bg-surface)" : "var(--color-voltage-low)"}>
            {bit}
          </text>
        </g>
      ))}
    </>
  );
}

/** A small filled arrowhead pointing right, at its tip. */
const Tip = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <path d={`M${x - 5} ${y - 3} L${x} ${y} L${x - 5} ${y + 3} Z`} fill={color} />
);

const BitByte = (
  <>
    {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, i) => (
      <text key={bit} x={35 + i * 24} y={14} textAnchor="middle" fontSize={10} fill={muted}>
        {bit}
      </text>
    ))}
    <Cells bits="00010111" x={24} y={20} w={24} h={26} />
    <path d="M25 54 V58 H117 V54 M121 54 V58 H213 V54" stroke={muted} fill="none" />
    <text x={71} y={74} textAnchor="middle" fontSize={11} fill={accentInk}>
      1
    </text>
    <text x={167} y={74} textAnchor="middle" fontSize={11} fill={accentInk}>
      7
    </text>
    <text x={120} y={102} textAnchor="middle" fontSize={11} fill={ink}>
      16 + 4 + 2 + 1 = 23
    </text>
  </>
);

const Resistor220 = (
  <>
    <path d="M16 36 H64 M176 36 H224" stroke={ink} strokeWidth={2} />
    <rect x={64} y={22} width={112} height={28} rx={10} fill={raised} stroke={strong} />
    {[
      { x: 82, fill: danger, label: "2" },
      { x: 98, fill: danger, label: "2" },
      { x: 114, fill: high, label: "×10" },
      { x: 150, fill: warn, label: "±5%" },
    ].map((band) => (
      <g key={band.x}>
        <rect x={band.x} y={22} width={10} height={28} fill={band.fill} />
        <text x={band.x + 5} y={66} textAnchor="middle" fontSize={10} fill={muted}>
          {band.label}
        </text>
      </g>
    ))}
    <text x={120} y={90} textAnchor="middle" fontSize={11} fill={primary}>
      I = (3.3 − 2.0) ÷ 220 ≈ 5.91 mA
    </text>
    <text x={120} y={110} textAnchor="middle" fontSize={10} fill={muted}>
      แดง แดง น้ำตาล ทอง
    </text>
  </>
);

const Printf = (
  <>
    {[
      ["รูปแบบ", 8],
      ["ค่าที่ส่ง", 88],
      ["ผลลัพธ์", 168],
    ].map(([label, x]) => (
      <text key={label} x={x} y={12} fontSize={10} fill={muted}>
        {label}
      </text>
    ))}
    <line x1={8} x2={232} y1={18} y2={18} stroke={strong} />
    {[
      ["%d", "23", "23"],
      ["%.2f", "3.14159", "3.14"],
      ["%c", "65", "A"],
      ["0x%X", "23", "0x17"],
      ["%%", "–", "%"],
      ["\\n", "–", "ขึ้นบรรทัด"],
    ].map(([spec, arg, out], row) => (
      <g key={spec} fontSize={11}>
        <text x={8} y={34 + row * 16} fill={accentInk}>
          {spec}
        </text>
        <text x={88} y={34 + row * 16} fill={ink}>
          {arg}
        </text>
        <text x={168} y={34 + row * 16} fill={primary}>
          {out}
        </text>
      </g>
    ))}
  </>
);

const ScanfBuffer = (
  <>
    <text x={8} y={12} fontSize={10} fill={muted}>
      คิว stdin หลังพิมพ์ 42 Enter y Enter
    </text>
    {["4", "2", "\\n", "y", "\\n"].map((byte, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: a byte's place in the queue is its identity
      <g key={i}>
        <rect
          x={8 + i * 32}
          y={20}
          width={28}
          height={24}
          rx={4}
          fill={i < 2 ? deepest : "none"}
          stroke={i === 2 ? accent : strong}
          strokeWidth={i === 2 ? 1.5 : 1}
        />
        <text x={22 + i * 32} y={36} textAnchor="middle" fontSize={11} fill={i < 2 ? muted : primary}>
          {byte}
        </text>
      </g>
    ))}
    <path d="M8 50 V54 H68 V50" stroke={muted} fill="none" />
    <text x={8} y={66} fontSize={10} fill={ink}>
      %d อ่าน 42
    </text>
    <text x={86} y={66} textAnchor="middle" fontSize={10} fill={accentInk}>
      ค้าง
    </text>
    <text x={8} y={88} fontSize={11} fill={danger}>
      "%c" → ch = '\n'
    </text>
    <text x={8} y={108} fontSize={11} fill={pass}>
      " %c" → ข้าม \n ได้ ch = 'y'
    </text>
  </>
);

const Sizeof = (
  <>
    {[
      ["char", 1],
      ["int", 4],
      ["float", 4],
      ["double", 8],
    ].map(([type, bytes], row) => (
      <g key={type}>
        <text x={8} y={22 + row * 24} fontSize={11} fill={ink}>
          {type}
        </text>
        {Array.from({ length: 8 }, (_, i) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: byte slots are positional
            key={i}
            x={60 + i * 18}
            y={10 + row * 24}
            width={16}
            height={16}
            rx={2}
            fill={i < Number(bytes) ? raised : "none"}
            stroke={i < Number(bytes) ? strong : "var(--color-border-subtle)"}
          />
        ))}
        <text x={212} y={22 + row * 24} fontSize={10} fill={muted}>
          {bytes} B
        </text>
      </g>
    ))}
    <text x={8} y={112} fontSize={10} fill={muted}>
      ESP32 Xtensa · ILP32 · หน่วยเป็นไบต์
    </text>
  </>
);

/** 5 units per byte: a[32] @0, b @32, c @36, d @40, padding @41–43. */
const Alignment44 = (
  <>
    {[
      ["a[32]", 90],
      ["b", 180],
      ["c", 200],
      ["d", 213],
      ["pad", 219],
    ].map(([name, x]) => (
      <text
        key={name}
        x={x}
        y={18}
        textAnchor={name === "d" ? "end" : name === "pad" ? "start" : "middle"}
        fontSize={10}
        fill={name === "pad" ? muted : ink}
      >
        {name}
      </text>
    ))}
    <rect x={10} y={26} width={160} height={22} fill={raised} stroke={strong} />
    <rect x={170} y={26} width={20} height={22} fill={raised} stroke={strong} />
    <rect x={190} y={26} width={20} height={22} fill={raised} stroke={strong} />
    <rect x={210} y={26} width={5} height={22} fill={high} stroke={strong} />
    <rect x={215} y={26} width={15} height={22} fill="none" stroke={muted} strokeDasharray="3 2" />
    {[0, 32, 36, 40, 44].map((offset) => (
      <g key={offset}>
        <line x1={10 + offset * 5} x2={10 + offset * 5} y1={48} y2={52} stroke={muted} />
        <text x={10 + offset * 5} y={64} textAnchor="middle" fontSize={10} fill={muted}>
          {offset}
        </text>
      </g>
    ))}
    <text x={120} y={86} textAnchor="middle" fontSize={10} fill={ink}>
      ข้อมูล 41 B + padding 3 B
    </text>
    <text x={120} y={106} textAnchor="middle" fontSize={11} fill={primary}>
      sizeof(struct_message) = 44
    </text>
  </>
);

/** switch (2): enter at case 2, fall through case 3 (no break between), leave at break. */
const BranchSwitch = (
  <>
    <g fontSize={10}>
      <text x={28} y={14} fill={primary}>
        switch (2) {"{"}
      </text>
      <text x={40} y={30} fill={muted}>
        case 1: printf("A");
      </text>
      <text x={40} y={46} fill={primary}>
        case 2: printf("B");
      </text>
      <text x={40} y={62} fill={primary}>
        case 3: printf("C");
      </text>
      <text x={52} y={78} fill={pass}>
        break;
      </text>
      <text x={40} y={94} fill={muted}>
        default: printf("D");
      </text>
      <text x={28} y={110} fill={primary}>
        {"}"}
      </text>
    </g>
    <path d="M16 10 V42 H34" stroke={accent} strokeWidth={1.5} fill="none" />
    <Tip x={36} y={42} color={accent} />
    <path d="M16 46 V58 H34" stroke={warn} strokeWidth={1.5} strokeDasharray="3 2" fill="none" />
    <Tip x={36} y={58} color={warn} />
    <path d="M16 62 V74 H46" stroke={pass} strokeWidth={1.5} fill="none" />
    <path d="M16 78 V106 H22" stroke={pass} strokeWidth={1.5} fill="none" />
    <Tip x={25} y={106} color={pass} />
    <g fontSize={9} textAnchor="end">
      <text x={236} y={46} fill={accentInk}>
        เข้าที่นี่
      </text>
      <text x={236} y={62} fill={warn}>
        ไหลต่อ
      </text>
      <text x={236} y={78} fill={pass}>
        ออก
      </text>
      <text x={236} y={94} fill={muted}>
        ข้าม
      </text>
      <text x={236} y={110} fontSize={10} fill={primary}>
        พิมพ์ BC
      </text>
    </g>
  </>
);

const Bitmask = (
  <>
    {[
      { label: "เปิดบิต", expr: "1001 | 0100", out: "1101", mark: [1] },
      { label: "ปิดบิต", expr: "1011 & ~0010", out: "1001", mark: [2] },
      { label: "สลับบิต", expr: "1011 ^ 0110", out: "1101", mark: [1, 2] },
      { label: "ตรวจบิต", expr: "1011 & 1000", out: "1000", mark: [0] },
    ].map((op, row) => (
      <g key={op.label}>
        <text x={8} y={22 + row * 28} fontSize={10} fill={ink}>
          {op.label}
        </text>
        <text x={56} y={22 + row * 28} fontSize={10} fill={primary}>
          {op.expr}
        </text>
        <text x={146} y={22 + row * 28} fontSize={10} fill={muted}>
          →
        </text>
        <Cells bits={op.out} x={164} y={9 + row * 28} mark={op.mark} />
      </g>
    ))}
  </>
);

const Bitshift = (
  <>
    {[0, 1, 2, 3].map((i) => {
      const bits = (1 << i).toString(2).padStart(4, "0");
      const y = 8 + i * 24;
      return (
        <g key={i}>
          <text x={8} y={y + 13} fontSize={10} fill={primary}>
            1 {"<<"} {i}
          </text>
          <Cells bits={bits} x={60} y={y} />
          <text x={132} y={y + 13} fontSize={10} fill={ink}>
            = {1 << i}
          </text>
          {[...bits].map((bit, led) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: LEDs are positional, LED3 on the left
              key={led}
              cx={172 + led * 16}
              cy={y + 9}
              r={5}
              fill={bit === "1" ? high : "none"}
              stroke={bit === "1" ? high : strong}
            />
          ))}
        </g>
      );
    })}
    <text x={91} y={114} textAnchor="middle" fontSize={9} fill={muted}>
      บิต 3 … 0
    </text>
    <text x={196} y={114} textAnchor="middle" fontSize={9} fill={muted}>
      LED 3 … 0
    </text>
  </>
);

// ~ promotes x to int (1 → 0xFFFFFFFE); the 8 cells show it stored back in a uint8_t, so the row says so.
const Not = (
  <>
    <text x={8} y={22} fontSize={11} fill={ink}>
      x
    </text>
    <Cells bits="00000001" x={84} y={8} w={14} />
    <text x={200} y={22} fontSize={11} fill={primary}>
      0x01
    </text>
    <text x={8} y={50} fontSize={11} fill={ink}>
      (uint8_t)~x
    </text>
    <Cells bits="11111110" x={84} y={36} w={14} mark={[0, 1, 2, 3, 4, 5, 6, 7]} />
    <text x={200} y={50} fontSize={11} fill={primary}>
      0xFE
    </text>
    <text x={8} y={78} fontSize={11} fill={ink}>
      !x
    </text>
    <Cells bits="0" x={84} y={64} w={14} />
    <text x={104} y={78} fontSize={10} fill={ink}>
      ไม่ใช่ 0 จึงได้ 0 (int)
    </text>
    <text x={8} y={108} fontSize={10} fill={muted}>
      ~ กลับทุกบิต · ! ให้แค่ 0 หรือ 1
    </text>
  </>
);

const ModularFunc = (
  <>
    <text x={8} y={14} fontSize={10} fill={muted}>
      เฟรม main
    </text>
    <text x={136} y={14} fontSize={10} fill={muted}>
      เฟรม deposit
    </text>
    <rect x={8} y={20} width={96} height={52} rx={6} fill={raised} stroke={strong} />
    <rect x={136} y={20} width={96} height={52} rx={6} fill={raised} stroke={strong} />
    <g fontSize={10}>
      <text x={16} y={42} fill={ink}>
        balance
      </text>
      <text x={96} y={42} textAnchor="end" fill={primary}>
        1000
      </text>
      <text x={144} y={42} fill={ink}>
        balance
      </text>
      <text x={224} y={42} textAnchor="end" fill={primary}>
        1500
      </text>
      <text x={144} y={62} fill={ink}>
        amount
      </text>
      <text x={224} y={62} textAnchor="end" fill={primary}>
        500
      </text>
    </g>
    <text x={120} y={32} textAnchor="middle" fontSize={9} fill={accentInk}>
      สำเนา
    </text>
    <path d="M104 38 H132" stroke={accent} strokeWidth={1.5} />
    <Tip x={135} y={38} color={accent} />
    <path d="M184 72 V86 H56 V78" stroke={pass} strokeWidth={1.5} fill="none" />
    <path d="M53 80 L56 75 L59 80 Z" fill={pass} />
    <text x={120} y={82} textAnchor="middle" fontSize={9} fill={pass}>
      return 1500
    </text>
    <text x={120} y={110} textAnchor="middle" fontSize={10} fill={primary}>
      balance = deposit(balance, 500);
    </text>
  </>
);

/** uint32_t millis(): prev just before the wrap, now just after it. */
const MillisGuard = (
  <>
    <line x1={16} x2={232} y1={16} y2={16} stroke={strong} strokeDasharray="3 2" />
    <line x1={16} x2={232} y1={72} y2={72} stroke={strong} />
    <polyline points="16,52 120,16 120,72 232,33" fill="none" stroke={high} strokeWidth={2} />
    <circle cx={110} cy={19.5} r={3} fill={accent} />
    <circle cx={130} cy={68.5} r={3} fill={accent} />
    <text x={104} y={11} textAnchor="end" fontSize={9} fill={accentInk}>
      prev 0xFFFFFFF0
    </text>
    <text x={124} y={84} fontSize={9} fill={accentInk}>
      now 0x00000010
    </text>
    <text x={126} y={40} fontSize={9} fill={muted}>
      วนกลับ 0
    </text>
    <text x={8} y={100} fontSize={10} fill={pass}>
      (long)(now - prev) = 32 {">="} 0
    </text>
    <text x={8} y={114} fontSize={10} fill={danger}>
      now {">="} prev → เท็จ ยิงผิดจังหวะ
    </text>
  </>
);

/** SOS_PATTERN[18] from CARD-FSM-SOS: even steps LED on, odd steps off, 6800 ms per cycle. */
const SOS_PATTERN = [200, 200, 200, 200, 200, 600, 600, 200, 600, 200, 600, 600, 200, 200, 200, 200, 200, 1400];
const sosX = (ms: number) => Math.round((8 + (ms * 224) / 6800) * 10) / 10;
const sosTrace = SOS_PATTERN.reduce(
  ({ at, points }, ms, step) => {
    const y = step % 2 === 0 ? 22 : 46;
    return { at: at + ms, points: `${points} ${sosX(at)},${y} ${sosX(at + ms)},${y}` };
  },
  { at: 0, points: "" },
).points.trim();

const FsmSos = (
  <>
    <text x={4} y={14} fontSize={9} fill={muted}>
      ติด
    </text>
    <text x={232} y={40} textAnchor="end" fontSize={9} fill={muted}>
      ดับ
    </text>
    <polyline points={sosTrace} fill="none" stroke={high} strokeWidth={2} />
    {[
      ["S", "···", 500],
      ["O", "−−−", 2700],
      ["S", "···", 4900],
    ].map(([letter, code, ms]) => (
      <g key={ms} textAnchor="middle">
        <text x={sosX(Number(ms))} y={66} fontSize={11} fill={primary}>
          {letter}
        </text>
        <text x={sosX(Number(ms))} y={80} fontSize={10} fill={muted}>
          {code}
        </text>
      </g>
    ))}
    {[0, 1600, 4400, 6800].map((ms) => (
      <g key={ms}>
        <line x1={sosX(ms)} x2={sosX(ms)} y1={48} y2={52} stroke={muted} />
        <text x={sosX(ms)} y={98} textAnchor={ms === 6800 ? "end" : ms === 0 ? "start" : "middle"} fontSize={9} fill={muted}>
          {ms}
        </text>
      </g>
    ))}
    <text x={8} y={114} fontSize={9} fill={muted}>
      หน่วยละ 200 ms · จุด 1 · ขีด 3 · เว้นตัวอักษร 3
    </text>
  </>
);

interface Diagram {
  body: ReactNode;
  /** The headline spec a datasheet would print beside the drawing. */
  spec: string;
  /** What the drawing shows, for the SVG's accessible name. */
  altTh: string;
}

/** One drawing per Phase 1 card, keyed by catalog id. Cards without one fall back to visualKind. */
const DIAGRAMS: Record<string, Diagram> = {
  "CARD-TYPE-BIT-BYTE": {
    body: BitByte,
    spec: "0x17 = 0b0001 0111 = 23",
    altTh: "ไบต์ 8 บิตของค่า 0x17 บิต 7 ถึง 0 เป็น 00010111 แบ่งเป็นสองนิบเบิลคือ 1 กับ 7 ส่วนค่าฐานสิบคือ 16 บวก 4 บวก 2 บวก 1 ได้ 23",
  },
  "CARD-HW-RESISTOR-220": {
    body: Resistor220,
    spec: "220 Ω ±5% · งบแล็บไม่เกิน 20 mA ต่อขา",
    altTh: "ตัวต้านทานแถบสีแดง แดง น้ำตาล ทอง คือ 22 คูณ 10 โอห์ม คลาดเคลื่อนไม่เกิน 5 เปอร์เซ็นต์ กระแส LED เท่ากับ 3.3 ลบ 2.0 หารด้วย 220 ประมาณ 5.91 มิลลิแอมป์",
  },
  "CARD-C-STDIO-PRINTF": {
    body: Printf,
    spec: "ชนิดไม่ตรงรหัส = UB · printf ไม่เติม \\n ให้เอง",
    altTh: "ตารางรหัสรูปแบบของ printf: %d กับ 23 ได้ 23, %.2f กับ 3.14159 ได้ 3.14, %c กับ 65 ได้ A, 0x%X กับ 23 ได้ 0x17, %% ได้เครื่องหมายเปอร์เซ็นต์ และ \\n ขึ้นบรรทัดใหม่",
  },
  "CARD-C-SCANF-BUFFER": {
    body: ScanfBuffer,
    spec: 'scanf(" %c", &ch) ข้าม whitespace ก่อนอ่าน',
    altTh: "คิว stdin หลังพิมพ์ 42 Enter y Enter มีไบต์ 4, 2, \\n, y, \\n โดย %d อ่าน 42 แล้วทิ้ง \\n ค้างไว้ รูปแบบ %c จึงได้ \\n ส่วนรูปแบบที่มีช่องว่างนำหน้าข้าม \\n แล้วได้ y",
  },
  "CARD-OP-SIZEOF": {
    body: Sizeof,
    spec: "sizeof คืน size_t · พิมพ์ด้วย %zu",
    altTh: "ขนาดชนิดข้อมูลบน ESP32 แบบ ILP32: char 1 ไบต์, int 4 ไบต์, float 4 ไบต์, double 8 ไบต์",
  },
  "CARD-MEM-ALIGNMENT-44B": {
    body: Alignment44,
    spec: "alignment สูงสุด 4 B · 44 หาร 4 ลงตัว",
    altTh: "ผัง struct_message 44 ไบต์: a[32] เริ่ม offset 0, b เริ่ม 32, c เริ่ม 36, d อยู่ที่ 40 และ padding 3 ไบต์ที่ offset 41 ถึง 43",
  },
  "CARD-C-BRANCH-SWITCH": {
    body: BranchSwitch,
    spec: "switch (2) → BC · ลืม break = ไหลต่อ",
    altTh: "switch ค่า 2 กระโดดเข้า case 2 พิมพ์ B แล้วไหลต่อเข้า case 3 พิมพ์ C เพราะไม่มี break คั่น จากนั้น break พาออกจาก switch โดยข้าม default ผลลัพธ์คือ BC",
  },
  "CARD-OP-BITMASK": {
    body: Bitmask,
    spec: "x |= M เปิด · x &= ~M ปิด · x ^= M สลับ",
    altTh: "สี่สูตรบิตมาสก์: 1001 OR 0100 ได้ 1101, 1011 AND NOT 0010 ได้ 1001, 1011 XOR 0110 ได้ 1101 และ 1011 AND 1000 ได้ 1000 ซึ่งไม่ใช่ศูนย์ แปลว่าบิต 3 เปิดอยู่",
  },
  "CARD-OP-BITSHIFT": {
    body: Bitshift,
    spec: "1 << i = 2ⁱ · ใช้ 1U << 31 แทน 1 << 31",
    altTh: "1 เลื่อนซ้าย 0 ถึง 3 ตำแหน่งได้ 0001, 0010, 0100, 1000 เท่ากับ 1, 2, 4, 8 และเปิด LED ทีละดวงไล่จาก LED 0 ถึง LED 3",
  },
  "CARD-OP-NOT": {
    body: Not,
    spec: "!0x01 = 0 · ~0x01 = 0xFE (uint8_t)",
    altTh: "x เท่ากับ 0x01 นิเสธระดับบิตกลับทุกบิตได้ 11111110 คือ 0xFE ส่วนนิเสธตรรกะของค่าที่ไม่ใช่ศูนย์ได้ 0",
  },
  "CARD-C-MODULAR-FUNC": {
    body: ModularFunc,
    spec: "pass-by-value · แก้สำเนาไม่กระทบผู้เรียก",
    altTh: "เฟรม main มี balance 1000 ส่งสำเนาไปเฟรม deposit ซึ่งบวก amount 500 เป็น 1500 แล้ว return 1500 กลับมา main ต้องเขียน balance = deposit(balance, 500) จึงได้ค่าใหม่",
  },
  "CARD-FLOW-MILLIS-GUARD": {
    body: MillisGuard,
    spec: "millis() วนรอบทุก 2³² ms ≈ 49.7 วัน",
    altTh: "millis แบบ uint32 วนจาก 0xFFFFFFFF กลับเป็น 0 ค่า prev 0xFFFFFFF0 อยู่ก่อนจุดวน ค่า now 0x00000010 อยู่หลังจุดวน now ลบ prev แปลงเป็น long ได้ 32 ซึ่งมากกว่าหรือเท่ากับ 0 จึงถูกต้อง ส่วน now มากกว่าหรือเท่ากับ prev เป็นเท็จ",
  },
  "CARD-FSM-SOS": {
    body: FsmSos,
    spec: "SOS_PATTERN[18] · รอบละ 6800 ms",
    altTh: "สัญญาณ LED ของ SOS แบบไม่บล็อก: S จุด 3 ครั้ง O ขีด 3 ครั้ง S จุด 3 ครั้ง หน่วยละ 200 มิลลิวินาที ขีดยาว 3 หน่วย หนึ่งรอบยาว 6800 มิลลิวินาที",
  },
};

/** Neutral drawings for future cards that have no bespoke diagram yet: no borrowed numbers. */
function fallback(card: Card): Diagram {
  const bodies: Record<Card["visualKind"], ReactNode> = {
    "bit-diagram": (
      <>
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, i) => (
          <text key={bit} x={35 + i * 24} y={40} textAnchor="middle" fontSize={10} fill={muted}>
            {bit}
          </text>
        ))}
        <Cells bits="00000000" x={24} y={48} w={24} h={26} />
      </>
    ),
    "truth-table": (
      <>
        {["A", "B", "A&B", "A|B", "A^B"].map((label, i) => (
          <text key={label} x={16 + i * 44} y={20} fontSize={10} fill={muted}>
            {label}
          </text>
        ))}
        {[
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ].map(([a = 0, b = 0], r) =>
          [a, b, a & b, a | b, a ^ b].map((v, c) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional
            <text key={`${r}-${c}`} x={16 + c * 44} y={44 + r * 18} fontSize={11} fill={v ? high : ink}>
              {v}
            </text>
          )),
        )}
      </>
    ),
    "resistor-band": (
      <>
        <path d="M16 60 H64 M176 60 H224" stroke={ink} strokeWidth={2} />
        <rect x={64} y={46} width={112} height={28} rx={10} fill={raised} stroke={strong} />
      </>
    ),
    waveform: (
      <polyline points="16,80 16,40 64,40 64,80 112,80 112,40 160,40 160,80 208,80 208,40 224,40" fill="none" stroke={high} strokeWidth={2} />
    ),
    "code-snippet": (
      <>
        <rect x={8} y={32} width={24} height={56} fill={deepest} />
        {[1, 2, 3].map((n) => (
          <text key={n} x={26} y={30 + n * 18} textAnchor="end" fontSize={10} fill={muted}>
            {n}
          </text>
        ))}
        <text x={40} y={66} fontSize={11} fill={ink}>
          {card.titleEn.length > 30 ? `${card.titleEn.slice(0, 29)}…` : card.titleEn}
        </text>
      </>
    ),
  };
  return { body: bodies[card.visualKind], spec: card.titleEn, altTh: `แผนภาพของ ${card.titleTh}` };
}

export interface SpecCardProps {
  card: Card;
  unlocked: boolean;
  /** e.g. "กล่อง 2/5 · ทบทวนอีก 3 วัน" */
  meta?: string;
}

/** IC-Datasheet spec card (DESIGN_SYSTEM.md §3.1): Pin-1 notch and catalog id, evidence tag, diagram. */
export function SpecCard({ card, unlocked, meta }: SpecCardProps) {
  const diagram = DIAGRAMS[card.id] ?? fallback(card);
  const titleId = `${card.id}-diagram`;
  return (
    <article
      aria-label={`${card.titleTh} (${unlocked ? "ปลดล็อกแล้ว" : "ยังล็อก"})`}
      className={`relative grid h-full content-start gap-3 rounded-[12px] border border-hairline bg-surface p-4 ${unlocked ? "" : "opacity-70"}`}
    >
      <span aria-hidden="true" className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full border border-hairline bg-canvas" />
      <header className="flex items-center gap-2">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-muted">{card.id}</span>
        <span className="font-mono text-xs text-warn">
          <span className="sr-only">หลักฐานระดับ </span>
          {card.evidenceTier}
        </span>
      </header>
      <figure className="grid gap-2" data-diagram={DIAGRAMS[card.id] ? card.id : `fallback:${card.visualKind}`}>
        <svg viewBox="0 0 240 120" role="img" aria-labelledby={titleId} className="w-full rounded-[4px] bg-canvas font-mono [font-variant-ligatures:none]">
          <title id={titleId}>{diagram.altTh}</title>
          {diagram.body}
        </svg>
        <figcaption className="font-mono text-xs leading-5 text-ink-secondary">{diagram.spec}</figcaption>
      </figure>
      <div className="grid gap-1">
        <h3 className="text-lg leading-7 font-medium">{card.titleTh}</h3>
        <p className="font-mono text-xs text-ink-muted">
          {card.titleEn} · Stage {card.stageNumber}
        </p>
      </div>
      {unlocked ? (
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center rounded-[8px] text-ink-secondary focus-visible:outline-2 focus-visible:outline-accent md:min-h-8">
            อ่านสรุปแบบดาต้าชีต
          </summary>
          <p className="mt-2 leading-[22px]">{card.summaryTh}</p>
        </details>
      ) : (
        <p className="flex items-center gap-2 text-sm text-ink-secondary">
          <LockIcon size={16} strokeWidth={1.5} aria-hidden />
          ผ่านชุดตรวจของ Stage {card.stageNumber} แล้วการ์ดใบนี้จะเปิดให้อ่าน
        </p>
      )}
      {meta && <p className="font-mono text-xs tabular-nums text-ink-muted">{meta}</p>}
    </article>
  );
}
