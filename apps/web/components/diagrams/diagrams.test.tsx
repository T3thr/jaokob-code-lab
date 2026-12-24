// @vitest-environment happy-dom
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { columnsOf, lanes, wrap, wrapsWhole } from "@/lib/svg";
import { BitFieldDiagram, FlowDiagram, MemoryLayoutDiagram, PinoutWiringDiagram, TimingDiagram } from ".";

const LONG_TH = "ข้อความจากตัวแปลภาษาบอกว่าที่อยู่นี้ยังไม่ได้ตั้งค่าให้ชี้ไปที่กล่องไหนเลยสักกล่องเดียว";

/** Renders the way a lesson does: on the server, with no client code. */
function draw(...diagrams: ReactElement[]) {
  document.body.innerHTML = renderToStaticMarkup(diagrams);
  const all = (selector: string) => [...document.querySelectorAll(selector)];
  return {
    all,
    texts: all("svg text").map((node) => node.textContent ?? ""),
    summary: document.querySelector("desc")?.textContent ?? "",
    edges: all("[data-edge]").map((node) => node.getAttribute("data-edge")),
    height: Number(document.querySelector("svg")?.getAttribute("viewBox")?.split(" ")[3]),
  };
}
const num = (node: Element | undefined, name: string) => Number(node?.getAttribute(name));

const memory = (cells: Parameters<typeof MemoryLayoutDiagram>[0]["cells"], rest = {}) => (
  <MemoryLayoutDiagram key="memory" title="ผังหน่วยความจำ" cells={cells} {...rest} />
);
const bits = (props: Omit<Parameters<typeof BitFieldDiagram>[0], "title">) => (
  <BitFieldDiagram key="bits" title="บิต" {...props} />
);
const flow = (props: Omit<Parameters<typeof FlowDiagram>[0], "title">) => <FlowDiagram key="flow" title="ลำดับ" {...props} />;
const timing = (props: Omit<Parameters<typeof TimingDiagram>[0], "title">) => (
  <TimingDiagram key="timing" title="สัญญาณ" {...props} />
);
const pinout = (connections: Parameters<typeof PinoutWiringDiagram>[0]["connections"], board?: string) => (
  <PinoutWiringDiagram key="pinout" title="ต่อสาย" connections={connections} board={board} />
);

const EMPTY = [memory([]), flow({ steps: [] }), timing({ signals: [] }), pinout([])];
const FULL = [
  memory(
    (["data", "padding", "pointer", "null", "freed", "highlight"] as const).map((kind) => ({ label: kind, value: LONG_TH, bytes: 4, kind })),
    { caption: LONG_TH, note: LONG_TH },
  ),
  bits({ bits: 0xa5, highlightBits: [7], groups: [{ from: 7, to: 4, label: LONG_TH }], annotations: [{ label: LONG_TH, value: LONG_TH }] }),
  flow({
    steps: (["start", "process", "decision", "isr", "end"] as const).map((kind) => ({ id: kind, label: LONG_TH, detail: LONG_TH, kind })),
    edges: [
      { from: "start", to: "process", label: LONG_TH },
      { from: "start", to: "end", label: LONG_TH },
      { from: "end", to: "start", label: LONG_TH, style: "dashed" },
    ],
  }),
  timing({
    signals: [{ name: LONG_TH, levels: [{ at: 0, high: false }, { at: 5, high: true, label: LONG_TH }] }],
    markers: [{ at: 1, label: LONG_TH }, { at: 9, label: LONG_TH }],
  }),
  pinout(
    ([undefined, "safe", "warn", "danger"] as const).map((caution) => ({ gpio: "GPIO 23", role: LONG_TH, component: LONG_TH, detail: LONG_TH, caution })),
    LONG_TH,
  ),
];

