"use client";

import type {
  ExecutionStep,
  NarrationActor,
  NarrationBus,
  NarrationOp,
} from "@cp/code-runner";
import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";
import { clip, COLUMN, columnsOf, paint } from "@/lib/svg";

export interface StepNarrationTh {
  headlineTh: string;
  detailTh: string;
  busLabelTh: string;
  fromNodeId: string;
  toNodeId: string;
  packetLabel?: string;
  tone: "accent" | "pass" | "warn";
}

const ACTOR_TH: Record<NarrationActor, string> = {
  cpu: "CPU / ALU",
  ram: "RAM",
  stack: "RAM Stack",
  heap: "RAM Heap",
  stdin: "คีย์บอร์ด (stdin)",
  stdout: "หน้าจอ (stdout)",
  gpio: "ขา GPIO",
  adc: "ADC1",
  pwm: "LEDC PWM",
  i2c: "บัส I2C",
  lcd: "จอ LCD 16x2",
  serial: "UART Serial",
  isr: "ISR",
  wifi: "Wi-Fi",
  cloud: "Cloud / Server",
};

const BUS_TH: Record<NarrationBus, string> = {
  internal: "บัสภายในซีพียู",
  memory: "บัสหน่วยความจำ",
  io: "ช่องทางรับส่งข้อมูล I/O",
  gpio: "สายสัญญาณดิจิทัล GPIO",
  pwm: "สัญญาณ PWM",
  adc: "สัญญาณแอนะล็อก ADC",
  i2c: "บัส I2C (SDA/SCL)",
  uart: "บัสอนุกกรม UART",
  wifi: "คลื่นวิทยุ Wi-Fi 2.4 GHz",
  network: "เครือข่าย TCP/IP",
};

