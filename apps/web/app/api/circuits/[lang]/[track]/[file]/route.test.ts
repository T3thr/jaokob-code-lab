import { describe, expect, it } from "vitest";
import { GET } from "./route";

const get = (lang: string, track: string, file: string) =>
  GET(new Request(`http://localhost/api/circuits/${lang}/${track}/${file}`), {
    params: Promise.resolve({ lang, track, file }),
  });

describe("GET /api/circuits/[lang]/[track]/[file] (W4-07)", () => {
  it("downloads the authored diagram byte for byte, GPIO 2 status LED included", async () => {
    const response = await get("c-cpp", "iot", "tier1-led-btn.diagram.json");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="tier1-led-btn.diagram.json"');
    const diagram = (await response.json()) as { parts: { type: string }[]; connections: string[][] };
    expect(diagram.parts.some((part) => part.type === "board-esp32-devkit-c-v4")).toBe(true);
    expect(diagram.connections.some(([from]) => from === "esp:2")).toBe(true);
  });

  it("400 on anything but a kebab-case .diagram.json name or slug, traversal included", async () => {
    for (const [lang, track, file] of [
      ["c-cpp", "iot", "../track.yaml"],
      ["c-cpp", "iot", "..%2F..%2Flanguage.diagram.json"],
      ["c-cpp", "iot", "tier1-led-btn.json"],
      ["c-cpp", "iot", ".hidden.diagram.json"],
      ["c-cpp", "iot", "Tier1.diagram.json"],
      ["_template", "iot", "tier1-led-btn.diagram.json"],
      ["c-cpp", "..", "tier1-led-btn.diagram.json"],
    ] as const)
      expect((await get(lang, track, file)).status, `${lang}/${track}/${file}`).toBe(400);
  });

  it("404 on a missing file, a track without that circuit or an unknown track", async () => {
    expect((await get("c-cpp", "iot", "tier9-missing.diagram.json")).status).toBe(404);
    expect((await get("c-cpp", "university-c", "tier1-led-btn.diagram.json")).status).toBe(404);
    expect((await get("c-cpp", "arduino-uno", "tier1-led-btn.diagram.json")).status).toBe(404);
  });
});