describe("every diagram", () => {
  it("is a captioned figure around one image with a title and a summary in words", () => {
    const { all } = draw(...FULL);
    expect(all("figure.not-prose > figcaption")).toHaveLength(5);
    expect(all("figure > svg[role=img]")).toHaveLength(5);
    for (const svg of all("svg")) {
      const byId = (name: string) => document.getElementById(svg.getAttribute(name) ?? "");
      expect(byId("aria-labelledby")?.tagName.toLowerCase()).toBe("title");
      expect(byId("aria-labelledby")?.parentElement).toBe(svg);
      expect(byId("aria-labelledby")?.textContent).toBe(svg.parentElement?.querySelector("figcaption > span")?.textContent);
      expect(byId("aria-describedby")?.textContent?.length).toBeGreaterThan(10);
      expect(svg.getAttribute("class")).toContain("[font-variant-ligatures:none]");
    }
  });

  it("gives every instance on a page its own ids", () => {
    const { all } = draw(memory([{ label: "a" }]), <MemoryLayoutDiagram key="again" title="อีกภาพ" cells={[{ label: "a" }]} />, ...FULL);
    const ids = all("[id]").map((node) => node.id);
    expect(ids).toHaveLength(14);
    expect(new Set(ids).size).toBe(14);
  });

  it("paints with design tokens alone and never tilts, blends or blurs", () => {
    const { all } = draw(...FULL, ...EMPTY);
    const paints = all("svg *").flatMap((node) => ["fill", "stroke"].map((name) => node.getAttribute(name)).filter((value) => value !== null));
    expect(paints.length).toBeGreaterThan(100);
    for (const value of paints) expect(value).toMatch(/^(?:none|var\(--color-[a-z-]+\))$/);
    expect(document.body.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|gradient|filter|<marker|italic|undefined|NaN|Infinity/i);
  });

  it("draws 14-unit text on a 360-unit plate, so a 283 px drawing still shows 11 px", () => {
    const { all } = draw(...FULL, ...EMPTY);
    for (const svg of all("svg")) expect(svg.getAttribute("viewBox")).toMatch(/^0 0 360 \d/);
    for (const text of all("svg text")) expect(text.getAttribute("font-size")).toBe("14");
    expect((14 * 283) / 360).toBeGreaterThanOrEqual(11);
  });

  it("wraps long Thai inside the plate without splitting a letter from its marks", () => {
    const { all, texts } = draw(...FULL);
    for (const node of all("svg text")) {
      const wide = columnsOf(node.textContent ?? "") * 8.4;
      const x = num(node, "x") - (node.getAttribute("text-anchor") === "end" ? wide : node.getAttribute("text-anchor") === "middle" ? wide / 2 : 0);
      expect(x, node.textContent ?? "").toBeGreaterThanOrEqual(-0.5);
      expect(x + wide, node.textContent ?? "").toBeLessThanOrEqual(360.5);
    }
    for (const text of texts) expect(text).not.toMatch(/^\p{M}|…/u);
  });

  it("says so when there is nothing to draw", () => {
    for (const diagram of EMPTY) expect(draw(diagram).texts).toEqual(["ยังไม่มีข้อมูลให้วาด"]);
  });
});

describe("wrap and lanes", () => {
  it("keeps every character, breaks Thai between words and long words between graphemes", () => {
    expect(wrap("กดปุ่มค้างไว้", 8.4 * 6).join("")).toBe("กดปุ่มค้างไว้");
    expect(wrap("ต่างๆ (ดูข้อ 2)", 8.4 * 5).some((line) => /^[ๆ)]|[(]$/.test(line))).toBe(false);
    expect(wrap("digitalWrite", 8.4 * 5)).toEqual(["digit", "alWri", "te"]);
    expect(wrap("", 100)).toEqual([]);
    expect(wrap("ที่นี่", 1).join("")).toBe("ที่นี่");
    expect(wrapsWhole("loop() ทำงาน", 8.4 * 6)).toBe(true);
    expect(wrapsWhole("digitalWrite", 8.4 * 5)).toBe(false);
  });

  it("shares a lane only between spans that do not touch", () => {
    expect(lanes([[0, 3], [1, 2], [4, 5], [3, 4]])).toEqual([0, 1, 0, 1]);
    expect(lanes([])).toEqual([]);
  });
});

