// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOTUS_URL } from "./assets.ts";
import { JaoKobTutorDock, type JaoKobTutorDockProps, type TutorChatMessage } from "./index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base: JaoKobTutorDockProps = {
  lessonId: "stage-02-gpio-led",
  trackId: "c-cpp/iot-esp32",
  mascotState: "idle",
  hintTier: 0,
  facing: "left",
  audioEnabled: false,
  reducedMotion: false,
  onRequestHint: () => {},
  onStartProfessorDefense: () => {},
  onSendMessage: async () => {},
};

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

/** Mounts the dock after a stand-in code editor, so focus return can be observed. */
function mount(props: Partial<JaoKobTutorDockProps> = {}) {
  const editor = document.createElement("textarea");
  editor.setAttribute("aria-label", "code editor");
  const host = document.createElement("div");
  document.body.append(editor, host);
  root = createRoot(host);
  const render = (next: Partial<JaoKobTutorDockProps> = {}) =>
    act(() => root?.render(<JaoKobTutorDock {...base} {...props} {...next} />));
  render();
  const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector);
  return { editor, host, render, $, panel: () => $<HTMLElement>(".jk-dock") as HTMLElement };
}

const press = (init: KeyboardEventInit) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));
  });

describe("<JaoKobTutorDock /> keyboard and focus (Alt+J / Escape)", () => {
  it("Alt+J opens and focuses the chat, Escape closes and returns focus to the editor", () => {
    const { editor, panel, $ } = mount();
    editor.focus();
    expect(panel().hidden).toBe(true);
    // macOS reports Alt+J as key "∆", so the dock must read event.code.
    press({ code: "KeyJ", key: "∆", altKey: true });
    expect(panel().hidden).toBe(false);
    expect($("button.jk-pill")?.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe($("textarea"));
    press({ key: "Escape", code: "Escape" });
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(editor);
  });

  it("Alt+J toggles closed again, and a plain J does nothing", () => {
    const { panel } = mount();
    press({ code: "KeyJ", key: "j" });
    expect(panel().hidden).toBe(true);
    press({ code: "KeyJ", key: "∆", altKey: true });
    press({ code: "KeyJ", key: "∆", altKey: true });
    expect(panel().hidden).toBe(true);
  });

  it("the pill opens the panel and the close button hands focus back to the pill", () => {
    const { $, panel } = mount();
    const pill = $<HTMLButtonElement>("button.jk-pill");
    act(() => {
      pill?.focus();
      pill?.click();
    });
    expect(panel().hidden).toBe(false);
    act(() => $<HTMLButtonElement>('button[aria-label^="ปิดแผงเจ้ากบ"]')?.click());
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(pill);
  });

  it("keeps the typed draft when the panel closes or the send fails", async () => {
    const onSendMessage = vi.fn().mockRejectedValue(new Error("offline"));
    const { $, panel } = mount({ onSendMessage });
    press({ code: "KeyJ", altKey: true });
    const input = $<HTMLTextAreaElement>("textarea") as HTMLTextAreaElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      setter?.call(input, "ทำไม LED ไม่ติด");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      $<HTMLFormElement>("form")?.requestSubmit();
    });
    expect(onSendMessage).toHaveBeenCalledWith("ทำไม LED ไม่ติด");
    expect(input.value).toBe("ทำไม LED ไม่ติด");
    expect($('[role="status"]')?.textContent).toContain("ส่งไม่สำเร็จ");
    press({ key: "Escape" });
    press({ code: "KeyJ", altKey: true });
    expect(panel().hidden).toBe(false);
    expect(input.value).toBe("ทำไม LED ไม่ติด");
  });
});

