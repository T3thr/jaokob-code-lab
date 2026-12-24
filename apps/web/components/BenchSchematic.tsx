import { JaoKobLotusMark, JaoKobPortrait } from "@cp/mascot-jaokob/react";

const ink = "var(--color-text-secondary)";
const muted = "var(--color-text-muted)";
const high = "var(--color-voltage-high)";
const low = "var(--color-voltage-low)";

/**
 * The three previews share one grid cell and only change visibility, so picking a track moves nothing. The picked
 * radio drives them through :has() on the page's `group/home`, which already works in the server's HTML.
 */
const VIEW = {
  memory:
    "col-start-1 row-start-1 group-has-[[data-mode=code-and-circuit]:checked]/home:invisible group-has-[[data-mode=hybrid]:checked]/home:invisible",
  circuit:
    "invisible col-start-1 row-start-1 group-has-[[data-mode=code-and-circuit]:checked]/home:visible",
  hybrid:
    "invisible col-start-1 row-start-1 group-has-[[data-mode=hybrid]:checked]/home:visible",
};

const BITS = [0, 1, 0, 1, 0, 0, 1, 1];

/** Standard C, Stage 0: one char as source, as the byte that holds it and as what printf shows. */
function MemorySchematic() {
  return (
    <svg
      viewBox="0 0 400 272"
      role="img"
      aria-labelledby="memory-title"
      className="w-full font-mono [font-variant-ligatures:none]"
    >
      <title id="memory-title">
        โปรแกรมภาษา C Stage 0: ตัวแปร c เก็บตัวอักษร S ไว้ในหน่วยความจำ 1 ไบต์ เป็นบิต 0101 0011 มีค่า 83 แล้ว printf
        พิมพ์ออกคอนโซลเป็น S = 83 = 0x53
      </title>
      <rect
        x={12}
        y={12}
        width={376}
        height={60}
        rx={8}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <text x={28} y={36} fontSize={14} fill="var(--color-text-primary)">
        {"char c = 'S';"}
      </text>
      <text x={28} y={58} fontSize={14} fill="var(--color-text-primary)">
        {'printf("%c = %d = 0x%X", c, c, c);'}
      </text>
      <path d="M64 72 V92" stroke="var(--color-accent-primary)" strokeWidth={2} />
      <path d="M60 90 H68 L64 98 Z" fill="var(--color-accent-primary)" />
      <text x={64} y={120} textAnchor="middle" fontSize={14} fill="var(--color-accent-ink)">
        c
      </text>
      <text x={64} y={142} textAnchor="middle" fontSize={14} fill={muted}>
        1 ไบต์
      </text>
      {BITS.map((bit, i) => {
        const weight = 2 ** (7 - i);
        return (
          <g key={weight}>
            <rect
              x={124 + i * 32}
              y={96}
              width={32}
              height={32}
              fill={bit ? high : "var(--color-bg-canvas)"}
              stroke="var(--color-border-strong)"
            />
            <text
              x={140 + i * 32}
              y={117}
              textAnchor="middle"
              fontSize={14}
              fill={bit ? "var(--color-bg-surface)" : low}
            >
              {bit}
            </text>
            <text x={140 + i * 32} y={146} textAnchor="middle" fontSize={14} fill={bit ? ink : muted}>
              {weight}
            </text>
          </g>
        );
      })}
      <text x={12} y={176} fontSize={14} fill="var(--color-text-primary)">
        64 + 16 + 2 + 1 = 83 = 0x53
      </text>
      <line x1={12} x2={388} y1={192} y2={192} stroke="var(--color-border-hairline)" />
      <rect x={12} y={208} width={376} height={52} rx={8} fill="var(--color-bg-deepest)" />
      <text x={28} y={239} fontSize={14} fill="var(--color-text-primary)">
        S = 83 = 0x53
      </text>
      <text x={372} y={239} textAnchor="end" fontSize={14} fill={muted}>
        stdout
      </text>
    </svg>
  );
}

