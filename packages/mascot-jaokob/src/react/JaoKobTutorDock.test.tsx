// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JaoKobTutorDock, type JaoKobTutorDockProps } from "./index.ts";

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
    expect(html).toContain("adult-observant-right.webp");
    expect(html).toContain('data-facing="right"');
    expect(html).not.toMatch(/scaleX|scale\(-1/);
    const idle = renderToStaticMarkup(<JaoKobTutorDock {...base} />);
    expect(idle).toContain("adult-neutral-left.webp");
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