describe("<JaoKobTutorDock /> rendering invariants", () => {
  it("announces replies politely and atomically", () => {
    const { $, render } = mount({ reply: "" });
    const live = $("[aria-live]");
    expect(live?.getAttribute("aria-live")).toBe("polite");
    expect(live?.getAttribute("aria-atomic")).toBe("true");
    render({ reply: "ลองดู setup() ว่าตั้งขา 23 เป็น OUTPUT หรือยัง?" });
    expect($("[aria-live]")).toBe(live);
    expect(live?.textContent).toContain("OUTPUT");
  });

  it("3-tier segmented control: next tier only, pressed state, callback with the tier", () => {
    const onRequestHint = vi.fn();
    const { $ } = mount({ hintTier: 1, onRequestHint });
    const group = $("fieldset");
    expect(group?.querySelector("legend")?.textContent).toBe("ขอคำใบ้ทีละขั้น");
    const buttons = [...(group?.querySelectorAll("button") ?? [])];
    expect(buttons.map((b) => b.textContent)).toEqual([
      "Tier 1: แนวคิด",
      "Tier 2: ชี้จุด",
      "Tier 3: โครงย่อย",
    ]);
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    expect(buttons.map((b) => b.disabled)).toEqual([false, false, true]);
    act(() => buttons[1]?.click());
    expect(onRequestHint).toHaveBeenCalledWith(2);
  });

  it("circuit-alert draws a 2 px error border; professor-mode shows the 3-axis rubric", () => {
    const css = renderToStaticMarkup(<JaoKobTutorDock {...base} mascotState="circuit-alert" />);
    expect(css).toContain('data-state="circuit-alert"');
    expect(css).toContain(
      '.jk-dock[data-state="circuit-alert"]{border:2px solid var(--color-semantic-error)}',
    );
    expect(css).toContain("เตือนวงจร");
    const defense = renderToStaticMarkup(
      <JaoKobTutorDock {...base} mascotState="professor-mode" />,
    );
    expect(defense).toContain("โหมดทดสอบศาสตราจารย์");
    expect(defense.match(/<li>/g)).toHaveLength(3);
    expect(defense).toContain('data-sheet="full"');
  });

  it("sets --jaokob-eye-anchor and never flips: a left request without a -left file draws -right", () => {
    const html = renderToStaticMarkup(<JaoKobTutorDock {...base} mascotState="listening" />);
    expect(html).toContain("--jaokob-eye-anchor:0.23");
    expect(html).toContain("childhood-curious-right.webp");
    expect(html).toContain('data-facing="right"');
    expect(html).not.toMatch(/scaleX|scale\(-1/);
    const idle = renderToStaticMarkup(<JaoKobTutorDock {...base} />);
    expect(idle).toContain("childhood-neutral-left.webp");
    // DR-W4-006: the lumpy adult-neutral render is never drawn, in any state.
    for (const state of ["idle", "explaining", "celebrating", "thinking", "circuit-alert"] as const)
      expect(renderToStaticMarkup(<JaoKobTutorDock {...base} mascotState={state} />)).not.toContain("adult-neutral");
  });

  it("honors reduced motion from the prop and from prefers-reduced-motion, plus the 3 layouts", () => {
    const html = renderToStaticMarkup(<JaoKobTutorDock {...base} reducedMotion />);
    expect(html).toContain('data-reduced-motion="true"');
    expect(html).toContain('.jk-dock[data-reduced-motion="true"]{animation:none}');
    expect(html).toContain("@media (prefers-reduced-motion:reduce){.jk-dock{animation:none}}");
    expect(html).toContain("height:40vh");
    expect(html).toContain('.jk-dock[data-sheet="full"]{height:85vh}');
    expect(html).toContain("@media (min-width:768px){");
    expect(html).toContain("width:360px");
    expect(html).toContain("@media (min-width:1280px)");
  });

  it("plays the soft click only when audio is on and the state has a cue", () => {
    const play = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      "Audio",
      vi.fn(function (this: { play: typeof play }) {
        this.play = play;
      }),
    );
    const { render } = mount({ mascotState: "explaining" });
    expect(play).not.toHaveBeenCalled();
    render({ audioEnabled: true });
    expect(play).toHaveBeenCalledTimes(1);
    render({ audioEnabled: true, mascotState: "thinking" });
    expect(play).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("marks the module and barrel as client modules and uses no emoji in UI copy", () => {
    for (const file of ["./JaoKobTutorDock.tsx", "./index.ts"]) {
      const text = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(text.startsWith('"use client";\n')).toBe(true);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});

/** Pins the viewport: tablet width makes the drawer modal (DESIGN_SYSTEM.md §3.4, §4). */
function viewport(tablet: boolean) {
  vi.spyOn(window, "matchMedia").mockReturnValue({
    matches: tablet,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList);
}

/** Dispatches Tab from the focused element, the way a browser does, and reports preventDefault. */
function tab(shiftKey = false) {
  const event = new KeyboardEvent("keydown", {
    key: "Tab",
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(event);
  });
  return event.defaultPrevented;
}

function typeInto(input: HTMLTextAreaElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("W3-06: modal focus trap on the tablet drawer", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is a labelled aria-modal dialog; Tab and Shift+Tab wrap inside it; Escape still returns focus", () => {
    viewport(true);
    const { editor, panel, $ } = mount();
    editor.focus();
    press({ code: "KeyJ", key: "∆", altKey: true });
    expect(panel().getAttribute("role")).toBe("dialog");
    expect(panel().getAttribute("aria-modal")).toBe("true");
    expect(panel().getAttribute("aria-labelledby")).toBe($("h2")?.id);
    const close = $<HTMLButtonElement>('button[aria-label^="ปิดแผงเจ้ากบ"]');
    const input = $<HTMLTextAreaElement>("textarea");
    // Empty draft: Send is disabled, so the chat input is the last stop and Close the first.
    expect(document.activeElement).toBe(input);
    expect(tab()).toBe(true);
    expect(document.activeElement).toBe(close);
    expect(tab(true)).toBe(true);
    expect(document.activeElement).toBe(input);
    expect(tab(true)).toBe(false);
    act(() => editor.focus());
    expect(tab()).toBe(true);
    expect(panel().contains(document.activeElement)).toBe(true);
    press({ key: "Escape" });
    expect(panel().hidden).toBe(true);
    expect(panel().hasAttribute("aria-modal")).toBe(false);
  });

  it("never skips onto the mobile-only size toggle, which is hidden at tablet width", () => {
    viewport(true);
    const { $ } = mount();
    press({ code: "KeyJ", altKey: true });
    act(() => $<HTMLButtonElement>('button[aria-label^="ปิดแผงเจ้ากบ"]')?.focus());
    tab(true);
    expect(document.activeElement).toBe($("textarea"));
    act(() => $<HTMLTextAreaElement>("textarea")?.focus());
    tab();
    expect(document.activeElement).not.toBe($(".jk-size"));
  });

  it("desktop and mobile stay non-modal: complementary panel, Tab is not trapped", () => {
    viewport(false);
    const { panel } = mount();
    press({ code: "KeyJ", altKey: true });
    expect(panel().getAttribute("role")).toBe("complementary");
    expect(panel().hasAttribute("aria-modal")).toBe(false);
    expect(tab()).toBe(false);
  });
});

describe("W3-10: a slow send never erases the next draft", () => {
  it("clears the draft only when it still holds the sent message", async () => {
    let finish: () => void = () => {};
    const onSendMessage = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { $ } = mount({ onSendMessage });
    press({ code: "KeyJ", altKey: true });
    const input = $<HTMLTextAreaElement>("textarea") as HTMLTextAreaElement;
    typeInto(input, "ข้อแรก");
    await act(async () => $<HTMLFormElement>("form")?.requestSubmit());
    typeInto(input, "ข้อถัดไปที่พิมพ์ระหว่างรอ");
    await act(async () => finish());
    expect(onSendMessage).toHaveBeenCalledWith("ข้อแรก");
    expect(input.value).toBe("ข้อถัดไปที่พิมพ์ระหว่างรอ");

    typeInto(input, "ส่งแล้วรอเฉย ๆ");
    await act(async () => $<HTMLFormElement>("form")?.requestSubmit());
    await act(async () => finish());
    expect(input.value).toBe("");
  });
});

describe("Shortcut L85: actionable circuit-alert pins", () => {
  it("announces the affected GPIO pins and jumps to one on click", () => {
    const onFocusPin = vi.fn();
    const { $ } = mount({ mascotState: "circuit-alert", alertPins: [23, 4], onFocusPin });
    const region = $('[role="alert"]');
    expect(region?.textContent).toContain("ขาที่ต้องตรวจก่อนจ่ายไฟ");
    const buttons = [...(region?.querySelectorAll("button") ?? [])];
    expect(buttons.map((b) => b.textContent)).toEqual(["GPIO 23", "GPIO 4"]);
    expect(buttons[0]?.getAttribute("aria-label")).toBe("ไปที่ขา GPIO 23 บนโต๊ะทดลอง");
    act(() => buttons[1]?.click());
    expect(onFocusPin).toHaveBeenCalledWith(4);
  });

  it("a pin closes the tablet drawer, whose backdrop would hide the bench; other layouts stay open", () => {
    for (const tablet of [true, false]) {
      viewport(tablet);
      const onFocusPin = vi.fn();
      const { panel, $, editor } = mount({ mascotState: "circuit-alert", alertPins: [6], onFocusPin });
      editor.focus();
      press({ code: "KeyJ", key: "∆", altKey: true });
      act(() => $<HTMLButtonElement>("button.jk-pin")?.click());
      expect(onFocusPin).toHaveBeenCalledWith(6);
      expect(panel().hidden).toBe(tablet);
      act(() => root?.unmount());
      document.body.innerHTML = "";
      vi.restoreAllMocks();
    }
  });

  it("shows plain pin tags without a callback, and nothing outside circuit-alert", () => {
    const tags = renderToStaticMarkup(
      <JaoKobTutorDock {...base} mascotState="circuit-alert" alertPins={[26]} />,
    );
    expect(tags).toContain('role="alert"');
    expect(tags).toContain('<span class="jk-pin">GPIO 26</span>');
    expect(tags).not.toContain('<button type="button" class="jk-pin"');
    const calm = renderToStaticMarkup(
      <JaoKobTutorDock {...base} mascotState="explaining" alertPins={[26]} />,
    );
    expect(calm).not.toContain('role="alert"');
  });
});

/** Replaces window.visualViewport and innerHeight for one test, the way a phone reports them. */
function phone(innerHeight: number) {
  const viewport = Object.assign(new EventTarget(), { height: innerHeight, scale: 1 });
  const saved = {
    visualViewport: Object.getOwnPropertyDescriptor(window, "visualViewport"),
    innerHeight: Object.getOwnPropertyDescriptor(window, "innerHeight"),
  };
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: innerHeight });
  const resize = (height: number, scale = 1) =>
    act(() => {
      Object.assign(viewport, { height, scale });
      viewport.dispatchEvent(new Event("resize"));
    });
  const restore = () => {
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(window, key, descriptor);
      else Reflect.deleteProperty(window, key);
    }
  };
  return { viewport, resize, restore };
}

describe("Batch 1.7: mobile keyboard swaps the portrait for the 48 px avatar (visualViewport)", () => {
  it("flags data-keyboard-open while the keyboard covers the sheet, ignoring pinch-zoom", () => {
    const device = phone(844);
    try {
      const { panel } = mount();
      expect(panel().hasAttribute("data-keyboard-open")).toBe(false);
      device.resize(500);
      expect(panel().getAttribute("data-keyboard-open")).toBe("true");
      // Zoomed 2x without a keyboard: the visual viewport is half as tall but covers the same layout.
      device.resize(422, 2);
      expect(panel().hasAttribute("data-keyboard-open")).toBe(false);
      device.resize(844);
      expect(panel().hasAttribute("data-keyboard-open")).toBe(false);
    } finally {
      device.restore();
    }
  });

  it("stops listening on unmount", () => {
    const device = phone(844);
    const remove = vi.spyOn(device.viewport, "removeEventListener");
    try {
      mount();
      act(() => root?.unmount());
      root = null;
      expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    } finally {
      device.restore();
    }
  });

  it("keeps the larger portrait by default and shrinks only on mobile widths", () => {
    const html = renderToStaticMarkup(<JaoKobTutorDock {...base} />);
    // The CSS names the attribute, the server-rendered panel never carries it.
    expect(html.match(/<div[^>]*class="jk-dock"[^>]*>/)?.[0]).not.toContain("data-keyboard-open");
    expect(html).toContain(".jk-portrait{position:relative;flex:none;width:96px;height:80px;");
    expect(html).toContain(
      '@media (max-width:767px){\n.jk-dock[data-keyboard-open="true"] .jk-portrait{width:48px;height:48px;border-radius:24px}',
    );
  });

  it("without visualViewport (older browsers, SSR-like hosts) the sheet keeps working", () => {
    const saved = Object.getOwnPropertyDescriptor(window, "visualViewport");
    Object.defineProperty(window, "visualViewport", { configurable: true, value: null });
    try {
      const { panel } = mount();
      press({ code: "KeyJ", altKey: true });
      expect(panel().hidden).toBe(false);
      expect(panel().hasAttribute("data-keyboard-open")).toBe(false);
    } finally {
      if (saved) Object.defineProperty(window, "visualViewport", saved);
      else Reflect.deleteProperty(window, "visualViewport");
    }
  });
});

describe("Batch 1.7: defaultOpen for the desktop right pane", () => {
  it("renders open without moving focus, and closing still hands focus to the pill", () => {
    const { editor, panel, $ } = mount({ defaultOpen: true });
    editor.focus();
    expect(panel().hidden).toBe(false);
    expect($<HTMLButtonElement>("button.jk-pill")?.hidden).toBe(true);
    expect(document.activeElement).toBe(editor);
    act(() => $<HTMLButtonElement>('button[aria-label^="ปิดแผงเจ้ากบ"]')?.click());
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe($("button.jk-pill"));
  });
});

describe("DR-W7-001: circuit-alert opens the desktop pane by itself", () => {
  afterEach(() => vi.restoreAllMocks());

  it("opens on the transition without taking focus, and stays closed once dismissed", () => {
    viewport(false);
    const { editor, panel, render } = mount();
    editor.focus();
    render({ mascotState: "circuit-alert" });
    expect(panel().hidden).toBe(false);
    expect(document.activeElement).toBe(editor);
    press({ key: "Escape" });
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(editor);
    render({ mascotState: "circuit-alert", alertPins: [6] });
    expect(panel().hidden).toBe(true);
    render({ mascotState: "idle" });
    render({ mascotState: "circuit-alert" });
    expect(panel().hidden).toBe(false);
  });

  it("closing an auto-opened pane leaves focus where the learner has moved since", () => {
    viewport(false);
    const { editor, host, render } = mount();
    const run = document.createElement("button");
    host.before(run);
    run.focus();
    render({ mascotState: "circuit-alert" });
    editor.focus();
    press({ key: "Escape" });
    expect(document.activeElement).toBe(editor);
  });

  it("never covers the tablet layout with a drawer the learner did not ask for", () => {
    viewport(true);
    const { panel, render } = mount();
    render({ mascotState: "circuit-alert" });
    expect(panel().hidden).toBe(true);
  });
});

describe("Batch 1.7.5: conversational thread (messages)", () => {
  const turns: TutorChatMessage[] = [
    { id: "l1", role: "learner", text: "ทำไม LED ไม่ติด" },
    { id: "j1", role: "jaokob", text: "ลองดูว่าขา 23 ตั้งเป็น OUTPUT หรือยัง", tier: 1, state: "explaining" },
    { id: "l2", role: "learner", text: "ใส่ pinMode แล้วติดแล้ว" },
    { id: "j2", role: "jaokob", text: "เพราะอะไรถึงติด", state: "celebrating" },
  ];
  const roles = (host: Element) =>
    [...host.querySelectorAll(".jk-thread > li")].map((li) => li.getAttribute("data-role"));

  it("without messages keeps the single visible reply paragraph", () => {
    const { $ } = mount({ reply: "ตอบแบบเดิม" });
    expect($(".jk-thread")).toBeNull();
    expect($(".jk-reply")?.textContent).toBe("ตอบแบบเดิม");
  });

  it("an empty thread opens with JaoKob's welcome turn", () => {
    const { host } = mount({ messages: [] });
    expect(roles(host)).toEqual(["jaokob"]);
    expect(host.querySelector(".jk-bubble")?.textContent).toContain("กบนั่งอยู่ข้าง ๆ");
  });

  it("renders alternating learner and JaoKob turns with tier tags and the lotus on a celebration", () => {
    const { host, $ } = mount({ messages: turns, reply: "เพราะอะไรถึงติด" });
    expect(roles(host)).toEqual(["learner", "jaokob", "learner", "jaokob"]);
    const [, hint, , win] = [...host.querySelectorAll(".jk-thread > li")];
    expect(hint?.querySelector(".jk-who")?.textContent).toBe("เจ้ากบTier 1: แนวคิด");
    expect(win?.querySelector("img")?.getAttribute("src")).toBe(LOTUS_URL);
    expect($(".jk-reply")).toBeNull();
    // One polite, atomic live region, visually hidden: the thread itself is not re-announced.
    const live = host.querySelectorAll("[aria-live]");
    expect(live).toHaveLength(1);
    expect(live[0]?.className).toBe("jk-sr");
    expect(live[0]?.getAttribute("aria-atomic")).toBe("true");
    expect(live[0]?.textContent).toBe("เพราะอะไรถึงติด");
  });

  it("streams into the same JaoKob turn and shows a quiet placeholder before the first delta", () => {
    const { host, render } = mount({ messages: [turns[0] as TutorChatMessage, { id: "j1", role: "jaokob", text: "" }] });
    const turn = host.querySelector('.jk-thread > li[data-role="jaokob"]');
    expect(turn?.querySelector("[data-pending]")).not.toBeNull();
    render({ messages: [turns[0] as TutorChatMessage, { id: "j1", role: "jaokob", text: "ลองดู" }] });
    render({ messages: [turns[0] as TutorChatMessage, { id: "j1", role: "jaokob", text: "ลองดูขา 23" }] });
    const same = host.querySelector('.jk-thread > li[data-role="jaokob"]');
    expect(same).toBe(turn);
    expect(same?.querySelector("[data-pending]")).toBeNull();
    expect(same?.textContent).toContain("ลองดูขา 23");
    // Without a reply prop, the latest JaoKob text is what the live region holds.
    expect(host.querySelector(".jk-sr")?.textContent).toBe("ลองดูขา 23");
  });

  it("brings each new turn into view and follows a stream only while the learner stays at the bottom", () => {
    const { host, render } = mount({ messages: turns.slice(0, 2) });
    const thread = host.querySelector(".jk-thread") as HTMLElement;
    // Fake layout: 200 px tall view; the newest turn starts `lastAt` px into the content.
    let height = 600;
    let lastAt = 500;
    Object.defineProperty(thread, "scrollHeight", { configurable: true, get: () => height });
    Object.defineProperty(thread, "clientHeight", { configurable: true, value: 200 });
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this === thread.lastElementChild ? lastAt - thread.scrollTop : 0;
      return { top } as DOMRect;
    });
    const scroll = (to: number) =>
      act(() => {
        thread.scrollTop = to;
        thread.dispatchEvent(new Event("scroll"));
      });
    try {
      // A short new turn fits: show the bottom.
      render({ messages: turns.slice(0, 3) });
      expect(thread.scrollTop).toBe(400);
      scroll(400);
      // A long new turn (starts at 300 of 600): open on its first line, not its last.
      lastAt = 300;
      render({ messages: [...turns.slice(0, 3), { id: "j9", role: "jaokob", text: "ยาว" }] });
      expect(thread.scrollTop).toBe(300);
      // The learner scrolls back up: a streamed delta must not move the view.
      scroll(100);
      height = 680;
      render({ messages: [...turns.slice(0, 3), { id: "j9", role: "jaokob", text: "ยาวขึ้น" }] });
      expect(thread.scrollTop).toBe(100);
      // Back at the bottom: the stream is followed again.
      scroll(480);
      height = 720;
      render({ messages: [...turns.slice(0, 3), { id: "j9", role: "jaokob", text: "ยาวขึ้นอีก" }] });
      expect(thread.scrollTop).toBe(720);
    } finally {
      rect.mockRestore();
    }
  });

  it("Enter sends the draft, Shift+Enter does not", async () => {
    const onSendMessage = vi.fn().mockResolvedValue(undefined);
    const { $ } = mount({ messages: [], onSendMessage });
    press({ code: "KeyJ", altKey: true });
    const input = $<HTMLTextAreaElement>("textarea") as HTMLTextAreaElement;
    typeInto(input, "ขา 23 คืออะไร");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true }));
    });
    expect(onSendMessage).not.toHaveBeenCalled();
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onSendMessage).toHaveBeenCalledWith("ขา 23 คืออะไร");
  });

  it("the tablet focus trap still wraps between Close and the chat input around the thread", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    try {
      const { $ } = mount({ messages: turns });
      press({ code: "KeyJ", altKey: true });
      const close = $<HTMLButtonElement>('button[aria-label^="ปิดแผงเจ้ากบ"]');
      expect(document.activeElement).toBe($("textarea"));
      expect(tab()).toBe(true);
      expect(document.activeElement).toBe(close);
      expect($(".jk-thread")?.getAttribute("tabindex")).toBe("0");
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("names the hint ladder progress instead of internal ids, which move to data attributes", () => {
    const html = renderToStaticMarkup(<JaoKobTutorDock {...base} hintTier={2} />);
    expect(html).toContain("ใช้คำใบ้ไปแล้ว 2 จาก 3 ขั้น");
    expect(html).not.toContain("c-cpp/iot-esp32 · stage-02-gpio-led");
    expect(html).toContain('data-track-id="c-cpp/iot-esp32"');
    expect(html).toContain('data-lesson-id="stage-02-gpio-led"');
  });
});