const OP_TH: Record<NarrationOp, [string, string]> = {
  decl: ["จองช่องตัวแปร", "ซีพียูจัดสรรพื้นที่บน Stack ตามชนิดข้อมูลของตัวแปร"],
  assign: ["เขียนค่าลงหน่วยความจำ", "คำนวณค่าฝั่งขวาเสร็จแล้วเขียนผลลัพธ์ลงตำแหน่งตัวแปรใน RAM"],
  branch: ["ตัดสินใจเลือกทางเดิน", "ALU เปรียบเทียบเงื่อนไขเพื่อเลือกคำสั่งถัดไปที่จะทำ"],
  loop: ["ตรวจเงื่อนไขวนซ้ำ", "ประเมินเงื่อนไขของลูปเพื่อเลือกว่าจะทำซ้ำหรือออกจากลูป"],
  call: ["เรียกฟังก์ชัน", "บันทึกจุดกลับและสร้างเฟรมใหม่เพื่อกระโดดเข้าฟังก์ชันเป้าหมาย"],
  return: ["คืนค่ากลับผู้เรียก", "ส่งผลลัพธ์กลับแล้วรื้อเฟรมของฟังก์ชันปัจจุบันออกจาก Stack"],
  goto: ["กระโดดไปยังป้าย", "ย้ายตัวชี้คำสั่งไปยัง label เป้าหมายภายในฟังก์ชันเดียวกัน"],
  expr: ["ประมวลผลคำสั่ง", "ซีพียูคำนวณนิพจน์และอัปเดตรีจิสเตอร์ภายใน"],
  "io-read": ["รับข้อมูลเข้าโปรแกรม", "อ่านไบต์ที่รออยู่ในบัฟเฟอร์ stdin แล้วเก็บลงตัวแปร"],
  "io-write": ["ส่งข้อความออกหน้าจอ", "เขียนสตริงหรือตัวเลขที่จัดรูปแบบแล้วไปยัง stdout"],
  "heap-alloc": ["จองหน่วยความจำบน Heap", "ขอพื้นที่แบบไดนามิกจากตัวจัดการ Heap แล้วคืนแอดเดรส"],
  "heap-free": ["คืนหน่วยความจำ Heap", "ปล่อยบล็อกเดิมกลับให้ระบบเพื่อไม่ให้เกิด memory leak"],
  "gpio-mode": ["ตั้งโหมดขา GPIO", "กำหนดทิศทางของขาเป็น INPUT, OUTPUT หรือ INPUT_PULLUP"],
  "gpio-write": ["สั่งระดับแรงดันออกขา", "ขับสัญญาณ HIGH (3.3 V) หรือ LOW (0 V) ไปยังอุปกรณ์ภายนอก"],
  "gpio-read": ["อ่านระดับแรงดันจากขา", "ตรวจจับสัญญาณ HIGH หรือ LOW จากปุ่มกดหรือเซนเซอร์ดิจิทัล"],
  "pwm-write": ["ปรับค่าดิวตี PWM", "ส่งคลื่นความกว้างพัลส์ผ่านฮาร์ดแวร์ LEDC เพื่อคุมความเร็วหรือความสว่าง"],
  "adc-read": ["แปลงแรงดันเป็นตัวเลข", "อ่านค่าแอนะล็อก 12 บิต (0 ถึง 4095) ผ่านวงจร ADC"],
  "i2c-tx": ["ส่งเฟรมบนบัส I2C", "ส่งแอดเดรสและข้อมูลผ่านสาย SDA/SCL ไปยังอุปกรณ์ปลายทาง"],
  "lcd-write": ["อัปเดตหน้าจอ LCD", "ส่งคำสั่งหรือข้อความไปยังจอ LCD 16x2 ผ่านโมดูล I2C"],
  "serial-io": ["สื่อสารทาง Serial", "ส่งหรือรับข้อมูลข้อความผ่านพอร์ต UART Serial Monitor"],
  "isr-enter": ["เข้าสู่ ISR ด่วน", "ขัดจังหวะงานในลูปหลักชั่วคราวเพื่อทำงานฟังก์ชันตอบสนองขอบสัญญาณ"],
  "net-tx": ["ส่งข้อมูลออกเครือข่าย", "ห่อแพ็กเก็ตส่งออกไปทาง Wi-Fi ไปยังเซิร์ฟเวอร์หรือคลาวด์"],
  "net-rx": ["รับข้อมูลจากเครือข่าย", "รับแพ็กเก็ตขาเข้าจากเครือข่ายแล้วส่งต่อให้โปรแกรมประมวลผล"],
};

function mapNodeId(actor: NarrationActor, circuit: boolean): string {
  if (!circuit) {
    if (actor === "stdin" || actor === "serial") return "stdin";
    if (actor === "stdout" || actor === "lcd") return "stdout";
    if (actor === "heap") return "heap";
    if (actor === "stack" || actor === "ram") return "stack";
    return "cpu";
  }
  if (actor === "ram" || actor === "stack" || actor === "heap") return "ram";
  if (actor === "gpio" || actor === "pwm") return "gpio";
  if (actor === "adc" || actor === "i2c" || actor === "lcd") return "adc";
  if (actor === "serial" || actor === "stdin" || actor === "stdout") return "serial";
  if (actor === "wifi" || actor === "cloud") return "wifi";
  return "cpu";
}

