// @vitest-environment happy-dom
import { emptyResult, runCpp } from "@cp/code-runner";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { analyzeBuildPipeline, BuildPipelineTheater } from "./BuildPipelineTheater";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("<BuildPipelineTheater />", () => {
  it("analyzes 5 stations dynamically for multi-file C code and switches station details", () => {
    const code = '#include <stdio.h>\n#include "helper.h"\n#define LIMIT 5\nint main(void) { return helper(); }\n';
    const files = {
      "helper.h": "int helper(void);\n",
      "helper.c": "int helper(void) { return 0; }\n",
    };
    const result = runCpp({ executionProfile: "standard-c", sourceCode: code, files });
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <BuildPipelineTheater code={code} files={files} mode="standard-c" result={result} />,
      ),
    );
    const buttons = host.querySelectorAll<HTMLButtonElement>("button[data-station]");
    expect(buttons).toHaveLength(5);
    expect(host.querySelectorAll("button[data-node]")).toHaveLength(0);
    // Clean run auto-focuses the Runtime station.
    expect(host.querySelector('button[data-station="runtime"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("ทำงานครบ");

    act(() => host.querySelector<HTMLButtonElement>('button[data-station="source"]')?.click());
    expect(host.textContent).toContain("helper.h");
    expect(host.textContent).toContain("helper.c");

    act(() => host.querySelector<HTMLButtonElement>('button[data-station="preprocess"]')?.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("#include 2 รายการ");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("#define 1 ตัว");

    act(() => host.querySelector<HTMLButtonElement>('button[data-station="linker"]')?.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("helper.c");

    act(() => host.querySelector<HTMLButtonElement>('button[data-station="runtime"]')?.click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain("ทำงานครบ");
    expect(host.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b(?=["; ])/i);
  });

  it("flags preprocessor, compiler, linker, and runtime errors at their exact stations", () => {
    const base = { code: "void setup() {}\nvoid loop() {}\n", mode: "arduino-esp32" as const };
    const req = { executionProfile: "arduino-esp32" as const, sourceCode: base.code };

    const pre = analyzeBuildPipeline({
      ...base,
      result: { ...emptyResult(req), diagnostics: [{ severity: "error", code: "unsupported-header", message: "no hdr", line: 1, column: 1 }] },
    });
    expect(pre.find((s) => s.id === "preprocess")?.status).toBe("error");

    const link = analyzeBuildPipeline({
      ...base,
      result: { ...emptyResult(req), diagnostics: [{ severity: "error", code: "link", message: "undefined symbol: foo", line: 0, column: 0 }] },
    });
    expect(link.find((s) => s.id === "linker")?.status).toBe("error");

    const rt = analyzeBuildPipeline({
      ...base,
      result: { ...emptyResult(req), diagnostics: [{ severity: "error", code: "division-by-zero", message: "div 0", line: 2, column: 1 }] },
    });
    expect(rt.find((s) => s.id === "runtime")?.status).toBe("error");
  });

  it("auto-focuses the error station on a new RunResult while keeping manual tab clicks working", () => {
    const code = "int main(void) { return 0; }\n";
    const req = { executionProfile: "standard-c" as const, sourceCode: code };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);

    act(() =>
      root?.render(<BuildPipelineTheater code={code} mode="standard-c" result={null} />),
    );
    expect(host.querySelector('button[data-station="source"]')?.getAttribute("aria-pressed")).toBe("true");

    const linkErr = {
      ...emptyResult(req),
      diagnostics: [{ severity: "error" as const, code: "undefined-reference", message: "no foo", line: 0, column: 0 }],
    };
    act(() =>
      root?.render(<BuildPipelineTheater code={code} mode="standard-c" result={linkErr} />),
    );
    expect(host.querySelector('button[data-station="linker"]')?.getAttribute("aria-pressed")).toBe("true");

    act(() => host.querySelector<HTMLButtonElement>('button[data-station="source"]')?.click());
    expect(host.querySelector('button[data-station="source"]')?.getAttribute("aria-pressed")).toBe("true");

    const rtErr = {
      ...emptyResult(req),
      diagnostics: [{ severity: "error" as const, code: "dangling-pointer", message: "dangling", line: 1, column: 1 }],
    };
    act(() =>
      root?.render(<BuildPipelineTheater code={code} mode="standard-c" result={rtErr} />),
    );
    expect(host.querySelector('button[data-station="runtime"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("preserves // inside string literals, classifies hardware/runtime diagnostics, and parses pointer/struct functions via AST", () => {
    const code = [
      '#define URL "https://api.thingspeak.com/update"',
      '#include "helper.h"',
      "struct Node { int v; };",
      "struct Node *makeNode(int v) { return 0; }",
      "const char *labelOf(void) { return URL; }",
      "int main(void) { return helper(); }",
    ].join("\n");
    const files = {
      "helper.h": "int helper(void);\n",
      "helper.c": "int helper(void) { return 0; }\n",
    };
    const stations = analyzeBuildPipeline({ code, files, mode: "standard-c", result: null });
    const comp = stations.find((s) => s.id === "compiler");
    expect(comp?.badge).toBe("4 fn");
    expect(comp?.detailTh).toContain("makeNode");
    expect(comp?.detailTh).toContain("labelOf");
    expect(comp?.detailTh).toContain("helper");

    const preWithIncludeAfterUrl = analyzeBuildPipeline({
      code: 'const char *u = "https://example.com/a//b";\n#include <stdio.h>\n#define OK 1\nint main(void) { return OK; }\n',
      mode: "standard-c",
      result: null,
    });
    expect(preWithIncludeAfterUrl.find((s) => s.id === "preprocess")?.badge).toBe("1 inc / 1 def");

    for (const codeId of ["spi-flash-pin", "adc2-wifi-conflict", "dangling-pointer", "uninitialized", "clang-unavailable"]) {
      const st = analyzeBuildPipeline({
        code: "void setup() {}\nvoid loop() {}\n",
        mode: "arduino-esp32",
        result: {
          ...emptyResult({ executionProfile: "arduino-esp32", sourceCode: "" }),
          diagnostics: [{ severity: "error", code: codeId, message: codeId, line: 1, column: 1 }],
        },
      });
      expect(st.find((s) => s.id === "runtime")?.status, codeId).toBe("error");
      expect(st.find((s) => s.id === "compiler")?.status, codeId).not.toBe("error");
    }
  });
});
