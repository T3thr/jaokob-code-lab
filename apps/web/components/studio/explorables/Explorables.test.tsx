// @vitest-environment happy-dom
import { VisualizerKindSchema } from "@cp/curriculum-schema";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MentalModelContext, MentalModelExplorer, MentalModelSlot, type VisualizerKind } from ".";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KINDS = VisualizerKindSchema.options;
const PREVIEWS: VisualizerKind[] = [];
const INTERACTIVE = KINDS.filter((kind) => !PREVIEWS.includes(kind));

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(kind: VisualizerKind) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<MentalModelExplorer kind={kind} />));
}
/** A control's accessible name: aria-label, else its label's or its own text. */
const nameOf = (el: Element) =>
  (el.getAttribute("aria-label") ?? (el.closest("label") ?? el).textContent ?? "").trim();
function press(name: string) {
  const all = [...document.querySelectorAll<HTMLElement>("button, input[type=radio]")];
  const found = all.find((el) => nameOf(el) === name);
  if (!found) throw new Error(`no control "${name}" in ${all.map(nameOf).join(" | ")}`);
  act(() => found.click());
}
function slide(value: number) {
  const input = document.querySelector<HTMLInputElement>("input[type=range]");
  if (!input) throw new Error("no slider");
  act(() => {
    // React tracks the value property, so the native setter is what a real drag looks like to it.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
      input,
      `${value}`,
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const status = () => document.querySelector("[role=status]")?.textContent ?? "";
const drawing = (i = 0) => document.querySelectorAll("svg[role=img] > title")[i]?.textContent ?? "";
const page = () => document.body.textContent ?? "";

describe("every explorable", () => {
  it("covers all 13 interactive kinds with 0 previews", () => {
    expect(INTERACTIVE).toHaveLength(13);
    expect(PREVIEWS).toHaveLength(0);
  });

  it.each(KINDS)("%s stays labelled, NaN-free and dash-free through every control", (kind) => {
    mount(kind);
    const check = () => {
      const html = document.body.innerHTML;
      expect(html).not.toMatch(/NaN|undefined|Infinity|\u2014/);
      expect(html).not.toMatch(/#[0-9a-f]{3,8}\b(?=["; ])/i);
      const clone = document.body.cloneNode(true) as HTMLElement;
      for (const codeEl of clone.querySelectorAll("code")) codeEl.remove();
      const plainText = (clone.textContent ?? "").replaceAll("!=", "");
      expect(plainText, kind).not.toContain("!");
      for (const svgNode of document.querySelectorAll("svg text, svg title")) {
        expect((svgNode.textContent ?? "").replaceAll("!=", ""), kind).not.toContain("!");
      }
      expect(status().length).toBeGreaterThan(10);
      for (const svg of document.querySelectorAll("svg[role=img]")) {
        const title = document.getElementById(svg.getAttribute("aria-labelledby") ?? "");
        expect(title?.textContent?.length).toBeGreaterThan(10);
      }
    };
    check();
    const controls = "button, input[type=radio]";
    const count = document.querySelectorAll(controls).length;
    expect(count > 0).toBe(!PREVIEWS.includes(kind));
    // Twice over, by position: a control may swap the ones after it.
    for (let i = 0; i < count * 2; i++) {
      const all = document.querySelectorAll<HTMLElement>(controls);
      const el = all[i % all.length] as HTMLElement;
      expect(nameOf(el), kind).not.toBe("");
      act(() => el.click());
      check();
    }
    for (const el of document.querySelectorAll("button, label:has(input[type=radio])"))
      expect(el.className, nameOf(el)).toMatch(/min-h-1[124]\b/);
  });

  it.each(KINDS)("%s renders on the server and hydrates cleanly", (kind) => {
    const host = document.createElement("div");
    host.innerHTML = renderToString(<MentalModelExplorer kind={kind} />);
    document.body.append(host);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => {
      root = createRoot(host);
      root.render(<MentalModelExplorer kind={kind} />);
    });
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("bits-and-ascii", () => {
  it("adds a bit's weight to the value and follows it to hex and ASCII", () => {
    mount("bits-and-ascii");
    expect(status()).toContain("64 + 1 = 65");
    press("บิต 1 น้ำหนัก 2");
    expect(status()).toContain("64 + 2 + 1 = 67");
    expect(page()).toContain("0x43");
    expect(drawing()).toContain("'C'");
  });

  it("flips A and a with bit 5, and names what is not a letter", () => {
    mount("bits-and-ascii");
    press("สลับตัวพิมพ์ใหญ่-เล็ก (บิต 32)");
    expect(status()).toContain("= 97");
    press("สลับตัวพิมพ์ใหญ่-เล็ก (บิต 32)");
    expect(status()).toContain("= 65");
    press("ตั้งค่าเป็น '\\n'");
    expect(page()).toContain("0x0A");
    press("บิต 7 น้ำหนัก 128");
    expect(page()).toContain("นอก ASCII");
  });
});

describe("stdin-buffer", () => {
  it('hands the leftover newline to "%c"', () => {
    mount("stdin-buffer");
    press("ถัดไป");
    expect(drawing()).toContain("n เท่ากับ 42");
    expect(drawing()).toContain("เหลือ \\n A \\n");
    press("ถัดไป");
    expect(drawing()).toContain("c เท่ากับ 10");
  });

  it('skips it with " %c", and starts over when the format changes', () => {
    mount("stdin-buffer");
    press("ถัดไป");
    press('scanf(" %c")');
    expect(page()).toContain("ขั้น 1/4");
    for (let i = 0; i < 3; i++) press("ถัดไป");
    expect(drawing()).toContain("c เท่ากับ 65");
    press("เริ่มใหม่");
    expect(drawing()).toContain("c ยังไม่ถูกเขียน");
  });
});

describe("branch-path", () => {
  it.each([
    [100, "ไปที่ A"],
    [80, "ไปที่ A"],
    [79, "ไปที่ B+"],
    [70, "ไปที่ B"],
    [69, "else"],
  ])("sends score %i to %s", (score, out) => {
    mount("branch-path");
    slide(score);
    expect(drawing().endsWith(out) || drawing().includes(`คือ ${out}`)).toBe(true);
  });

  it("jumps to a case or to default", () => {
    mount("branch-path");
    press("switch");
    expect(drawing()).toContain("case 2: ไปที่ Withdraw");
    press("9");
    expect(drawing()).toContain("default");
  });

  it("shows = always true and == comparing", () => {
    mount("branch-path");
    press("= กับ ==");
    expect(drawing()).toContain("x = 5 ไปที่ ทำใน if");
    press("==");
    expect(drawing()).toContain("คือ else");
    press("5");
    expect(drawing()).toContain("x == 5 ไปที่ ทำใน if");
  });

  it("shows 2 & 1 false where 2 && 1 is true", () => {
    mount("branch-path");
    press("& กับ &&");
    expect(status()).toContain("0010 & 0001 = 0000");
    expect(drawing()).toContain("คือ else");
    press("&&");
    expect(drawing()).toContain("2 && 1 ไปที่ ทำใน if");
  });
});

describe("call-stack", () => {
  it("changes the copy first, and main only once the return value is stored", () => {
    mount("call-stack");
    press("ถัดไป");
    press("ถัดไป");
    expect(drawing()).toBe(
      "Call stack: main() มี balance 1000 ด้านบนคือ deposit() มี balance 1500 และ amount 500",
    );
    press("ถัดไป");
    expect(drawing()).toContain("main() มี balance 1000 ค่าที่คืนกลับมาคือ 1500");
    press("ถัดไป");
    expect(drawing()).toBe("Call stack: main() มี balance 1500");
    press("ย้อนกลับ");
    expect(drawing()).toContain("balance 1000");
    for (let i = 0; i < 9; i++) press("ถัดไป");
    expect(drawing()).toBe("Call stack: main() มี balance 1200");
  });
});

describe("bits-and-ohms", () => {
  it.each([
    ["47 Ω", "27.66", true],
    ["220 Ω", "5.91", false],
    ["330 Ω", "3.94", false],
    ["1000 Ω", "1.30", false],
  ])("%s lets %s mA through", (ohms, current, danger) => {
    mount("bits-and-ohms");
    press(ohms);
    expect(status()).toContain(`${current} mA`);
    expect(status().includes("ห้ามต่อแบบนี้บนบอร์ดจริง")).toBe(danger);
  });

  it("drops to zero on LOW, even with 47 Ω", () => {
    mount("bits-and-ohms");
    press("47 Ω");
    press("LOW 0 V");
    expect(drawing()).toContain("กระแส 0.00 มิลลิแอมป์ LED ดับ");
    expect(status()).not.toContain("เกิน");
  });
});

describe("stack-heap", () => {
  it("places every field and the 3-byte tail of the 44-byte struct", () => {
    mount("stack-heap");
    const fields = [...document.querySelectorAll("button")].map(nameOf);
    expect(fields).toEqual([
      "char a[32] เริ่มที่ offset 0 ขนาด 32 ไบต์",
      "int b เริ่มที่ offset 32 ขนาด 4 ไบต์",
      "float c เริ่มที่ offset 36 ขนาด 4 ไบต์",
      "bool d เริ่มที่ offset 40 ขนาด 1 ไบต์",
      "padding เริ่มที่ offset 41 ขนาด 3 ไบต์",
    ]);
    press(fields[2] as string);
    expect(status()).toContain("offset 36 ถึง 39");
    expect(drawing()).toContain("&myData + 36");
    // 27.0f really is 00 00 D8 41 in little-endian IEEE 754.
    expect([...new Uint8Array(new Float32Array([27]).buffer)]).toEqual([0, 0, 0xd8, 0x41]);
  });
});

describe("bitwise-leds", () => {
  it("walks one LED with 1 << step", () => {
    mount("bitwise-leds");
    for (const [step, gpio] of [26, 27, 25, 33].entries()) {
      press(`${step}`);
      expect(drawing()).toContain(`LED ที่ติดคือ GPIO ${gpio} ปุ่ม`);
    }
  });

  it("inverts all four while BTN1 pulls GPIO 4 LOW, and masks one bit", () => {
    mount("bitwise-leds");
    expect(status()).toContain("0010 & 0010 = 0010");
    press("กด BTN1 ค้าง (^ 0b1111)");
    expect(drawing()).toContain("GPIO 33, GPIO 25, GPIO 26 ปุ่ม BTN1 กดอยู่ GPIO 4 อ่านได้ LOW");
    expect(status()).toContain("0010 ^ 1111 = 1101");
    expect(status()).toContain("1101 & 0010 = 0000");
    press("0b0100");
    expect(status()).toContain("1101 & 0100 = 0100");
  });
});

describe("fsm-timeline", () => {
  it("loses a tap inside delay(2000) and catches it with millis()", () => {
    mount("fsm-timeline");
    expect(drawing(0)).toContain("พลาดการกด");
    expect(drawing(1)).toContain("เห็นการกด");
    slide(3600);
    expect(drawing(0)).toContain("พลาดการกด");
    slide(3700);
    expect(drawing(0)).toContain("เห็นการกด");
  });

  it("breaks now >= nextAt across the 2^32 wrap, but not the signed difference", () => {
    mount("fsm-timeline");
    expect(page()).not.toContain("ผิด");
    press("ใกล้จุดวนรอบ 2³²");
    expect(page()).toContain("4,294,967,156, 50");
    expect(page()).toContain("จริง (ผิด: ยังไม่ถึงนัด)");
    expect(page()).toContain("-190 เท็จ (ถูก)");
    press("200 ms");
    expect(page()).toContain("50, 50");
    expect(page()).toContain("0 จริง (ถูก)");
    expect(page()).not.toContain("ผิด");
  });
});

describe("protocol-frame", () => {
  it("switches across MQTT TLS 8883, MQTT Plain 1883, HTTP REST, ESP-NOW 44 B, and Backoff 1->8 s", () => {
    mount("protocol-frame");
    expect(status()).toContain("8883");
    expect(drawing()).toContain("TLS 8883");

    press("MQTT Plain 1883");
    expect(status()).toContain("1883");
    expect(drawing()).toContain("NO ENC");

    press("HTTP REST");
    expect(status()).toContain("Idempotent");
    expect(status()).toContain("POST");
    expect(drawing()).toContain("POST");

    press("ESP-NOW 44 B");
    expect(status()).toContain("87 B");
    expect(status()).toContain("44 B");
    expect(drawing()).toContain("87 ไบต์");

    press("Backoff 1->8 s");
    expect(status()).toContain("1000UL << shift");
    expect(status()).toContain("8,000");
    expect(drawing()).toContain("Exponential Backoff");
  });
});

describe("isr-latency", () => {
  it("warns on tick budget overrun, missing IRAM_ATTR, non-volatile flag, and race condition caveat", () => {
    mount("isr-latency");
    expect(status()).toContain("ปลอดภัย");
    expect(status()).toContain("race condition");
    expect(status()).toContain("critical section");
    press("1200 µs");
    expect(status()).toContain("เกินงบ");
    press("IRAM_ATTR: เปิดอยู่");
    expect(status()).toContain("Flash");
    press("volatile: เปิดอยู่");
    expect(status()).toContain("ไม่มี volatile");
  });
});

describe("l298n-hbridge", () => {
  it("switches H-Bridge states, clarifies discrete Q1+Q3 shoot-through, and tracks flyback diode safety", () => {
    mount("l298n-hbridge");
    expect(status()).toContain("หมุนตามเข็ม");
    press("CCW 0/1");
    expect(status()).toContain("หมุนทวนเข็ม");
    press("Brake 1/1");
    expect(status()).toContain("เบรกไฟฟ้า");
    press("Shoot-Through");
    expect(status()).toContain("ลัดวงจร");
    expect(status()).toContain("Discrete H-Bridge");
    expect(status()).toContain("Short Brake");
    press("Flyback Diode: ต่อครบ (ปลอดภัย)");
    expect(status()).toContain("ถอด Flyback Diode");
    expect(document.body.textContent).not.toContain("No flyback!");
  });
});

describe("adc-pwm-i2c", () => {
  it("maps 12-bit ADC to flat/pulsed PWM waveforms, labels GPIO 26 as ADC2, and raises WiFi conflict", () => {
    mount("adc-pwm-i2c");
    expect(status()).toContain("2048/4095");
    expect(document.querySelector('[data-pwm-wave="pulse"]')).not.toBeNull();
    slide(0);
    expect(document.querySelector('[data-pwm-wave="low"]')).not.toBeNull();
    slide(4095);
    expect(status()).toContain("100%");
    expect(document.querySelector('[data-pwm-wave="high"]')).not.toBeNull();
    press("GPIO 26 (ADC2)");
    expect(document.querySelector("svg")?.textContent).toContain("ADC2 4095");
    expect(document.querySelector("svg")?.textContent).not.toContain("ADC1 4095");
    press("Wi-Fi: ปิดอยู่");
    expect(status()).toContain("ข้อขัดแย้งฮาร์ดแวร์");
    expect(drawing()).toContain("ข้อขัดแย้ง ADC2");
    expect(document.querySelector('[data-pwm-wave="low"]')).not.toBeNull();
  });
});

describe("multifile-linker", () => {
  it("simulates include guards, static vs extern, and ODR duplicate symbols", () => {
    mount("multifile-linker");
    expect(status()).toContain("external linkage");
    press("static int count");
    expect(status()).toContain("internal linkage");
    press("duplicate (ODR)");
    expect(status()).toContain("duplicate symbol");
    press("#ifndef guard: เปิดอยู่");
    expect(status()).toContain("redefinition");
  });
});

describe("<MentalModelSlot />", () => {
  it("renders what the Studio hands down, and nothing without it", () => {
    expect(renderToString(<MentalModelSlot />)).toBe("");
    const html = renderToString(
      <MentalModelContext value={<MentalModelExplorer kind="call-stack" />}>
        <MentalModelSlot />
      </MentalModelContext>,
    );
    expect(html).toContain("not-prose");
    expect(html).toContain("กองเฟรมของตู้ ATM");
  });
});
