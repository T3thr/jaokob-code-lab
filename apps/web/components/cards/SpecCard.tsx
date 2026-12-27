import type { Card } from "@cp/curriculum-schema";
import { LockIcon } from "lucide-react";
import Link from "next/link";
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

interface Diagram {
  body: ReactNode;
  /** The headline spec a datasheet would print beside the drawing. */
  spec: string;
  /** What the drawing shows, for the SVG's accessible name. */
  altTh: string;
}

/** One drawing per catalog card, keyed by id. Cards without one fall back to visualKind. */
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
  /** The lesson whose checks open this card; a locked card links to it. */
  lesson?: { href: string; stageNumber: number };
}

/** IC-Datasheet spec card (DESIGN_SYSTEM.md §3.1): Pin-1 notch and catalog id, evidence tag, diagram. */
export function SpecCard({ card, unlocked, meta, lesson }: SpecCardProps) {
  const diagram = DIAGRAMS[card.id] ?? fallback(card);
  const titleId = `${card.id}-diagram`;
  // A track may open a card at another stage than the card's own.
  const stage = lesson?.stageNumber ?? card.stageNumber;
  return (
    <article
      aria-label={`${card.titleTh} (${unlocked ? "ปลดล็อกแล้ว" : "ยังล็อก"})`}
      className="relative grid h-full content-start gap-3 rounded-[12px] border border-hairline bg-surface p-4"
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
      <figure className={`grid gap-2 ${unlocked ? "" : "opacity-70"}`} data-diagram={DIAGRAMS[card.id] ? card.id : `fallback:${card.visualKind}`}>
        <svg viewBox="0 0 240 120" role="img" aria-labelledby={titleId} className="w-full rounded-[4px] bg-canvas font-mono [font-variant-ligatures:none]">
          <title id={titleId}>{diagram.altTh}</title>
          {diagram.body}
        </svg>
        <figcaption className="font-mono text-xs leading-5 text-ink-secondary">{diagram.spec}</figcaption>
      </figure>
      <div className="grid gap-1">
        <h3 className="text-lg leading-7 font-medium">{card.titleTh}</h3>
        <p className="font-mono text-xs text-ink-muted">
          {card.titleEn} · Stage {stage}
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
        <div className="grid gap-1">
          <p className="flex items-center gap-2 text-sm text-ink-secondary">
            <LockIcon size={16} strokeWidth={1.5} aria-hidden />
            ผ่านชุดตรวจของ Stage {stage} แล้วการ์ดใบนี้จะเปิดให้อ่าน
          </p>
          {lesson && (
            <Link
              href={lesson.href}
              className="inline-flex min-h-11 items-center justify-self-start text-sm font-medium text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent md:min-h-8"
            >
              ไปด่าน Stage {stage} →
            </Link>
          )}
        </div>
      )}
      {meta && <p className="font-mono text-xs tabular-nums text-ink-muted">{meta}</p>}
    </article>
  );
}