/** ESP32, Stage 0's real circuit: GPIO 23 → 220 Ω → LED1 → GND at 5.91 mA over its 500 ms logic trace. */
function CircuitSchematic() {
  return (
    <svg
      viewBox="0 0 400 272"
      role="img"
      aria-labelledby="circuit-title"
      className="w-full font-mono [font-variant-ligatures:none]"
    >
      <title id="circuit-title">
        วงจร Stage 0: ขา GPIO 23 ของ ESP32 ต่อผ่านตัวต้านทาน 220 โอห์มไปยัง LED1 แล้วลงกราวด์ กระแสราว
        5.91 มิลลิแอมป์ ใต้วงจรเป็นสัญญาณลอจิกที่สลับ HIGH และ LOW ทุก 500 มิลลิวินาที
      </title>
      <rect
        x={12}
        y={24}
        width={104}
        height={124}
        rx={8}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <rect x={32} y={60} width={64} height={48} rx={4} fill="var(--color-bg-deepest)" />
      <text x={64} y={89} textAnchor="middle" fontSize={14} fill={muted}>
        ESP32
      </text>
      <rect
        x={124}
        y={28}
        width={80}
        height={24}
        rx={4}
        fill="none"
        stroke="var(--color-accent-primary)"
      />
      <text x={164} y={45} textAnchor="middle" fontSize={14} fill="var(--color-accent-ink)">
        GPIO 23
      </text>
      <path d="M116 64 H196" stroke={high} strokeWidth={2} fill="none" />
      <circle cx={116} cy={64} r={4} fill={high} />
      <rect
        x={196}
        y={54}
        width={64}
        height={20}
        rx={6}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <rect x={206} y={54} width={6} height={20} fill="var(--color-semantic-error)" />
      <rect x={218} y={54} width={6} height={20} fill="var(--color-semantic-error)" />
      <rect x={230} y={54} width={6} height={20} fill={high} />
      <rect x={246} y={54} width={6} height={20} fill="var(--color-semantic-warn)" />
      <text x={228} y={96} textAnchor="middle" fontSize={14} fill={ink}>
        220 Ω
      </text>
      <path d="M260 64 H300" stroke={high} strokeWidth={2} fill="none" />
      <path d="M300 52 L300 76 L324 64 Z" fill={high} />
      <path d="M324 52 V76" stroke={high} strokeWidth={2} />
      {/* Two light rays: the LED is on, drawn as a schematic symbol, not as a glow. */}
      <path
        d="M310 44 L318 36 M318 48 L326 40"
        stroke={high}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <text x={312} y={96} textAnchor="middle" fontSize={14} fill={ink}>
        LED1
      </text>
      <path d="M324 64 H372 V128 H116" stroke={low} strokeWidth={2} fill="none" />
      <circle cx={116} cy={128} r={4} fill={low} />
      <text x={348} y={120} textAnchor="middle" fontSize={14} fill={ink}>
        GND
      </text>
      <text x={12} y={176} fontSize={14} fill="var(--color-text-primary)">
        I = (3.3 − 2.0) ÷ 220 ≈ 5.91 mA
      </text>
      <line x1={12} x2={388} y1={192} y2={192} stroke="var(--color-border-hairline)" />
      <text x={12} y={216} fontSize={14} fill={muted}>
        HIGH
      </text>
      <text x={12} y={248} fontSize={14} fill={muted}>
        LOW
      </text>
      <polyline
        points="56,244 56,212 128,212 128,244 200,244 200,212 272,212 272,244 344,244 344,212 388,212"
        fill="none"
        stroke={high}
        strokeWidth={2}
      />
      {[0, 500, 1000, 1500, 2000].map((ms, i) => (
        <text key={ms} x={56 + i * 72} y={268} textAnchor="middle" fontSize={14} fill={muted}>
          {ms}
        </text>
      ))}
    </svg>
  );
}

const LETTERS = ["A", "B", "C", "D", "E"];

/** Lab manual: Lab 3's letters straight from their ASCII codes, over the pin name Lab 5 will need. */
function HybridSchematic() {
  return (
    <svg
      viewBox="0 0 400 272"
      role="img"
      aria-labelledby="hybrid-title"
      className="w-full font-mono [font-variant-ligatures:none]"
    >
      <title id="hybrid-title">
        แล็บ 303203: ลูปที่บวก x ตั้งแต่ 0 ถึง 4 เข้ากับรหัสของ A ได้รหัส 65 ถึง 69 และพิมพ์เป็น A B C D E
        ด้านล่างเทียบชื่อขา D4 ของบอร์ด NodeMCU กับขา GPIO 2 ของ ESP32
      </title>
      <rect
        x={12}
        y={12}
        width={376}
        height={60}
        rx={8}
        fill="var(--color-bg-raised)"
        stroke="var(--color-border-strong)"
      />
      <text x={28} y={36} fontSize={14} fill="var(--color-text-primary)">
        {"for (x = 0; x < 5; x++)"}
      </text>
      <text x={44} y={58} fontSize={14} fill="var(--color-text-primary)">
        {"printf(\"%c \", 'A' + x);"}
      </text>
      {LETTERS.map((letter, x) => (
        <g key={letter}>
          <rect
            x={12 + x * 77}
            y={92}
            width={68}
            height={36}
            rx={4}
            fill="var(--color-bg-canvas)"
            stroke="var(--color-border-strong)"
          />
          <text x={46 + x * 77} y={115} textAnchor="middle" fontSize={14} fill={high}>
            {letter}
          </text>
          <text x={46 + x * 77} y={146} textAnchor="middle" fontSize={14} fill={muted}>
            {65 + x}
          </text>
        </g>
      ))}
      <text x={12} y={176} fontSize={14} fill="var(--color-text-primary)">
        {"'A' + 4 = 65 + 4 = 69 = 'E'"}
      </text>
      <line x1={12} x2={388} y1={192} y2={192} stroke="var(--color-border-hairline)" />
      {[
        { x: 12, name: "D4", board: "NodeMCU V.3" },
        { x: 236, name: "GPIO 2", board: "ESP32" },
      ].map(({ x, name, board }) => (
        <g key={board}>
          <rect
            x={x}
            y={208}
            width={152}
            height={52}
            rx={8}
            fill="var(--color-bg-deepest)"
          />
          <text x={x + 76} y={230} textAnchor="middle" fontSize={14} fill="var(--color-text-primary)">
            {name}
          </text>
          <text x={x + 76} y={250} textAnchor="middle" fontSize={14} fill={muted}>
            {board}
          </text>
        </g>
      ))}
      <path d="M172 234 H224" stroke="var(--color-accent-primary)" strokeWidth={2} />
      <path d="M222 230 V238 L230 234 Z" fill="var(--color-accent-primary)" />
    </svg>
  );
}

