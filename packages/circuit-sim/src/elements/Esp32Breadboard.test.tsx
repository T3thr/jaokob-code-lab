import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BENCH_TIER2_PINS,
  type HalHardwareEvent,
  type HalPinCommand,
} from "../hal/esp32-hal.ts";
import { loadWokwiElements } from "./Esp32Breadboard.tsx";
import { Esp32Breadboard } from "./index.ts";

const blinkHigh: HalPinCommand[] = [
  { op: "pinMode", pin: 23, mode: "OUTPUT" },
  { op: "digitalWrite", pin: 23, level: "HIGH" },
  { op: "pinMode", pin: 4, mode: "INPUT_PULLUP" },
];

describe("<Esp32Breadboard /> (server render, no DOM)", () => {
  it("renders the 38-pin board, 5 LEDs with resistors, the GPIO 4 button, telemetry and export", () => {
    const html = renderToStaticMarkup(<Esp32Breadboard pinCommands={blinkHigh} />);
    expect(html.match(/<wokwi-led /g)).toHaveLength(5);
    expect(html.match(/<wokwi-resistor /g)).toHaveLength(5);
    expect(html.match(/<wokwi-pushbutton /g)).toHaveLength(1);
    expect(html.match(/<circle /g)).toHaveLength(38);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("5.91 mA");
    expect(html).toContain("ส่งออก diagram.json (Bench Tier 1)");
    expect(html).toContain("E3 · ผลจากการจำลอง");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain('role="alert"');
  });

  it("shows the circuit-alert banner for unsafe pins", () => {
    const html = renderToStaticMarkup(
      <Esp32Breadboard pinCommands={[{ op: "pinMode", pin: 34, mode: "OUTPUT" }]} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("input-only-pin");
  });
});

// Codex review regression proof (#8, #13, #14, #15).
describe("<Esp32Breadboard /> review fixes", () => {
  it("#8 marks the component module and the barrel as client modules", () => {
    for (const file of ["./Esp32Breadboard.tsx", "./index.ts"]) {
      expect(
        readFileSync(new URL(file, import.meta.url), "utf8").startsWith('"use client";\n'),
      ).toBe(true);
    }
  });

  it("#13 resolves false when an element chunk fails, true when all load", async () => {
    const failing = [() => Promise.reject(new Error("offline")), () => Promise.resolve({})];
    const throwing = [
      () => {
        throw new Error("blocked");
      },
    ];
    await expect(loadWokwiElements(failing)).resolves.toBe(false);
    await expect(loadWokwiElements(throwing)).resolves.toBe(false);
    await expect(loadWokwiElements([() => Promise.resolve({})])).resolves.toBe(true);
  });

  it("#14 gives every board its own title id", () => {
    const html = renderToStaticMarkup(
      <>
        <Esp32Breadboard />
        <Esp32Breadboard />
      </>,
    );
    const ids = [...html.matchAll(/<title id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`aria-labelledby="${id}"`);
    expect(html).not.toContain("esp32-board-title");
  });

  it("#14 draws every SVG label at 11 px or more, inside the 360-unit board", () => {
    const html = renderToStaticMarkup(<Esp32Breadboard pinCommands={blinkHigh} />);
    expect(html).toContain('viewBox="0 0 360 360" width="360" height="360"');
    const labels = [
      ...html.matchAll(
        /<text x="([\d.]+)" y="[\d.]+" text-anchor="(start|middle|end)" font-size="(\d+)"[^>]*>([^<]+)<\/text>/g,
      ),
    ];
    expect(labels).toHaveLength(38 + 7 + 2);
    for (const [, x, anchor, size, text = ""] of labels) {
      expect(Number(size)).toBeGreaterThanOrEqual(11);
      // Monospace advance is 0.6 em; the label must stay inside 0–360 whatever its anchor.
      const width = text.length * 0.6 * Number(size);
      const left = Number(x) - (anchor === "end" ? width : anchor === "middle" ? width / 2 : 0);
      expect(left, text).toBeGreaterThanOrEqual(0);
      expect(left + width, text).toBeLessThanOrEqual(360);
    }
  });

  it("#14 keeps chip and pin-tag padding on the 4 px grid", () => {
    const html = renderToStaticMarkup(<Esp32Breadboard pinCommands={blinkHigh} />);
    expect(html).toContain("padding:4px 8px");
    expect(html).not.toMatch(/padding:\s*\d*[13579]px|padding:\s*2px/);
  });

  it("#15 shows the runner's final virtual time", () => {
    expect(
      renderToStaticMarkup(<Esp32Breadboard pinCommands={blinkHigh} elapsedMs={1001} />),
    ).toContain("millis() = 1001");
  });
});

describe("<Esp32Breadboard benchTier={2} /> (DR-W6-003)", () => {
  const drive = (pin: number, level: "HIGH" | "LOW"): HalPinCommand[] => [
    { op: "pinMode", pin, mode: "OUTPUT" },
    { op: "digitalWrite", pin, level },
  ];
  const events: HalHardwareEvent[] = [
    { device: "ledc", op: "attach", pin: 18, frequency: 5000, resolutionBits: 8 },
    { device: "ledc", op: "write", pin: 18, duty: 191 },
    { device: "lcd", op: "init", address: 0x27 },
    { device: "lcd", op: "backlight", address: 0x27 },
    { device: "lcd", op: "print", address: 0x27, text: "Temp 25" },
  ];
  const running = renderToStaticMarkup(
    <Esp32Breadboard
      benchTier={2}
      pinCommands={[...drive(16, "LOW"), ...drive(17, "HIGH"), ...drive(19, "LOW")]}
      hardwareEvents={events}
      analogLevels={{ 34: 4095 }}
    />,
  );
  const idle = renderToStaticMarkup(<Esp32Breadboard benchTier={2} />);

  it("adds nothing to the default bench", () => {
    const html = renderToStaticMarkup(<Esp32Breadboard pinCommands={blinkHigh} />);
    expect(html).toBe(renderToStaticMarkup(<Esp32Breadboard benchTier={1} pinCommands={blinkHigh} />));
    expect(html).not.toMatch(/Bench Tier 2|type="range"|wokwi-(?:potentiometer|photoresistor|lcd)/);
  });

  it("reads the sensors, LCD, relay and motor out as text", () => {
    for (const text of [
      "4095 จาก 4095 · 3.30 V",
      "2048 จาก 4095 · 1.65 V",
      "LCD 16×2 แบบ I2C",
      "0x27 · ไฟหลังจอเปิด",
      `Temp 25${" ".repeat(9)}\n${" ".repeat(16)}`,
      "ทำงาน (IN เป็น LOW) · COM ต่อกับ NO",
      "หมุนตามเข็มนาฬิกา · ความเร็ว 75%",
      "PWM 75%",
      "ส่งออก diagram.json (Bench Tier 2)",
    ])
      expect(running).toContain(text);
    expect(idle).toContain("ไม่ทำงาน · COM ต่อกับ NC");
    expect(idle).toContain("จอยังว่าง เริ่มด้วย lcd.init() ที่ 0x27 หรือ 0x3F");
    expect(idle).not.toContain('role="alert"');
  });

  it("offers labelled 0–4095 sliders at least 44 px tall for GPIO 34 and 35", () => {
    const sliders = idle.match(/<input type="range"[^>]*>/g) ?? [];
    expect(sliders).toHaveLength(2);
    for (const [i, gpio] of [34, 35].entries()) {
      expect(sliders[i]).toContain('min="0" max="4095" step="1"');
      expect(sliders[i]).toMatch(new RegExp(`aria-label="[^"]*GPIO ${gpio}"`));
      expect(sliders[i]).toContain("aria-valuetext=");
      expect(sliders[i]).toContain("min-height:44px");
    }
  });

  it("hides the Wokwi drawings from assistive tech and the tab order", () => {
    for (const tag of ["wokwi-potentiometer", "wokwi-photoresistor-sensor", "wokwi-lcd1602"])
      expect(idle).toMatch(new RegExp(`<(?:span|div) aria-hidden="true" inert=""[^>]*><${tag} `));
  });

  it("tags the Tier 2 pins on the board and keeps every SVG label at 11 px, inside its drawing", () => {
    for (const gpio of BENCH_TIER2_PINS)
      expect(idle).toMatch(new RegExp(`font-size="11"[^>]*>GPIO ${gpio}</text>`));
    const drawings = idle.match(/<svg [\s\S]*?<\/svg>/g) ?? [];
    expect(drawings).toHaveLength(3);
    for (const svg of drawings) {
      const limit = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]);
      expect(svg).toContain(`width="${limit}"`);
      const labels = [
        ...svg.matchAll(
          /<text x="([\d.]+)" y="[\d.]+" text-anchor="(start|middle|end)" font-size="(\d+)"[^>]*>([^<]+)</g,
        ),
      ];
      expect(labels).toHaveLength(svg.match(/<text /g)?.length ?? 0);
      for (const [, x, anchor, size, text = ""] of labels) {
        expect(Number(size)).toBeGreaterThanOrEqual(11);
        const width = text.length * 0.6 * Number(size);
        const left = Number(x) - (anchor === "end" ? width : anchor === "middle" ? width / 2 : 0);
        expect(left, text).toBeGreaterThanOrEqual(0);
        expect(left + width, text).toBeLessThanOrEqual(limit);
      }
    }
  });

  it("titles each drawing uniquely and uses design tokens only", () => {
    const ids = [...idle.matchAll(/<title id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    for (const html of [idle, running]) {
      expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|[Gg]radient|filter|box-shadow|<animate|\u2014/);
    }
    for (const file of ["./Tier2Devices.tsx", "./styles.ts"])
      expect(readFileSync(new URL(file, import.meta.url), "utf8")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|<iframe/);
  });
});

describe("<Esp32Breadboard requiredPins /> (DR-W14-001)", () => {
  const STAGE_5 = [4, 16, 17, 18, 19];
  const STAGE_6 = [34, 35, 17, 18, 19, 21, 22];
  const render = (props: Parameters<typeof Esp32Breadboard>[0]) =>
    renderToStaticMarkup(<Esp32Breadboard {...props} />);
  /** What shows at once, and what waits inside the fold. */
  const split = (html: string) => {
    const folded = /<details>[\s\S]*<\/details>/.exec(html)?.[0] ?? "";
    return { shown: html.replace(folded, ""), folded };
  };
  const NAMES = {
    leds: "<wokwi-led ",
    btn1: "<wokwi-pushbutton ",
    pot: "POT-1",
    ldr: ">LDR<",
    lcd: "LCD 16×2 แบบ I2C",
    relay: "รีเลย์ Opto + 1N4007",
    motor: "L298N + มอเตอร์ DC",
  };
  const found = (html: string) =>
    Object.entries(NAMES).flatMap(([id, text]) => (html.includes(text) ? [id] : []));

  it("folds nothing when left out, or on a Tier 1 bench whatever the lesson lists", () => {
    for (const benchTier of [1, 2] as const) {
      const html = render({ benchTier });
      expect(html).toBe(render({ benchTier, requiredPins: undefined }));
      expect(html).not.toContain("<details");
    }
    expect(render({ benchTier: 1, requiredPins: [23] })).toBe(render({ benchTier: 1 }));
  });

  it("puts Stage 5's button, relay and motor first and folds the rest", () => {
    const { shown, folded } = split(render({ benchTier: 2, requiredPins: STAGE_5 }));
    expect(found(shown)).toEqual(["btn1", "relay", "motor"]);
    expect(found(folded)).toEqual(["leds", "pot", "ldr", "lcd"]);
    expect(folded).toContain("อุปกรณ์อื่นบนบอร์ด</summary>");
    expect(folded.match(/<wokwi-led /g)).toHaveLength(5);
  });

  it("puts Stage 6's sensors, LCD and motor first, and shows every device exactly once", () => {
    const html = render({ benchTier: 2, requiredPins: STAGE_6 });
    const { shown, folded } = split(html);
    expect(found(shown)).toEqual(["pot", "ldr", "lcd", "motor"]);
    expect(found(folded)).toEqual(["leds", "btn1", "relay"]);
    expect(html.match(/type="range"/g)).toHaveLength(2);
    expect(html.match(/<wokwi-pushbutton /g)).toHaveLength(1);
  });

  it("shows LEDs a lesson lists beside the board, and no fold when it uses everything", () => {
    const { shown, folded } = split(render({ benchTier: 2, requiredPins: [23, 26] }));
    expect(shown.match(/<wokwi-led /g)).toHaveLength(2);
    expect(folded.match(/<wokwi-led /g)).toHaveLength(3);
    const every = [23, 26, 27, 25, 33, 4, ...BENCH_TIER2_PINS];
    expect(render({ benchTier: 2, requiredPins: every })).toBe(render({ benchTier: 2 }));
  });

  it("keeps package jargon out of what the learner reads", () => {
    const html = render({ benchTier: 2 });
    expect(html).not.toContain("cp-");
    expect(html).toContain("รีเลย์, L298N และมอเตอร์เป็นอุปกรณ์เฉพาะของโต๊ะทดลองนี้");
  });
});

describe("<Esp32Breadboard benchTier={3} /> Network Inspector (FR-P3-NET-001)", () => {
  it("renders packet table, TLS/Plaintext badges, flood warning, and interactive Blynk controls without hex colors", () => {
    const html = renderToStaticMarkup(
      <Esp32Breadboard
        benchTier={3}
        networkEvents={[
          { atMs: 0, step: 1, protocol: "mqtt", action: "setServer", target: "tls.example:8883", secure: true },
          {
            atMs: 10,
            step: 2,
            protocol: "mqtt",
            action: "publish",
            target: "plain.example:1883",
            payload: "1",
            secure: false,
            warningCode: "mqtt-plaintext-1883",
          },
          {
            atMs: 20,
            step: 3,
            protocol: "blynk",
            action: "virtualWrite",
            target: "V4",
            payload: "1",
            warningCode: "blynk-flood-rate-limit",
          },
        ]}
        blynkInputs={[{ kind: "virtual", pin: 0, value: 1 }]}
        onBlynkInputsChange={() => {}}
      />,
    );
    expect(html).toContain('aria-label="Virtual ESP32 Bench Tier 3"');
    expect(html).toContain("ตัวตรวจแพ็กเก็ตเครือข่าย");
    expect(html).toContain("TLS 8883");
    expect(html).toContain("Plaintext 1883");
    expect(html).toContain("blynk-flood-rate-limit");
    expect(html).toContain("Blynk V0: ON");
    expect(html).toContain("Analog Pin 4");
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|[Gg]radient|box-shadow|\u2014/);
  });

  it("hides Blynk controls on ThingSpeak-only runs and obeys explicit showBlynkControls (EC1)", () => {
    const thingSpeakOnly = [
      { atMs: 0, step: 1, protocol: "thingspeak" as const, action: "writeFields", target: "channel:1", status: 200 },
    ];
    const autoHidden = renderToStaticMarkup(
      <Esp32Breadboard benchTier={3} networkEvents={thingSpeakOnly} onBlynkInputsChange={() => {}} />,
    );
    expect(autoHidden).toContain("ThingSpeak");
    expect(autoHidden).not.toContain("แผงจำลองคำสั่ง Blynk");

    const forcedHidden = renderToStaticMarkup(
      <Esp32Breadboard
        benchTier={3}
        networkEvents={[{ atMs: 0, step: 1, protocol: "blynk", action: "begin", target: "blynk.cloud" }]}
        blynkInputs={[{ kind: "virtual", pin: 0, value: 1 }]}
        showBlynkControls={false}
        onBlynkInputsChange={() => {}}
      />,
    );
    expect(forcedHidden).not.toContain("แผงจำลองคำสั่ง Blynk");

    const forcedShown = renderToStaticMarkup(
      <Esp32Breadboard
        benchTier={3}
        networkEvents={thingSpeakOnly}
        showBlynkControls={true}
        onBlynkInputsChange={() => {}}
      />,
    );
    expect(forcedShown).toContain("แผงจำลองคำสั่ง Blynk");
  });
});