describe("MemoryLayoutDiagram", () => {
  it("counts offsets on from the cell before, sums the bytes and draws a slot for each", () => {
    const { texts, all, summary } = draw(
      memory([{ label: "char c", value: "'A'", bytes: 1 }, { label: "padding", bytes: 3, kind: "padding" }, { label: "int n", bytes: 4, kind: "highlight" }]),
    );
    expect(texts.filter((text) => /^\d+$/.test(text))).toEqual(["0", "1", "1", "3", "4", "4"]);
    expect(texts).toContain("รวม 8 ไบต์");
    expect(all("[data-kind=padding] rect[height='6']")).toHaveLength(3);
    expect(all("[data-kind=padding] rect")[0]?.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(summary).toBe("offset 0 char c = 'A' 1 ไบต์ · offset 1 padding 3 ไบต์ ช่องเติม · offset 4 int n 4 ไบต์ จุดที่ต้องดู");
  });

  it("takes given offsets, addresses and totals as written", () => {
    const { texts } = draw(memory([{ label: "a", offset: "0x3FFB0000", bytes: 4 }, { label: "b", bytes: 4 }]));
    expect(texts).toContain("ที่อยู่");
    expect(texts).toContain("0x3FFB0004");
    expect(texts.join()).not.toContain("รวม");
    expect(draw(memory([{ label: "a", offset: 32, bytes: 4 }], { totalBytes: 1024 })).texts).toContain("รวม 1,024 ไบต์");
    // After a cell of unknown size nothing below it has a known place.
    expect(draw(memory([{ label: "a" }, { label: "b", bytes: 4 }])).texts).toEqual(["ไบต์", "a", "b", "4"]);
  });

  it("caps the slots of a long cell but still says its size", () => {
    const { all, texts } = draw(memory([{ label: "buf", bytes: 4096 }]));
    expect(all("rect").length).toBeLessThan(20);
    expect(texts).toContain("4,096");
  });

  it("marks pointer, NULL and freed by shape as well as colour", () => {
    const { all } = draw(memory([{ label: "p", kind: "pointer" }, { label: "q", kind: "null" }, { label: "r", kind: "freed" }]));
    expect(all("[data-kind=pointer] polygon")).toHaveLength(1);
    expect(all("[data-kind=null] polygon")).toHaveLength(0);
    expect(all("[data-kind=null] path")).toHaveLength(1);
    expect(all("[data-kind=freed] text")[0]?.getAttribute("text-decoration")).toBe("line-through");
  });
});

describe("BitFieldDiagram", () => {
  const digits = (props: Parameters<typeof bits>[0]) =>
    draw(bits(props)).all("[data-bit]").map((cell) => cell.querySelectorAll("text")[1]?.textContent).join("");

  it.each([
    [{ bits: 11, width: 4 as const }, "1011"],
    [{ bits: 11 }, "00001011"],
    [{ bits: 11, width: 16 as const }, "0000000000001011"],
    [{ bits: "1011", width: 8 as const }, "00001011"],
    [{ bits: "0b1010_0101" }, "10100101"],
    [{ bits: "0011 0100 0000 1111", width: 16 as const }, "0011010000001111"],
    [{ bits: "" }, "00000000"],
    [{ bits: -1 }, "11111111"],
    [{ bits: -5 }, "11111011"],
    [{ bits: 256 }, "00000000"],
    [{ bits: 0xffffffff, width: 16 as const }, "1111111111111111"],
    [{ bits: 2 ** 53, width: 4 as const }, "0000"],
    [{ bits: 5.9 }, "00000101"],
    [{ bits: Number.NaN }, "00000000"],
  ])("%j shows %s", (props, expected) => expect(digits(props)).toBe(expected));

  it("numbers bits from MSB to LSB and outlines the marked ones", () => {
    const { all } = draw(bits({ bits: 0, highlightBits: [0, 7, 99, -1] }));
    expect(all("[data-bit]").map((cell) => cell.getAttribute("data-bit"))).toEqual(["7", "6", "5", "4", "3", "2", "1", "0"]);
    expect(all("[data-marked]").map((cell) => cell.getAttribute("data-bit"))).toEqual(["7", "0"]);
  });

  it("brackets groups given either way round, lists names that do not fit and drops ones outside", () => {
    const { all, texts } = draw(
      bits({
        bits: 0,
        width: 16,
        groups: [{ from: 0, to: 7, label: "ค่า" }, { from: 15, to: 15, label: "เครื่องหมาย" }, { from: 20, to: 18, label: "นอกช่วง" }],
      }),
    );
    expect(all("[data-group]").map((group) => group.getAttribute("data-group"))).toEqual(["7-0", "15-15"]);
    expect(all("[data-group] text").map((text) => text.textContent)).toEqual(["ค่า"]);
    expect(texts).toContain("บิต 15");
    expect(texts).toContain("เครื่องหมาย");
    expect(texts).not.toContain("นอกช่วง");
  });

  it("puts overlapping groups on separate lines", () => {
    const { all } = draw(bits({ bits: 0, groups: [{ from: 7, to: 0, label: "ก" }, { from: 3, to: 0, label: "ข" }] }));
    const [a, b] = all("[data-group] text").map((text) => num(text, "y"));
    expect(a).not.toBe(b);
  });
});

describe("FlowDiagram", () => {
  const steps = ["a", "b", "c"].map((id) => ({ id, label: id }));

  it("joins the steps in order when no edges are given", () => {
    const { edges, all } = draw(flow({ steps }));
    expect(edges).toEqual(["0-1", "1-2"]);
    expect(all("[data-edge] polygon")).toHaveLength(2);
    expect(draw(flow({ steps, edges: [] })).edges).toEqual([]);
  });

  it("skips edges to unknown steps and routes the rest by direction", () => {
    const { all, edges } = draw(
      flow({
        steps,
        edges: [
          { from: "a", to: "b" },
          { from: "a", to: "nope" },
          { from: "a", to: "c", label: "ข้าม" },
          { from: "c", to: "a", label: "วนกลับ", style: "dashed" },
          { from: "b", to: "b" },
        ],
      }),
    );
    expect(edges).toEqual(["0-1", "0-2", "2-0", "1-1"]);
    expect(all("[data-edge]").map((edge) => edge.getAttribute("data-side"))).toEqual(["middle", "right", "left", "left"]);
    expect(all("[data-edge='2-0'] path")[0]?.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(all("[data-edge='0-1'] path")[0]?.getAttribute("stroke-dasharray")).toBeNull();
  });

  it("gives a shorter skip the inner lane, so edges into one step do not cross", () => {
    const { all } = draw(
      flow({ steps: [...steps, { id: "no", label: "no" }], edges: ["a", "b"].map((from) => ({ from, to: "no" })) }),
    );
    const lane = (edge: string) => Number(/H([\d.]+) V/.exec(all(`[data-edge='${edge}'] path`)[0]?.getAttribute("d") ?? "")?.[1]);
    expect(lane("1-3")).toBeLessThan(lane("0-3"));
  });

  it("keeps every step inside the plate however many edges need a lane", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, label: `ขั้นที่ ${i}` }));
    const { all } = draw(
      flow({ steps: many, edges: many.flatMap((_, i) => (i < 10 ? [{ from: "0", to: `${i + 2}` }, { from: `${i + 1}`, to: "0" }] : [])) }),
    );
    for (const box of all("[data-kind] rect")) {
      expect(num(box, "x")).toBeGreaterThanOrEqual(0);
      expect(num(box, "x") + num(box, "width")).toBeLessThanOrEqual(360);
      expect(num(box, "width")).toBeGreaterThan(100);
    }
  });

  it("runs across only while every label fits whole and edges go to the next step", () => {
    const columns = (props: Parameters<typeof flow>[0]) =>
      new Set(draw(flow({ direction: "horizontal", ...props })).all("[data-kind] rect").map((box) => num(box, "x"))).size;
    expect(columns({ steps })).toBe(3);
    expect(columns({ steps: [...steps, { id: "d", label: "d" }, { id: "e", label: "e" }] })).toBe(1);
    expect(columns({ steps: [...steps.slice(0, 2), { id: "c", label: "attachInterrupt()" }] })).toBe(1);
    expect(columns({ steps, edges: [{ from: "c", to: "a" }] })).toBe(1);
  });

  it("survives repeated ids", () => {
    expect(draw(flow({ steps: [{ id: "a", label: "x" }, { id: "a", label: "y" }] })).texts).toEqual(["x", "y"]);
  });
});