/** A 390 px phone: only the phone query matches. */
function phoneViewport() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query === "(max-width: 767px)",
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

describe("W4-03: focus hand-off and the full-height phone sheet", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tablet: starting the defense closes the drawer and leaves focus on the defense panel", () => {
    viewport(true);
    const heading = document.createElement("h2");
    heading.tabIndex = -1;
    const onStartProfessorDefense = vi.fn(() => heading.focus());
    const { editor, panel, $ } = mount({ onStartProfessorDefense });
    document.body.append(heading);
    editor.focus();
    press({ code: "KeyJ", altKey: true });
    act(() => $<HTMLButtonElement>(".jk-defense")?.click());
    expect(onStartProfessorDefense).toHaveBeenCalledOnce();
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(heading);
    // The drawer is closed, so its trap no longer pulls Tab back.
    expect(tab()).toBe(false);
  });

  it("tablet: a circuit pin closes the drawer without sending focus back to the pill", () => {
    viewport(true);
    const bench = document.createElement("div");
    bench.tabIndex = -1;
    const { editor, panel, $ } = mount({ mascotState: "circuit-alert", alertPins: [6], onFocusPin: () => bench.focus() });
    document.body.append(bench);
    editor.focus();
    press({ code: "KeyJ", altKey: true });
    act(() => $<HTMLButtonElement>("button.jk-pin")?.click());
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(bench);
  });

  it("phone: the 40vh peek stays non-modal, the expanded sheet is a modal dialog that traps Tab", () => {
    phoneViewport();
    const { editor, panel, host, $ } = mount();
    editor.focus();
    press({ code: "KeyJ", altKey: true });
    expect(panel().getAttribute("data-sheet")).toBe("peek");
    expect(panel().getAttribute("role")).toBe("complementary");
    expect(tab()).toBe(false);

    act(() => $<HTMLButtonElement>(".jk-size")?.click());
    expect(panel().getAttribute("data-sheet")).toBe("full");
    expect(panel().getAttribute("role")).toBe("dialog");
    expect(panel().getAttribute("aria-modal")).toBe("true");
    expect(host.querySelector('.jk-backdrop[data-sheet="full"]')).not.toBeNull();

    // On the phone the expand toggle is a real stop, so it is the first one the trap wraps to.
    const size = $<HTMLButtonElement>(".jk-size");
    const input = $<HTMLTextAreaElement>("textarea");
    act(() => input?.focus());
    expect(tab()).toBe(true);
    expect(document.activeElement).toBe(size);
    expect(tab(true)).toBe(true);
    expect(document.activeElement).toBe(input);
    act(() => editor.focus());
    expect(tab()).toBe(true);
    expect(panel().contains(document.activeElement)).toBe(true);

    press({ key: "Escape" });
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(editor);
  });
});

