// @vitest-environment happy-dom
import { emptyResult, type RunResult } from "@cp/code-runner";
import type { JaoKobTutorDockProps } from "@cp/mascot-jaokob/react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadLesson } from "@/lib/curriculum";
import type { LessonProgress } from "@/lib/db";
import { DeepDive } from "./LessonBlocks";
import { Studio } from "./Studio";
import { TryCode } from "./TryCode";
import { toClientLesson } from "./types";
import type { WorkbenchProps } from "./Workbench";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const seen = vi.hoisted(() => ({
  bench: undefined as WorkbenchProps | undefined,
  dock: undefined as JaoKobTutorDockProps | undefined,
  rows: [] as LessonProgress[],
}));
const store = vi.hoisted(() => ({
  lessons: async () => seen.rows,
  cards: async () => [],
  logbook: async () => [],
  status: () => "indexeddb",
  updateLesson: vi.fn(async (_key: string, _patch: object) => {}),
}));
vi.mock("@/lib/db", () => ({ learnerStore: () => store }));
vi.mock("@/components/TopBar", () => ({ TopBar: ({ tools }: { tools: ReactNode }) => <header>{tools}</header> }));
vi.mock("./Workbench", () => ({
  Workbench: (props: WorkbenchProps) => {
    seen.bench = props;
    return null;
  },
}));
vi.mock("@cp/mascot-jaokob/react", () => ({
  JaoKobTutorDock: (props: JaoKobTutorDockProps) => {
    seen.dock = props;
    return null;
  },
}));

const MODULE = "stage-00-binary-ascii-stdio";
const KEY = `c-cpp/university-c/${MODULE}`;
let root: Root | null = null;
beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  seen.rows = [];
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function open() {
  const { lesson, starterCode } = loadLesson("c-cpp", "university-c", MODULE);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <Studio
        lang="c-cpp"
        trackId="university-c"
        moduleId={MODULE}
        trackTitleTh="ภาษา C"
        lesson={toClientLesson(lesson)}
        starterCode={starterCode}
        lexicon={[]}
        unlockCards={[]}
        trackLessons={[]}
        tracks={[]}
        cardsTotal={0}
        warmupInBody
        mentalModelInBody
      >
        <DeepDive title="กลไก">a</DeepDive>
        <DeepDive title="มาตรฐาน" minTier={3}>
          b
        </DeepDive>
        <TryCode exerciseId="fix" title="แก้เอง" code="// code" />
      </Studio>,
    ),
  );
  return host;
}
const dives = (host: HTMLElement) =>
  [...host.querySelectorAll<HTMLDetailsElement>('[data-slot="deep-dive"]')].map((details) => details.open);
const depth = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[name^="tier-"]:checked')?.value;
const pick = (host: HTMLElement, tier: 1 | 2 | 3) =>
  act(async () => host.querySelector<HTMLInputElement>(`input[name^="tier-"][value="${tier}"]`)?.click());

