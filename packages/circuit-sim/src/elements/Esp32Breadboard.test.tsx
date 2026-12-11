import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { HalPinCommand } from "../hal/esp32-hal.ts";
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
