// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Parsons, seededShuffle } from "./Warmup";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SOLUTION = ["void loop() {", "  digitalWrite(23, HIGH);", "  delay(500);", "}"];
const parsons = { promptTh: "เรียงบรรทัด", solutionLines: SOLUTION };

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

const order = () => [...document.querySelectorAll("li code")].map((c) => c.textContent);

describe("seededShuffle", () => {
  it("is deterministic per seed, so server and client render the same order", () => {
    expect(seededShuffle(SOLUTION, "iot-stage-00")).toEqual(seededShuffle(SOLUTION, "iot-stage-00"));
    expect(seededShuffle(SOLUTION, "iot-stage-00").sort()).toEqual([...SOLUTION].sort());
  });

  it("never hands out the solved order", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"])
      expect(seededShuffle(SOLUTION, seed)).not.toEqual(SOLUTION);
  });
});

describe("<Parsons /> keyboard reorder", () => {
  it("hydrates without a mismatch", () => {
    const html = renderToString(<Parsons parsons={parsons} seed="s" onSolved={() => {}} />);
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => {
      root = createRoot(host);
      root.render(<Parsons parsons={parsons} seed="s" onSolved={() => {}} />);
    });
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("solves with the move buttons and reports it once checked", () => {
    const onSolved = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Parsons parsons={parsons} seed="s" onSolved={onSolved} />));
    // Selection sort through the move-up buttons only, as a keyboard user would.
    for (let target = 0; target < SOLUTION.length; target++) {
      let at = order().indexOf(SOLUTION[target] ?? "");
      while (at > target) {
        const up = document.querySelectorAll<HTMLButtonElement>('button[aria-label$=" ขึ้น"]')[at];
        act(() => up?.click());
        at--;
      }
    }
    expect(order()).toEqual(SOLUTION);
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toContain("ย้ายบรรทัด");
    act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === "ตรวจลำดับ")?.click());
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe("เรียงถูกทุกบรรทัด");
  });

  it("disables moving the first line up and the last line down", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Parsons parsons={parsons} seed="s" onSolved={() => {}} />));
    const ups = document.querySelectorAll<HTMLButtonElement>('button[aria-label$=" ขึ้น"]');
    const downs = document.querySelectorAll<HTMLButtonElement>('button[aria-label$=" ลง"]');
    expect(ups[0]?.disabled).toBe(true);
    expect(downs[downs.length - 1]?.disabled).toBe(true);
  });
});