describe("defense started outside the dock", () => {
  afterEach(() => vi.restoreAllMocks());

  it("closes the phone peek and the tablet drawer without stealing focus; reopening shows the full rubric sheet", () => {
    for (const [layout, setViewport] of [
      ["phone", phoneViewport],
      ["tablet", () => viewport(true)],
      ["desktop", () => viewport(false)],
    ] as const) {
      setViewport();
      const heading = document.createElement("h2");
      heading.tabIndex = -1;
      const { editor, panel, render, $ } = mount();
      document.body.append(heading);
      editor.focus();
      press({ code: "KeyJ", altKey: true });
      // The lesson's button opens the defense panel, which focuses its heading, then the state flips.
      heading.focus();
      render({ mascotState: "professor-mode" });
      expect(panel().hidden, layout).toBe(layout !== "desktop");
      expect(document.activeElement, layout).toBe(heading);

      if (layout !== "desktop") {
        press({ code: "KeyJ", altKey: true });
        expect(panel().hidden).toBe(false);
        expect(panel().getAttribute("data-sheet")).toBe("full");
        expect($(".jk-rubric")).not.toBeNull();
      }
      act(() => root?.unmount());
      document.body.innerHTML = "";
      vi.restoreAllMocks();
    }
  });
});

describe("W4-03: another open modal owns the keyboard", () => {
  afterEach(() => vi.restoreAllMocks());

  it("Alt+J, Escape and Tab leave the dock alone while a different aria-modal dialog is open", () => {
    viewport(true);
    const { editor, panel } = mount();
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    const inside = document.createElement("button");
    dialog.append(inside);
    document.body.append(dialog);
    inside.focus();

    press({ code: "KeyJ", key: "∆", altKey: true });
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(inside);

    // With the dock already open as the tablet drawer, the other dialog still keeps Tab and Escape.
    dialog.remove();
    editor.focus();
    press({ code: "KeyJ", altKey: true });
    expect(panel().hidden).toBe(false);
    document.body.append(dialog);
    inside.focus();
    expect(tab()).toBe(false);
    expect(document.activeElement).toBe(inside);
    press({ key: "Escape" });
    expect(panel().hidden).toBe(false);
  });
});
