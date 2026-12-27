// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodeAnatomy } from "./CodeAnatomy";
import { CompareCode } from "./CompareCode";
import { IpoPlanner } from "./IpoPlanner";
import { StepWalkthrough } from "./StepWalkthrough";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(node));
  return host;
}

describe("4 data-driven MDX primitives (FR-P35-MEDIA-001)", () => {
  it("StepWalkthrough steps forward/back/reset and highlights matching lines", () => {
    const host = mount(
      <StepWalkthrough
        title="ไล่ค่าตัวแปร"
        code={"int a = 1;\na = a + 2;\nreturn a;"}
        steps={[
          { titleTh: "เริ่ม", line: 1, stateSummaryTh: "a = 1", explanationTh: "สร้างตัวแปร a" },
          { titleTh: "บวกเพิ่ม", line: 2, stateSummaryTh: "a = 3", explanationTh: "บวกค่า 2" },
          { titleTh: "คืนค่า", line: 3, stateSummaryTh: "return 3", explanationTh: "จบฟังก์ชัน" },
        ]}
      />,
    );
    expect(host.textContent).toContain("ขั้น 1/3");
    expect(host.querySelector('[data-highlighted="true"]')?.textContent).toContain("int a = 1;");
    const btn = (label: RegExp) =>
      [...host.querySelectorAll("button")].find((b) => label.test(b.textContent ?? "")) as HTMLButtonElement;
    act(() => btn(/^ถัดไป/).click());
    expect(host.textContent).toContain("ขั้น 2/3");
    expect(host.querySelector('[data-highlighted="true"]')?.textContent).toContain("a = a + 2;");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("a = 3");
    act(() => btn(/^เริ่มใหม่/).click());
    expect(host.textContent).toContain("ขั้น 1/3");
    for (const el of host.querySelectorAll("button")) expect(el.className).toMatch(/min-h-11\b/);
    expect(host.innerHTML).not.toMatch(/\u2014|\$|#[0-9a-f]{3,8}\b(?=["; ])/i);
  });

  it("CompareCode switches between paired, left, and right views cleanly", () => {
    const host = mount(
      <CompareCode
        title="เทียบ -O0 กับ -O2"
        left={{ labelTh: "แบบ -O0", badgeTh: "ช้า", tone: "warn", code: "int x = 1;", noteTh: "ไม่ตัดคำสั่ง" }}
        right={{ labelTh: "แบบ -O2", badgeTh: "เร็ว", tone: "pass", code: "return 1;", noteTh: "พับค่าคงที่" }}
        verdictTh="ระวัง UB ใต้ -O2"
      />,
    );
    expect(host.querySelectorAll("article")).toHaveLength(2);
    const radios = host.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    act(() => radios[1]?.click());
    expect(host.querySelectorAll("article")).toHaveLength(1);
    expect(host.textContent).toContain("แบบ -O0");
    act(() => radios[2]?.click());
    expect(host.querySelectorAll("article")).toHaveLength(1);
    expect(host.textContent).toContain("แบบ -O2");
    for (const el of host.querySelectorAll("label")) expect(el.className).toMatch(/min-h-11\b/);
  });

  it("CodeAnatomy inspects tokens and renders Variable Lifeline timeline", () => {
    const host = mount(
      <CodeAnatomy
        title="ชำแหละฟังก์ชัน"
        code={"int main(void) {\n  int n = 5;\n  return n;\n}"}
        parts={[
          { id: "ret", token: "int", line: 1, roleTh: "ชนิดค่าคืน", detailTh: "คืนจำนวนเต็ม" },
          { id: "var", token: "n", line: 2, roleTh: "ตัวแปรท้องถิ่น", detailTh: "อยู่บน Stack" },
        ]}
        lifelines={[{ name: "n", scopeTh: "main()", bornLine: 2, endLine: 4, storage: "stack" }]}
      />,
    );
    expect(host.querySelector('[data-slot="variable-lifelines"]')?.textContent).toContain("Stack");
    const buttons = host.querySelectorAll<HTMLButtonElement>("button");
    act(() => buttons[1]?.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("ตัวแปรท้องถิ่น");
    expect(host.querySelector('[data-highlighted="true"]')?.textContent).toContain("int n = 5;");
  });

  it("IpoPlanner scores classifications and resets cleanly", () => {
    const host = mount(
      <IpoPlanner
        title="วางแผน IPO"
        promptTh="จัดกลุ่มขั้นตอน"
        items={[
          { id: "i1", labelTh: "อ่านค่าจากปุ่ม", bucket: "input", reasonTh: "รับสัญญาณเข้า" },
          { id: "i2", labelTh: "คูณแรงดัน", bucket: "process" },
          { id: "i3", labelTh: "สั่ง LED ติด", bucket: "output" },
        ]}
      />,
    );
    const groups = host.querySelectorAll("fieldset");
    act(() => groups[0]?.querySelectorAll("button")[0]?.click());
    act(() => groups[1]?.querySelectorAll("button")[1]?.click());
    act(() => groups[2]?.querySelectorAll("button")[0]?.click());
    const checkBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "ตรวจแผน IPO") as HTMLButtonElement;
    const resetBtn = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("เริ่มใหม่")) as HTMLButtonElement;
    act(() => checkBtn.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("ได้ 2/3 รายการ");
    act(() => groups[2]?.querySelectorAll("button")[2]?.click());
    act(() => checkBtn.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("ได้ 3/3 รายการ");
    act(() => resetBtn.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("เลือกแล้ว 0/3 รายการ");
    expect(host.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(0);

    act(() => root?.render(<IpoPlanner title="ว่าง" promptTh="ไม่มี" items={[]} />));
    expect(host.querySelector('[data-slot="ipo-planner"]')).toBeNull();
  });

  it("hydrates all 4 primitives cleanly from SSR output", () => {
    const nodes = [
      <StepWalkthrough key="s" title="S" steps={[{ titleTh: "1", stateSummaryTh: "a", explanationTh: "b" }]} />,
      <CompareCode key="c" title="C" left={{ labelTh: "L", code: "a", noteTh: "n" }} right={{ labelTh: "R", code: "b", noteTh: "n" }} />,
      <CodeAnatomy key="a" title="A" code="int x;" parts={[{ id: "p", token: "x", line: 1, roleTh: "r", detailTh: "d" }]} />,
      <IpoPlanner key="i" title="I" promptTh="p" items={[{ id: "x", labelTh: "l", bucket: "input" }]} />,
    ];
    for (const node of nodes) {
      const host = document.createElement("div");
      host.innerHTML = renderToString(node);
      document.body.append(host);
      const err = vi.spyOn(console, "error").mockImplementation(() => {});
      act(() => {
        root = createRoot(host);
        root.render(node);
      });
      expect(err).not.toHaveBeenCalled();
      err.mockRestore();
      act(() => root?.unmount());
      root = null;
      host.remove();
    }
  });
});
