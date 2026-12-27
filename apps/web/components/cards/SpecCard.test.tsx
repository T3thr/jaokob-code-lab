import type { Card } from "@cp/curriculum-schema";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadCards } from "@/lib/curriculum";
import { SpecCard } from "./SpecCard";

const PHASE_1 = [
  "CARD-C-BRANCH-SWITCH",
  "CARD-C-MODULAR-FUNC",
  "CARD-C-SCANF-BUFFER",
  "CARD-C-STDIO-PRINTF",
  "CARD-FLOW-MILLIS-GUARD",
  "CARD-FSM-SOS",
  "CARD-HW-RESISTOR-220",
  "CARD-MEM-ALIGNMENT-44B",
  "CARD-OP-BITMASK",
  "CARD-OP-BITSHIFT",
  "CARD-OP-NOT",
  "CARD-OP-SIZEOF",
  "CARD-TYPE-BIT-BYTE",
];

const PHASE_2 = [
  "CARD-BUS-ADC1-GPIO34",
  "CARD-BUS-I2C-LCD",
  "CARD-BUS-PWM-LEDC",
  "CARD-HW-FLYBACK-DIODE",
  "CARD-HW-L298N-HBRIDGE",
  "CARD-HW-LDR-DIVIDER",
  "CARD-HW-NODEMCU-TO-ESP32",
  "CARD-ISR-IRAM-ATTR",
  "CARD-ISR-VOLATILE",
  "CARD-MEM-SAFE-COPY",
  "CARD-PTR-CALLBACK",
  "CARD-STRUCT-TABLE",
];
const PHASE_3 = [
  "CARD-DEFENSE-ZERO-DEFECT",
  "CARD-PROTO-ESPNOW-87B",
  "CARD-PROTO-HTTP-IDEMPOTENT",
  "CARD-PROTO-MQTT-QOS",
  "CARD-PROTO-TLS-8883",
];
const CATALOG = [...PHASE_1, ...PHASE_2, ...PHASE_3].sort();

const cards = loadCards("c-cpp");
const render = (card: Card) => renderToStaticMarkup(<SpecCard card={card} unlocked />);
const figure = (html: string) => html.match(/<figure[\s\S]*<\/figure>/)?.[0] ?? "";
const svg = (html: string) => html.match(/<svg[\s\S]*<\/svg>/)?.[0] ?? "";
const byId = (id: string) => {
  const card = cards.find((c) => c.id === id);
  if (!card) throw new Error(`missing ${id}`);
  return figure(render(card));
};