describe("TimingDiagram", () => {
  const wave = (props: Parameters<typeof timing>[0]) => draw(timing(props)).all("[data-slot=wave]")[0]?.getAttribute("d");

  it("steps between HIGH and LOW at the given times, in time order", () => {
    const levels = [{ at: 50, high: true }, { at: 0, high: false }];
    expect(wave({ total: 100, signals: [{ name: "LED", levels }] })).toMatch(/^M20 (\d+) H188 V(\d+) H356$/);
    const { summary } = draw(timing({ total: 100, unit: "us", signals: [{ name: "LED", levels }] }));
    expect(summary).toBe("LED: 0 µs LOW, 50 µs HIGH");
  });

  it("ends the axis one tick after the last change when no total is given", () => {
    const { texts } = draw(timing({ signals: [{ name: "x", levels: [{ at: 0, high: true }, { at: 1000, high: false }] }] }));
    expect(texts.filter((text) => /^[\d,]+$/.test(text)).at(-1)).toBe("1,200");
    expect(texts).toContain("เวลา (ms)");
  });

  it("drops what lies past the end, and draws a channel without levels as a name alone", () => {
    const { all, texts } = draw(
      timing({ total: 10, signals: [{ name: "ว่าง", levels: [] }, { name: "x", levels: [{ at: 0, high: true }, { at: 99, high: false }] }], markers: [{ at: 11, label: "หลุด" }, { at: 10, label: "ขอบ" }] }),
    );
    expect(all("[data-slot=marker]")).toHaveLength(1);
    expect(texts).toContain("ว่าง");
    expect(texts).not.toContain("หลุด");
  });

  it("thins the ticks of a 32-bit millis() axis so the figures never touch", () => {
    const { all } = draw(timing({ total: 2 ** 32, signals: [{ name: "millis()", levels: [{ at: 0, high: true }] }], markers: [{ at: 2 ** 32 - 1, label: "millis() rollover" }] }));
    const ticks = all("svg > text").filter((text) => /^[\d,]+$/.test(text.textContent ?? ""));
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    const spans = ticks.map((tick) => ({ x: num(tick, "x"), half: (columnsOf(tick.textContent ?? "") * 8.4) / 2 }));
    for (const [i, { x, half }] of spans.slice(1).entries()) expect((spans[i]?.x ?? 0) + (spans[i]?.half ?? 0)).toBeLessThan(x - half);
  });

  it("breaks each event line where a name or label stands, so no dash crosses a word", () => {
    const square = (...edges: number[]) => edges.map((at, i) => ({ at, high: i % 2 === 0 }));
    const drawings = [
      // Stage 5: the ISR at 2 ms falls inside "GPIO 4".
      timing({
        total: 30,
        signals: [
          { name: "GPIO 4", levels: [...square(0, 2, 4, 5, 7), { at: 8, high: false, label: "นิ่ง" }] },
          { name: "pressed", levels: [{ at: 0, high: false }, { at: 2, high: true, label: "ธงตั้ง" }, { at: 22, high: false }] },
        ],
        markers: [{ at: 2, label: "ISR" }, { at: 22, label: "อ่านซ้ำ" }],
      }),
      // Stage 2: four events, one at the very start and one in the middle of a pulse label.
      timing({
        total: 1000,
        signals: [{ name: "GPIO 4", levels: [{ at: 0, high: true, label: "ปล่อย" }, { at: 200, high: false, label: "กด" }, { at: 600, high: true, label: "ปล่อย" }] }],
        markers: [0, 400, 502, 753].map((at) => ({ at, label: "อ่าน" })),
      }),
      timing({ signals: [{ name: LONG_TH, levels: [{ at: 0, high: false }, { at: 5, high: true, label: LONG_TH }] }], markers: [{ at: 1, label: LONG_TH }, { at: 9, label: LONG_TH }] }),
    ];
    for (const [i, count] of [2, 4, 2].entries()) {
      const { all } = draw(drawings[i] as ReactElement);
      const markers = all("[data-slot=marker]");
      expect(markers).toHaveLength(count);
      const words = all("svg text").map((node) => {
        const width = columnsOf(node.textContent ?? "") * 8.4;
        const anchor = node.getAttribute("text-anchor");
        const left = num(node, "x") - (anchor === "end" ? width : anchor === "middle" ? width / 2 : 0);
        return { text: node.textContent, left, right: left + width, top: num(node, "y") - 11, bottom: num(node, "y") + 3 };
      });
      for (const marker of markers) {
        expect(marker.tagName.toLowerCase()).toBe("path");
        const parts = [...(marker.getAttribute("d") ?? "").matchAll(/M([\d.]+) ([\d.]+) V([\d.]+)/g)].map((m) => m.slice(1).map(Number));
        expect(parts.length).toBeGreaterThan(0);
        for (const [x = 0, from = 0, to = 0] of parts)
          expect(words.filter((w) => x > w.left && x < w.right && from < w.bottom && to > w.top).map((w) => w.text)).toEqual([]);
      }
    }
    // The first line really is broken, not merely elsewhere.
    expect(draw(drawings[0] as ReactElement).all("[data-slot=marker]")[0]?.getAttribute("d")?.match(/M/g)?.length).toBeGreaterThan(1);
  });

  it("lists a label that is wider than its pulse with its time", () => {
    expect(draw(timing({ total: 100, signals: [{ name: "x", levels: [{ at: 0, high: false }, { at: 98, high: true, label: "พัลส์สั้น" }] }] })).texts).toContain(
      "98 ms: พัลส์สั้น",
    );
  });
});