/**
 * The home page's craft moment: what Stage 0 of the picked track really shows, as a field-notebook schematic,
 * with JaoKob at the edge of the bench looking left at it. Labels are 14 units in a 400-wide viewBox, so
 * they stay ≥ 11 px at 390 px.
 */
export function BenchSchematic() {
  return (
    <figure className="overflow-hidden rounded-[16px] border border-hairline bg-surface">
      <div className="grid p-4 md:p-6">
        <div data-view="memory" className={`${VIEW.memory} grid content-start gap-3`}>
          <MemorySchematic />
          <figcaption className="text-xs leading-5 text-ink-muted">
            บิตที่เป็น 1 มีน้ำหนักรวมกันได้ 83 ซึ่งเป็นรหัส ASCII ของตัว S · ค่าชุดนี้มาจากตัวจำลองในเบราว์เซอร์
          </figcaption>
        </div>
        <div data-view="circuit" className={`${VIEW.circuit} grid content-start gap-3`}>
          <CircuitSchematic />
          <figcaption className="text-xs leading-5 text-ink-muted">
            ตัวเลขชุดนี้มาจากบอร์ดจำลอง ถ้าวัดบนบอร์ดจริง กระแสจะอยู่ราว 5.0 ถึง 6.8 mA แล้วแต่ LED
            แต่ละดวง · แกนเวลาของสัญญาณเป็นมิลลิวินาที
          </figcaption>
        </div>
        <div data-view="hybrid" className={`${VIEW.hybrid} grid content-start gap-3`}>
          <HybridSchematic />
          <figcaption className="text-xs leading-5 text-ink-muted">
            แล็บ 1 ถึง 4 พิมพ์ผลบนคอนโซลแบบภาพบน ส่วนชื่อขาด้านล่างจะได้ใช้ตอนต่อบอร์ดในแล็บ 5
          </figcaption>
        </div>
      </div>

      <div className="flex flex-col items-end border-t border-hairline bg-deepest pl-4 md:flex-row md:gap-2 md:pl-6">
        <blockquote className="relative mt-4 mr-4 min-w-0 self-stretch rounded-[12px] bg-surface p-4 md:my-4 md:mr-0 md:flex-1 md:self-center">
          <span
            aria-hidden="true"
            className="absolute right-16 -bottom-1.5 size-3 rotate-45 bg-surface md:top-8 md:-right-1.5 md:bottom-auto"
          />
          <div className="grid text-sm leading-6">
            <p className={VIEW.memory}>
              อ๊บ... ตัว S ที่เธอเห็นบนจอ ข้างในเครื่องคือสวิตช์แปดตัวแบบนี้เอง บทแรกเราจะสั่งพิมพ์มันออกมาด้วยกัน
              ถ้าติดตรงไหนบอกกบได้เลย กบจะชวนคิดทีละขั้นจนเธอเจอคำตอบเอง
            </p>
            <p className={VIEW.circuit}>
              อ๊บ... วงจรแรกของเธออยู่ตรงนี้แล้ว พอเขียนโค้ดสั่งขา GPIO 23 ได้ถูก ไฟ LED ดวงนี้ก็จะสว่างขึ้นมา
              ถ้าติดตรงไหนบอกกบได้เลย กบจะชวนคิดทีละขั้นจนเธอเจอคำตอบเอง
            </p>
            <p className={VIEW.hybrid}>
              อ๊บ... เปิดสมุดแล็บ 303203 แล้วมานั่งข้างกบได้เลย เราจะรันทีละการทดลอง ดูว่าทำไมผลถึงออกมาแบบนั้น
              แล้วเขียนใหม่ให้ตรงมาตรฐานด้วยกัน ถ้าติดตรงไหนบอกกบได้ทุกเมื่อ
            </p>
          </div>
          <footer className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
            <JaoKobLotusMark />
            เจ้ากบ เพื่อนร่วมแล็บประจำโต๊ะนี้
          </footer>
        </blockquote>
        {/* 3x screens are phones, where size-32 draws 128 px. A width query here loses a race with the
            phone viewport on first load, and the 1024 px master gets fetched as well. */}
        <JaoKobPortrait
          size={176}
          sizes="(min-resolution: 2.5dppx) 128px, 176px"
          className="mt-2 size-32 shrink-0 md:mt-0 md:size-44"
        />
      </div>
    </figure>
  );
}