/** Maps ASCII StepNarration from Tier A into Thai peer narration strictly inside the UI. */
export function narrateStepTh(
  step: ExecutionStep | undefined,
  circuit: boolean,
): StepNarrationTh {
  const n = step?.narration;
  if (!n) {
    return {
      headlineTh: step
        ? `บรรทัด ${step.line}: ทำงานใน ${step.function}()`
        : "พร้อมแสดงการทำงานเบื้องหลัง",
      detailTh: step
        ? "กดถอยหรือถัดไปเพื่อดูการส่งข้อมูลระหว่างชิ้นส่วนหลักในแต่ละขั้น"
        : "กดรันโค้ดเพื่อให้เครื่องละครแสดงเส้นทางข้อมูลทีละขั้น",
      busLabelTh: circuit ? "โหมดบอร์ด ESP32" : "โหมดภาษา C มาตรฐาน",
      fromNodeId: "cpu",
      toNodeId: circuit ? "ram" : "stack",
      tone: "accent",
    };
  }
  const [opTitle, opDetail] = OP_TH[n.op];
  const fromName = ACTOR_TH[n.actorFrom];
  const toName = ACTOR_TH[n.actorTo];
  const tone: StepNarrationTh["tone"] =
    n.op === "isr-enter" || n.op === "heap-free"
      ? "warn"
      : n.busKind === "io" ||
          n.busKind === "uart" ||
          n.busKind === "wifi" ||
          n.busKind === "network" ||
          n.op === "gpio-write" ||
          n.op === "lcd-write"
        ? "pass"
        : "accent";
  const packetSuffix = n.packetLabel ? ` (${n.packetLabel})` : "";
  return {
    headlineTh: `${opTitle}: ${fromName} → ${toName}${packetSuffix}`,
    detailTh: opDetail,
    busLabelTh: BUS_TH[n.busKind],
    fromNodeId: mapNodeId(n.actorFrom, circuit),
    toNodeId: mapNodeId(n.actorTo, circuit),
    ...(n.packetLabel && { packetLabel: n.packetLabel }),
    tone,
  };
}