describe("<SpecCard /> per-card IC-datasheet diagrams (Batch 1.7.5)", () => {
  it("the 30 Phase 1, Phase 2 and Phase 3 cards each draw their own diagram, never a shared placeholder", () => {
    expect(cards.map((c) => c.id).sort()).toEqual(CATALOG);
    const drawn = cards.map((card) => svg(render(card)));
    expect(new Set(drawn).size).toBe(CATALOG.length);
    for (const card of cards) {
      const html = figure(render(card));
      expect(html).toContain(`data-diagram="${card.id}"`);
      expect(html).toContain(`role="img" aria-labelledby="${card.id}-diagram"`);
      expect(html).toMatch(new RegExp(`<title id="${card.id}-diagram">[^<]{20,}</title>`));
      expect(html).not.toMatch(/undefined|NaN|null/);
      expect(html).toMatch(/<figcaption[^>]*>[^<]+<\/figcaption>/);
    }
  });

  it("borrowed numbers stay on their own card: 0x17 and 220 Ω no longer decorate unrelated cards", () => {
    for (const card of cards) {
      const html = svg(render(card));
      if (card.id !== "CARD-TYPE-BIT-BYTE" && card.id !== "CARD-C-STDIO-PRINTF") expect(html).not.toContain("0x17");
      if (card.id !== "CARD-HW-RESISTOR-220") expect(html).not.toContain("220 Ω");
    }
  });

  it("draws the exact technical values from each card's summary", () => {
    expect(byId("CARD-TYPE-BIT-BYTE")).toContain("16 + 4 + 2 + 1 = 23");
    expect(byId("CARD-TYPE-BIT-BYTE")).toContain("0x17 = 0b0001 0111 = 23");
    expect(byId("CARD-HW-RESISTOR-220")).toContain("I = (3.3 − 2.0) ÷ 220 ≈ 5.91 mA");
    expect(byId("CARD-HW-RESISTOR-220")).toContain("แดง แดง น้ำตาล ทอง");
    expect(byId("CARD-C-STDIO-PRINTF")).toContain("0x%X");
    expect(byId("CARD-C-STDIO-PRINTF")).toContain("3.14159");
    expect(byId("CARD-C-SCANF-BUFFER")).toContain("&quot; %c&quot;");
    // Filled byte slots per type on the ILP32 scale: char 1, int 4, float 4, double 8.
    const rows = byId("CARD-OP-SIZEOF").split("<g>").slice(1);
    expect(rows.map((row) => row.match(/fill="var\(--color-bg-raised\)"/g)?.length)).toEqual([1, 4, 4, 8]);
    expect(byId("CARD-MEM-ALIGNMENT-44B")).toContain("sizeof(struct_message) = 44");
    expect(byId("CARD-C-BRANCH-SWITCH")).toContain("พิมพ์ BC");
    expect(byId("CARD-OP-BITMASK")).toContain("1011 &amp; ~0010");
    expect(byId("CARD-OP-BITSHIFT")).toContain("1U &lt;&lt; 31");
    // ~ works on the int-promoted value; 0xFE is that result stored back in 8 bits, and says so.
    expect(byId("CARD-OP-NOT")).toMatch(/\(uint8_t\)~x<\/text>.*0xFE/s);
    expect(byId("CARD-OP-NOT")).not.toMatch(/>\s*~x\s*</);
    expect(byId("CARD-FLOW-MILLIS-GUARD")).toContain("0xFFFFFFF0");
    expect(byId("CARD-FLOW-MILLIS-GUARD")).toContain("0x00000010");
    expect(byId("CARD-FSM-SOS")).toContain("6800");
  });

  it("Phase 2 diagrams carry the pins and numbers their summaries state", () => {
    expect(byId("CARD-PTR-CALLBACK")).toContain("void (*handler)(int);");
    // Same pins, in the same order, as BENCH_TIER1 LED2 to LED5.
    expect([...byId("CARD-STRUCT-TABLE").matchAll(/>(26|27|25|33)</g)].map((m) => m[1])).toEqual(["26", "27", "25", "33"]);
    expect(byId("CARD-MEM-SAFE-COPY")).toContain("len == sizeof(myData)");
    expect(byId("CARD-ISR-VOLATILE")).toContain("volatile ≠ atomic");
    expect(byId("CARD-ISR-IRAM-ATTR")).toContain("void IRAM_ATTR onPress()");
    expect(byId("CARD-HW-FLYBACK-DIODE")).toContain("V = -L × (dI ÷ dt)");
    expect(byId("CARD-HW-L298N-HBRIDGE")).toContain("GPIO 17 · 19 · 18");
    expect(byId("CARD-HW-NODEMCU-TO-ESP32")).toMatch(/A0 0–1023.*GPIO 34 0–4095/s);
    expect(byId("CARD-BUS-ADC1-GPIO34")).toContain("V = raw × 3.3 ÷ 4095");
    for (const [ohms, raw] of [[1, 372], [10, 2048], [100, 3723]] as const) {
      expect(Math.round((4095 * ohms) / (10 + ohms))).toBe(raw);
      expect(byId("CARD-HW-LDR-DIVIDER")).toContain(`>${raw}<`);
    }
    expect((0x27).toString(2).padStart(7, "0")).toBe("0100111");
    expect(byId("CARD-BUS-I2C-LCD")).toContain("0x27");
    expect(byId("CARD-BUS-PWM-LEDC")).toContain("ledcAttach(18, 5000, 8)");
    const defense = byId("CARD-DEFENSE-ZERO-DEFECT");
    for (const piece of ["Why 4", "Edge 4", "Trace 2", "≥ 8/10"]) {
      expect(defense).toContain(piece);
    }
    expect(byId("CARD-PROTO-MQTT-QOS")).toContain("PUB → ACK");
    expect(byId("CARD-PROTO-MQTT-QOS")).toContain("QoS 1");
    expect(byId("CARD-PROTO-HTTP-IDEMPOTENT")).toContain("Idempotent");
    expect(byId("CARD-PROTO-HTTP-IDEMPOTENT")).toContain("POST/PUT");
    expect(byId("CARD-PROTO-ESPNOW-87B")).toContain("87 B");
    expect(byId("CARD-PROTO-ESPNOW-87B")).toContain("≤ 250 B");
    expect(byId("CARD-PROTO-TLS-8883")).toContain("setCACert");
    expect(byId("CARD-PROTO-TLS-8883")).toContain("TLS 1.3");
  });

  it("the SOS waveform follows SOS_PATTERN[18]: one level segment per step over 6800 ms", () => {
    const points = byId("CARD-FSM-SOS").match(/<polyline points="([^"]+)"/)?.[1]?.split(" ") ?? [];
    expect(points).toHaveLength(36);
    expect(points[0]).toBe("8,22");
    expect(points.at(-1)).toBe("232,46");
    // Step 6 starts at 1600 ms with the LED on: the first dash of O.
    expect(points[12]).toBe(`${Math.round((8 + (1600 * 224) / 6800) * 10) / 10},22`);
  });

  it("a future card without a drawing falls back to a neutral one for its visualKind", () => {
    const base = cards[0] as Card;
    for (const visualKind of ["bit-diagram", "truth-table", "resistor-band", "waveform", "code-snippet"] as const) {
      const html = figure(render({ ...base, id: "CARD-FUTURE-PHASE-2", visualKind }));
      expect(html).toContain(`data-diagram="fallback:${visualKind}"`);
      expect(html).toContain('role="img"');
      expect(html).not.toMatch(/0x17|220 Ω|5\.91/);
    }
  });

  it("keeps the evidence tier as a datasheet tag with a spoken label, and locked cards say how to open them", () => {
    const card = cards[0] as Card;
    const unlocked = render(card);
    expect(unlocked).toContain('<span class="sr-only">หลักฐานระดับ </span>E3');
    const locked = renderToStaticMarkup(<SpecCard card={card} unlocked={false} />);
    expect(locked).toContain("(ยังล็อก)");
    expect(locked).toContain(`ผ่านชุดตรวจของ Stage ${card.stageNumber}`);
  });

  it("names one stage throughout when a track opens the card at another stage than the card's own", () => {
    const card = cards[0] as Card;
    const lesson = { href: "/learn/elsewhere", stageNumber: card.stageNumber + 1 };
    for (const unlocked of [true, false]) {
      const html = renderToStaticMarkup(<SpecCard card={card} unlocked={unlocked} lesson={lesson} />);
      const stages = [...html.matchAll(/Stage (?:<!-- -->)?(\d+)/g)].map(([, stage]) => Number(stage));
      expect(new Set(stages)).toEqual(new Set([lesson.stageNumber]));
    }
  });
});