describe("<Studio /> depth mode (FR-P26-WB-001)", () => {
  it("changes the page at once with the pass criteria folded: notes, cue, other languages and the defense", async () => {
    const host = await open();
    const cue = () => host.querySelector('[data-slot="depth-cue"]')?.textContent;
    const emphasized = () => host.querySelector("#professor-defense-cta")?.hasAttribute("data-emphasis");
    const cues = [cue()];
    expect([dives(host), host.querySelector("#cross-language"), emphasized()]).toEqual([[false, false], null, false]);
    await pick(host, 2);
    cues.push(cue());
    expect(dives(host)).toEqual([true, false]);
    await pick(host, 3);
    cues.push(cue());
    expect([dives(host), emphasized()]).toEqual([[true, true], true]);
    expect(host.querySelectorAll('[aria-label="สะพานข้ามภาษา"] li').length).toBeGreaterThan(0);
    expect(new Set(cues).size).toBe(3);
    expect(store.updateLesson).toHaveBeenLastCalledWith(KEY, { targetTier: 3, targetTierAt: expect.any(Number) });
  });

  it("lets the learner fold a note until the depth changes again", async () => {
    const host = await open();
    await pick(host, 2);
    const note = host.querySelector<HTMLDetailsElement>('[data-slot="deep-dive"]');
    await act(async () => {
      if (note) note.open = false;
      note?.dispatchEvent(new Event("toggle"));
    });
    expect(dives(host)).toEqual([false, false]);
    await pick(host, 3);
    expect(dives(host)).toEqual([true, true]);
  });

  it("opens at ?tier=, then the lesson's own depth, then the latest picked elsewhere, then 1", async () => {
    const elsewhere = [
      { key: "c-cpp/iot/a", targetTier: 2 as const, targetTierAt: 5, lastVisitedAt: 90 },
      { key: "c-cpp/iot/b", targetTier: 3 as const, targetTierAt: 7, lastVisitedAt: 7 },
    ];
    const at = async (rows: LessonProgress[], url = "/") => {
      seen.rows = rows;
      window.history.replaceState(null, "", url);
      const value = depth(await open());
      act(() => root?.unmount());
      return value;
    };
    expect(await at([])).toBe("1");
    expect(await at(elsewhere)).toBe("3");
    // Following another lesson is not a choice made in this one.
    expect(store.updateLesson).toHaveBeenLastCalledWith(KEY, { lastVisitedAt: expect.any(Number) });
    expect(await at([...elsewhere, { key: KEY, targetTier: 2 }])).toBe("2");
    expect(await at([...elsewhere, { key: KEY, targetTier: 2 }], "/?tier=1")).toBe("1");
    expect(await at(elsewhere, "/?tier=9")).toBe("3");
  });

  it("a depth picked on the page outlives a reload of the ?tier= link", async () => {
    window.history.replaceState(null, "", "/?tier=1&x=1#lexicon");
    await pick(await open(), 3);
    expect(window.location.search + window.location.hash).toBe("?tier=3&x=1#lexicon");
  });

  it("sends the depth and the code on screen with a tutor turn", async () => {
    const fetch = vi.fn(async (_url: string, _init: { body: string }) => new Response(null, { status: 500 }));
    vi.stubGlobal("fetch", fetch);
    const host = await open();
    await pick(host, 3);
    act(() => seen.bench?.onCodeChange("// on screen"));
    await act(async () => seen.dock?.onSendMessage?.("ช่วยดูหน่อย")?.catch(() => {}));
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/ai/tutor");
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body ?? "")).toMatchObject({ depthTier: 3, activeCode: "// on screen" });
  });

  it("raises a hazard from a Sandbox board on a console lesson, and clears it on a run without one", async () => {
    await open();
    const result: RunResult = {
      ...emptyResult({ executionProfile: "arduino-esp32", sourceCode: "" }),
      pinCommands: [{ op: "pinMode", pin: 6, mode: "OUTPUT", atMs: 0, step: 0 }],
    };
    expect(seen.dock?.onFocusPin).toBeUndefined();
    act(() => seen.bench?.onResult(result, 2));
    expect(seen.dock).toMatchObject({ mascotState: "circuit-alert", alertPins: [6], onFocusPin: expect.any(Function) });
    act(() => seen.bench?.onResult(emptyResult({ executionProfile: "standard-c", sourceCode: "" }), null));
    expect(seen.dock?.alertPins).toEqual([]);
  });

  it("<TryCode /> asks the Workbench each time it is pressed, and leaves full-page reading first", async () => {
    const host = await open();
    const find = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label);
    await act(async () => find("โหมดอ่านเต็มจอ")?.click());
    expect(host.querySelector("main")?.dataset.focus).toBe("read");
    await act(async () => find("ลองบนโต๊ะทดลอง: แก้เอง")?.click());
    expect(host.querySelector("main")?.dataset.focus).toBe("normal");
    const first = seen.bench?.tryRequest;
    expect(first).toEqual({ exerciseId: "fix", code: "// code" });
    await act(async () => find("ลองบนโต๊ะทดลอง: แก้เอง")?.click());
    expect(seen.bench?.tryRequest).toEqual(first);
    expect(seen.bench?.tryRequest).not.toBe(first);
  });
});

it("<DeepDive /> stays closed and <TryCode /> stays out where there is no Studio", async () => {
  const host = document.createElement("div");
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <>
        <DeepDive title="กลไก">a</DeepDive>
        <TryCode exerciseId="fix" />
      </>,
    ),
  );
  expect(dives(host)).toEqual([false]);
  expect(host.querySelector("button")).toBeNull();
});