export interface NodeBox {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const C_NODES: readonly NodeBox[] = [
  { id: "stdin", label: "stdin", sub: "คีย์บอร์ด", x: 10, y: 28, w: 108, h: 48 },
  { id: "cpu", label: "CPU / ALU", sub: "คำนวณ", x: 146, y: 28, w: 108, h: 48 },
  { id: "stdout", label: "stdout", sub: "หน้าจอ", x: 282, y: 28, w: 108, h: 48 },
  { id: "stack", label: "RAM Stack", sub: "เฟรม/ตัวแปร", x: 64, y: 104, w: 126, h: 48 },
  { id: "heap", label: "RAM Heap", sub: "malloc/free", x: 210, y: 104, w: 126, h: 48 },
];

export const IOT_NODES: readonly NodeBox[] = [
  { id: "ram", label: "RAM", sub: "Stack/Heap", x: 10, y: 28, w: 118, h: 48 },
  { id: "cpu", label: "CPU / ISR", sub: "แกนหลัก", x: 141, y: 28, w: 118, h: 48 },
  { id: "gpio", label: "GPIO/PWM", sub: "ขาออก/อิน", x: 272, y: 28, w: 118, h: 48 },
  { id: "adc", label: "ADC1/I2C", sub: "LCD/เซนเซอร์", x: 10, y: 132, w: 118, h: 48 },
  { id: "serial", label: "UART", sub: "Serial", x: 141, y: 132, w: 118, h: 48 },
  { id: "wifi", label: "Wi-Fi", sub: "Cloud", x: 272, y: 132, w: 118, h: 48 },
];

export interface EdgeGeometry {
  d: string;
  sx: number;
  sy: number;
  mx: number;
  my: number;
  tx: number;
  ty: number;
  angle: number;
  selfLoop: boolean;
}

export interface PacketPillGeometry {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  textX: number;
  textY: number;
}

function centerOf(node: NodeBox) {
  return { cx: node.x + node.w / 2, cy: node.y + node.h / 2 };
}

/** Exact ray-from-center intersection with the rectangle's outer border. */
function borderPoint(node: NodeBox, dirX: number, dirY: number): { x: number; y: number } {
  const { cx, cy } = centerOf(node);
  const hw = node.w / 2;
  const hh = node.h / 2;
  const scale = Math.max(Math.abs(dirX) / hw, Math.abs(dirY) / hh);
  if (scale === 0) return { x: cx, y: cy };
  return { x: cx + dirX / scale, y: cy + dirY / scale };
}

export function edgePath(from: NodeBox, to: NodeBox): EdgeGeometry {
  if (from.id === to.id) {
    const { cx } = centerOf(from);
    const top = from.y;
    return {
      d: `M${cx - 14} ${top} Q${cx} ${top - 22} ${cx + 14} ${top}`,
      sx: cx - 14,
      sy: top,
      mx: cx,
      my: top - 15,
      tx: cx + 14,
      ty: top,
      angle: Math.PI / 2,
      selfLoop: true,
    };
  }
  const a = centerOf(from);
  const b = centerOf(to);
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const start = borderPoint(from, dx, dy);
  const end = borderPoint(to, -dx, -dy);
  const my =
    from.y === to.y
      ? from.y < 80
        ? 13
        : from.y - 16
      : (start.y + end.y) / 2;
  return {
    d: `M${start.x.toFixed(1)} ${start.y.toFixed(1)} L${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
    sx: start.x,
    sy: start.y,
    mx: (start.x + end.x) / 2,
    my,
    tx: end.x,
    ty: end.y,
    angle: Math.atan2(dy, dx),
    selfLoop: false,
  };
}

export function packetPillGeometry(
  label: string,
  mx: number,
  my: number,
  viewHeight: number,
): PacketPillGeometry {
  const text = clip(label, 150);
  const width = Math.max(44, Math.ceil(columnsOf(text) * COLUMN) + 16);
  const height = 20;
  const x = Math.max(4, Math.min(400 - width - 4, mx - width / 2));
  const y = Math.max(2, Math.min(viewHeight - height - 2, my - height / 2));
  return { text, x, y, width, height, textX: x + width / 2, textY: y + 14 };
}

/** Filled polygon arrowhead matching Frame.tsx Head proportions (Visual Grammar Contract). */
function ArrowTip({ tx, ty, angle, color }: { tx: number; ty: number; angle: number; color: string }) {
  const len = 8;
  const halfW = 4.5;
  const bx = tx - len * Math.cos(angle);
  const by = ty - len * Math.sin(angle);
  const nx = -Math.sin(angle) * halfW;
  const ny = Math.cos(angle) * halfW;
  return (
    <polygon
      points={`${tx.toFixed(1)},${ty.toFixed(1)} ${(bx + nx).toFixed(1)},${(by + ny).toFixed(1)} ${(bx - nx).toFixed(1)},${(by - ny).toFixed(1)}`}
      fill={color}
    />
  );
}

export interface MachineTheaterProps {
  step: ExecutionStep | undefined;
  stepIndex: number;
  totalSteps: number;
  circuit: boolean;
  defaultOpen: boolean;
}

/**
 * Compact interactive SVG machine visualizer synced 1:1 with the active ExecutionStep.
 * Open by default on Stage -1..2; collapsible on Stage 3+ to support Progressive De-Scaffolding.
 */
export function MachineTheater({
  step,
  stepIndex,
  totalSteps,
  circuit,
  defaultOpen,
}: MachineTheaterProps) {
  const [open, setOpen] = useState(defaultOpen);
  const titleId = useId();
  const narration = narrateStepTh(step, circuit);
  const nodes = circuit ? IOT_NODES : C_NODES;
  const viewHeight = circuit ? 192 : 164;
  const fromNode = nodes.find((n) => n.id === narration.fromNodeId) ?? nodes[0];
  const toNode = nodes.find((n) => n.id === narration.toNodeId) ?? nodes[0];
  const strokeColor =
    narration.tone === "warn"
      ? paint.warn
      : narration.tone === "pass"
        ? paint.pass
        : paint.accent;
  const baseLinks: readonly [string, string][] = circuit
    ? [
        ["cpu", "ram"],
        ["cpu", "gpio"],
        ["cpu", "adc"],
        ["cpu", "serial"],
        ["cpu", "wifi"],
        ["serial", "wifi"],
      ]
    : [
        ["stdin", "cpu"],
        ["cpu", "stdout"],
        ["cpu", "stack"],
        ["cpu", "heap"],
        ["stack", "heap"],
      ];
  const activeEdge = fromNode && toNode ? edgePath(fromNode, toNode) : null;
  const pill =
    activeEdge && narration.packetLabel
      ? packetPillGeometry(narration.packetLabel, activeEdge.mx, activeEdge.my, viewHeight)
      : null;

  return (
    <details
      data-slot="machine-theater"
      data-topology={circuit ? "iot" : "c"}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group min-w-0 rounded-[8px] border border-hairline bg-surface"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none md:min-h-9 [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon
          size={16}
          strokeWidth={1.5}
          aria-hidden
          className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
        <span className="shrink-0 font-medium">โรงละครเครื่องจักรเบื้องหลัง</span>
        <span className="ml-auto truncate font-mono text-xs text-ink-muted tabular-nums">
          {circuit ? "ESP32" : "C"} · ขั้น {stepIndex + 1}/{Math.max(totalSteps, 1)}
        </span>
      </summary>
      <div className="grid min-w-0 grid-cols-1 gap-3 border-t border-hairline p-3">
        <svg
          viewBox={`0 0 400 ${viewHeight}`}
          role="img"
          aria-labelledby={titleId}
          className="w-full max-w-[520px] justify-self-center font-mono [font-variant-ligatures:none]"
        >
          <title id={titleId}>{narration.headlineTh}</title>
          {baseLinks.map(([aId, bId]) => {
            const a = nodes.find((n) => n.id === aId);
            const b = nodes.find((n) => n.id === bId);
            if (!a || !b) return null;
            const ca = centerOf(a);
            const cb = centerOf(b);
            return (
              <line
                key={`${aId}-${bId}`}
                x1={ca.cx}
                y1={ca.cy}
                x2={cb.cx}
                y2={cb.cy}
                stroke={paint.line}
                strokeWidth={1}
                strokeDasharray="3 4"
              />
            );
          })}
          {nodes.map((node) => {
            const isFrom = node.id === narration.fromNodeId;
            const isTo = node.id === narration.toNodeId;
            const active = isFrom || isTo;
            return (
              <g
                key={node.id}
                data-actor={node.id}
                data-active={active || undefined}
                className="transition-colors duration-150 motion-reduce:transition-none"
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx={8}
                  fill={active ? paint.tint : paint.raised}
                  stroke={active ? strokeColor : paint.line}
                  strokeWidth={active ? 2 : 1}
                />
                <text
                  x={node.x + node.w / 2}
                  y={node.y + 21}
                  textAnchor="middle"
                  fontSize={14}
                  fill={active ? paint.ink : paint.soft}
                >
                  {node.label}
                </text>
                <text
                  x={node.x + node.w / 2}
                  y={node.y + 39}
                  textAnchor="middle"
                  fontSize={14}
                  fill={paint.muted}
                >
                  {node.sub}
                </text>
              </g>
            );
          })}
          {activeEdge && (
            <g data-bus-active={narration.busLabelTh}>
              <path d={activeEdge.d} fill="none" stroke={strokeColor} strokeWidth={2.5} />
              <ArrowTip
                tx={activeEdge.tx}
                ty={activeEdge.ty}
                angle={activeEdge.angle}
                color={strokeColor}
              />
              {pill && (
                <g>
                  <rect
                    data-packet-pill
                    x={pill.x}
                    y={pill.y}
                    width={pill.width}
                    height={pill.height}
                    rx={4}
                    fill={paint.deepest}
                    stroke={strokeColor}
                    strokeWidth={1}
                  />
                  <text
                    x={pill.textX}
                    y={pill.textY}
                    textAnchor="middle"
                    fontSize={14}
                    fill={paint.ink}
                  >
                    {pill.text}
                  </text>
                </g>
              )}
            </g>
          )}
        </svg>
        <div
          role="status"
          data-slot="machine-narration"
          className="grid gap-1 rounded-[8px] border border-hairline bg-canvas p-3 text-sm leading-6"
        >
          <p className="font-medium text-ink-primary">{narration.headlineTh}</p>
          <p className="text-ink-secondary">{narration.detailTh}</p>
          <p className="font-mono text-xs text-ink-muted">ช่องทาง: {narration.busLabelTh}</p>
        </div>
      </div>
    </details>
  );
}