describe("PinoutWiringDiagram", () => {
  it("wires each pin to its part and names the caution in words", () => {
    const { all, texts, summary } = draw(
      pinout([
        { gpio: "GPIO 23", role: "OUTPUT", component: "LED แดง", detail: "220 Ω · 5.91 mA", caution: "safe" },
        { gpio: "GPIO 34", role: "ADC1", component: "POT", detail: "Input-only", caution: "warn" },
        { gpio: "GPIO 26", role: "OUTPUT", component: "คอยล์รีเลย์", caution: "danger" },
        { gpio: "GND", role: "0 V", component: "ปุ่ม" },
      ]),
    );
    expect(texts[0]).toBe("ESP32-DevKitC V4");
    expect(all("[data-caution]").map((row) => row.getAttribute("data-caution"))).toEqual(["safe", "warn", "danger", "none"]);
    expect(texts).toEqual(expect.arrayContaining(["ปลอดภัย", "ควรระวัง", "อันตราย"]));
    expect(all("[data-caution] path").map((wire) => wire.getAttribute("stroke"))).toEqual(
      ["--color-semantic-pass", "--color-semantic-warn", "--color-semantic-error", "--color-text-secondary"].map((token) => `var(${token})`),
    );
    expect(summary).toContain("GPIO 23 (OUTPUT) ต่อกับ LED แดง: 220 Ω · 5.91 mA ปลอดภัย");
  });

  it("fits Stage 5's eight pins on one 520 px screen, each caution beside its detail", () => {
    const pin = (gpio: string, role: string, component: string, detail: string, caution: "safe" | "warn" | "danger" = "safe") => ({ gpio, role, component, detail, caution });
    const { all, height } = draw(
      pinout([
        pin("GPIO 4", "INPUT_PULLUP", "BTN1 → GND", "กด = LOW"),
        pin("GPIO 16", "OUTPUT", "IN ของโมดูลรีเลย์", "LOW = ดูด"),
        pin("GPIO 17", "OUTPUT", "IN1 ของ L298N", "ทิศทาง"),
        pin("GPIO 19", "OUTPUT", "IN2 ของ L298N", "ทิศทาง"),
        pin("GPIO 18", "PWM", "ENA ของ L298N", "5 kHz 8 บิต"),
        pin("GND", "0 V ร่วม", "รีเลย์ L298N แหล่งจ่ายมอเตอร์", "ต่อถึงกันทุกตัว", "warn"),
        pin("3V3", "ไฟเลี้ยง", "VCC ฝั่งอินพุตของรีเลย์", "ไม่ใช่ 5 V", "warn"),
        pin("5V", "ไฟเลี้ยง", "JD-VCC ฝั่งคอยล์", "ห้ามเข้าขา GPIO", "danger"),
      ]),
    );
    expect(height).toBeLessThanOrEqual(520);
    // Wider than its box is no reason to grow past one screen.
    expect(all("svg")[0]?.getAttribute("class")).toContain("max-h-[520px]");
    for (const row of all("[data-caution]")) {
      const [detail, caution] = [...row.querySelectorAll("text")].slice(-2);
      expect(detail?.textContent).toMatch(/ ·$/);
      expect(num(caution, "y")).toBe(num(detail, "y"));
      expect(num(caution, "x")).toBeGreaterThanOrEqual(num(detail, "x") + columnsOf(detail?.textContent ?? "") * 8.4);
    }
  });

  it("gives the caution its own line when the detail fills one, and never shrinks a tall drawing", () => {
    const row = { gpio: "GPIO 4", role: "INPUT", component: "BTN1", detail: LONG_TH, caution: "warn" as const };
    const { all } = draw(pinout(Array.from({ length: 8 }, () => row)));
    const [detail, caution] = [...(all("[data-caution]")[0]?.querySelectorAll("text") ?? [])].slice(-2);
    expect(num(caution, "y")).toBeGreaterThan(num(detail, "y"));
    expect(all("svg")[0]?.getAttribute("class")).not.toContain("max-h-");
  });

  it("stacks rows without overlap", () => {
    const row = { gpio: "GPIO 4", role: "INPUT_PULLUP", component: LONG_TH, detail: LONG_TH };
    const boxes = draw(pinout([row, row, row])).all("[data-caution] > rect:last-of-type");
    expect(boxes).toHaveLength(3);
    for (const [i, box] of boxes.slice(1).entries())
      expect(num(boxes[i], "y") + num(boxes[i], "height")).toBeLessThan(num(box, "y"));
  });
});
