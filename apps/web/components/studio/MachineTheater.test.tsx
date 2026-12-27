// @vitest-environment happy-dom
import { type ExecutionStep, runCpp } from "@cp/code-runner";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { C_NODES, edgePath, IOT_NODES, MachineTheater, narrateStepTh, type NodeBox, packetPillGeometry } from "./MachineTheater";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(props: Parameters<typeof MachineTheater>[0]) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<MachineTheater {...props} />));
  return host;
}

describe("<MachineTheater />", () => {
  it("renders C topology open by default on Stage 0..2 and syncs with real runCpp steps", () => {
    const res = runCpp({
      executionProfile: "standard-c",
      sourceCode: '#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n  int *p = malloc(4);\n  *p = 7;\n  printf("%d\\n", *p);\n  free(p);\n  return 0;\n}\n',
    });
    const host = mount({
      step: res.steps[0],
      stepIndex: 0,
      totalSteps: res.steps.length,
      circuit: false,
      defaultOpen: true,
    });
    const details = host.querySelector("details[data-slot='machine-theater']") as HTMLDetailsElement;
    expect(details.open).toBe(true);
    expect(details.dataset.topology).toBe("c");
    for (const actor of ["stdin", "cpu", "stack", "heap", "stdout"]) {
      expect(host.querySelector(`[data-actor="${actor}"]`)).not.toBeNull();
    }
    expect(host.querySelectorAll("input[type='range']")).toHaveLength(0);

    const writeStep = res.steps.find((s) => s.narration?.op === "io-write");
    expect(writeStep).toBeDefined();
    act(() =>
      root?.render(
        <MachineTheater
          step={writeStep}
          stepIndex={writeStep?.index ?? 0}
          totalSteps={res.steps.length}
          circuit={false}
          defaultOpen={true}
        />,
      ),
    );
    const narration = host.querySelector('[data-slot="machine-narration"]')?.textContent ?? "";
    expect(narration).toContain("หน้าจอ (stdout)");
    expect(narration).not.toMatch(/\u2014|\$/);
    expect(host.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b(?=["; ])/i);
  });

  it("renders ESP32 IoT topology collapsed on Stage 3+ and toggles cleanly", () => {
    const res = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode:
        "void setup() { Serial.begin(115200); pinMode(23, OUTPUT); }\nvoid loop() { digitalWrite(23, HIGH); Serial.println(1); }\n",
      hardwareInputs: { maxLoopIterations: 1 },
    });
    const gpioStep = res.steps.find((s) => s.narration?.op === "gpio-write");
    expect(gpioStep).toBeDefined();
    const host = mount({
      step: gpioStep,
      stepIndex: gpioStep?.index ?? 0,
      totalSteps: res.steps.length,
      circuit: true,
      defaultOpen: false,
    });
    const details = host.querySelector("details[data-slot='machine-theater']") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.dataset.topology).toBe("iot");
    for (const actor of ["cpu", "ram", "gpio", "adc", "serial", "wifi"]) {
      expect(host.querySelector(`[data-actor="${actor}"]`)).not.toBeNull();
    }
    act(() => {
      details.open = true;
      details.dispatchEvent(new Event("toggle"));
    });
    expect(details.open).toBe(true);
    expect(host.querySelector('[data-actor="gpio"]')?.getAttribute("data-active")).toBe("true");
  });

  it("maps fallback and every NarrationOp into clean Thai without Em Dash or dollar signs", () => {
    expect(narrateStepTh(undefined, false).headlineTh).toContain("พร้อมแสดง");
    const ops = [
      "decl", "assign", "branch", "loop", "call", "return", "goto", "expr",
      "io-read", "io-write", "heap-alloc", "heap-free", "gpio-mode", "gpio-write",
      "gpio-read", "pwm-write", "adc-read", "i2c-tx", "lcd-write", "serial-io",
      "isr-enter", "net-tx", "net-rx",
    ] as const;
    for (const op of ops) {
      const step: ExecutionStep = {
        index: 0,
        line: 1,
        event: "statement",
        function: "main",
        depth: 1,
        clockMs: 0,
        narration: { actorFrom: "cpu", actorTo: "ram", busKind: "memory", op, packetLabel: "pkt" },
      };
      const out = narrateStepTh(step, false);
      expect(out.headlineTh.length).toBeGreaterThan(5);
      expect(out.detailTh.length).toBeGreaterThan(5);
      expect(`${out.headlineTh}${out.detailTh}${out.busLabelTh}`).not.toMatch(/\u2014|\$/);
    }
  });

  it("places nodes and active edges without crossing unrelated boxes and keeps packet pills inside viewBox", () => {
    const segIntersectsInnerRect = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      rect: NodeBox,
    ): boolean => {
      const rx1 = rect.x + 1;
      const ry1 = rect.y + 1;
      const rx2 = rect.x + rect.w - 1;
      const ry2 = rect.y + rect.h - 1;
      // Liang-Barsky segment-rect intersection
      const dx = x2 - x1;
      const dy = y2 - y1;
      let t0 = 0;
      let t1 = 1;
      for (const [p, q] of [
        [-dx, x1 - rx1],
        [dx, rx2 - x1],
        [-dy, y1 - ry1],
        [dy, ry2 - y1],
      ] as const) {
        if (p === 0) {
          if (q < 0) return false;
        } else {
          const r = q / p;
          if (p < 0) {
            if (r > t1) return false;
            if (r > t0) t0 = r;
          } else {
            if (r < t0) return false;
            if (r < t1) t1 = r;
          }
        }
      }
      return t0 <= t1;
    };

    const checkTopology = (nodes: readonly NodeBox[], pairs: readonly [string, string][], viewHeight: number) => {
      for (const [aId, bId] of pairs) {
        const a = nodes.find((n) => n.id === aId) as NodeBox;
        const b = nodes.find((n) => n.id === bId) as NodeBox;
        const e = edgePath(a, b);
        for (const other of nodes) {
          if (other.id === aId || other.id === bId) continue;
          expect(segIntersectsInnerRect(e.sx, e.sy, e.tx, e.ty, other), `${aId}->${bId} vs ${other.id}`).toBe(false);
        }
        // Start and end must sit on the outer border, never strictly inside.
        expect(segIntersectsInnerRect(e.sx, e.sy, e.sx, e.sy, a), `${aId} start`).toBe(false);
        expect(segIntersectsInnerRect(e.tx, e.ty, e.tx, e.ty, b), `${bId} end`).toBe(false);
        const pill = packetPillGeometry("digitalWrite(23, HIGH)", e.mx, e.my, viewHeight);
        expect(pill.x).toBeGreaterThanOrEqual(0);
        expect(pill.x + pill.width).toBeLessThanOrEqual(400);
        expect(pill.y).toBeGreaterThanOrEqual(0);
        expect(pill.y + pill.height).toBeLessThanOrEqual(viewHeight);
      }
      const cpu = nodes.find((n) => n.id === "cpu") as NodeBox;
      const loop = edgePath(cpu, cpu);
      expect(loop.my).toBeGreaterThanOrEqual(0);
      expect(cpu.y - 22).toBeGreaterThanOrEqual(0);
    };

    checkTopology(IOT_NODES, [["cpu", "ram"], ["cpu", "gpio"], ["cpu", "adc"], ["cpu", "serial"], ["cpu", "wifi"], ["serial", "wifi"]], 192);
    checkTopology(C_NODES, [["stdin", "cpu"], ["cpu", "stdout"], ["cpu", "stack"], ["cpu", "heap"], ["stack", "heap"]], 164);

    // W27-V01: AABB rect-vs-rect non-overlap check for worst-case 16-char packet pill across all links (both directions) and self-loops.
    const checkPills = (nodes: readonly NodeBox[], pairs: readonly [string, string][], viewHeight: number) => {
      const overlaps = (
        pill: { x: number; y: number; width: number; height: number },
        node: NodeBox,
      ) =>
        pill.x < node.x + node.w &&
        pill.x + pill.width > node.x &&
        pill.y < node.y + node.h &&
        pill.y + pill.height > node.y;

      const allEdges: [NodeBox, NodeBox][] = [
        ...pairs.flatMap(([aId, bId]): [NodeBox, NodeBox][] => {
          const a = nodes.find((n) => n.id === aId) as NodeBox;
          const b = nodes.find((n) => n.id === bId) as NodeBox;
          return [
            [a, b],
            [b, a],
          ];
        }),
        ...nodes.map((n): [NodeBox, NodeBox] => [n, n]),
      ];

      for (const [a, b] of allEdges) {
        const edge = edgePath(a, b);
        const pill = packetPillGeometry("GPIO23:HIGH_1234", edge.mx, edge.my, viewHeight);
        expect(pill.x).toBeGreaterThanOrEqual(4);
        expect(pill.x + pill.width).toBeLessThanOrEqual(396);
        expect(pill.y).toBeGreaterThanOrEqual(2);
        expect(pill.y + pill.height).toBeLessThanOrEqual(viewHeight - 2);
        for (const node of nodes) {
          expect(
            overlaps(pill, node),
            `pill on ${a.id}->${b.id} (${pill.x},${pill.y},${pill.width}x${pill.height}) overlaps ${node.id} (${node.x},${node.y},${node.w}x${node.h})`,
          ).toBe(false);
        }
      }
    };

    checkPills(IOT_NODES, [["cpu", "ram"], ["cpu", "gpio"], ["cpu", "adc"], ["cpu", "serial"], ["cpu", "wifi"], ["serial", "wifi"]], 192);
    checkPills(C_NODES, [["stdin", "cpu"], ["cpu", "stdout"], ["cpu", "stack"], ["cpu", "heap"], ["stack", "heap"]], 164);

    const host = mount({
      step: {
        index: 0,
        line: 2,
        event: "statement",
        function: "loop",
        depth: 1,
        clockMs: 0,
        narration: { actorFrom: "cpu", actorTo: "gpio", busKind: "gpio", op: "gpio-write", packetLabel: "GPIO23=HIGH:3.3V" },
      },
      stepIndex: 0,
      totalSteps: 1,
      circuit: true,
      defaultOpen: true,
    });
    expect(host.querySelector("polygon")).not.toBeNull();
    const pillRect = host.querySelector("[data-packet-pill]");
    expect(pillRect).not.toBeNull();
    const x = Number(pillRect?.getAttribute("x"));
    const w = Number(pillRect?.getAttribute("width"));
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + w).toBeLessThanOrEqual(400);
  });
});
