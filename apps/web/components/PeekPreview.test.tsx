// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPreviewRegistry, type PreviewEntry, type PreviewRegistry } from "@/lib/preview-registry";
import { CardRef, MAX_STACK, PeekLink, PeekProvider } from "./PeekPreview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const registry = buildPreviewRegistry("c-cpp");
const STAGE0 = "/learn/c-cpp/university-c/stage-00-binary-ascii-stdio";
const STAGE1 = "/learn/c-cpp/university-c/stage-01-types-memory-buffer";
const STORY = "/learn/c-cpp/history/00-silicon-to-c";

let root: Root | null = null;
const network = vi.fn();
beforeEach(() => {
  network.mockClear();
  vi.stubGlobal("fetch", network);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

function mount(children: ReactNode, provider = true) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(provider ? <PeekProvider registry={registry}>{children}</PeekProvider> : children));
  return host;
}

/** A click as the browser sends it; returns whether the page cancelled the navigation. */
function click(node: Element | null | undefined, init: MouseEventInit = {}) {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  let cancelled = false;
  // React listens on its root container; read the verdict after it, then stop happy-dom from navigating.
  const verdict = (e: Event) => {
    cancelled = e.defaultPrevented;
    e.preventDefault();
  };
  window.addEventListener("click", verdict, { once: true });
  act(() => {
    node?.dispatchEvent(event);
  });
  window.removeEventListener("click", verdict);
  return cancelled;
}
const key = (init: KeyboardEventInit) =>
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
  });

const dialogs = () => document.querySelectorAll<HTMLElement>('[aria-modal="true"]');
const dialog = () => {
  // One modal layer at a time, whatever was clicked before.
  expect(dialogs()).toHaveLength(1);
  return dialogs()[0] as HTMLElement;
};
const title = () => document.getElementById(dialog().getAttribute("aria-labelledby") ?? "")?.textContent;
const inDialog = (selector: string, text: string) =>
  [...dialog().querySelectorAll<HTMLElement>(selector)].find((node) => node.textContent === text);
const back = () => inDialog("button", "ย้อนกลับ");
const full = () => inDialog("a", "เปิดอ่านเต็ม");

describe("<PeekLink /> opens a preview from the registry alone", () => {
  it.each([
    ["lesson", STAGE1, "ชนิดข้อมูล", registry[STAGE1]],
    ["lesson section", `${STAGE0}#history-stdio`, "ที่มา: ภาษา C และไลบรารี stdio", registry[`${STAGE0}#history-stdio`]],
    ["history", STORY, "ชั้นที่ 1 · ที่มา", registry[STORY]],
    ["history section", `${STORY}#1-สวิตช์มาก่อนตัวเลข`, "1. สวิตช์มาก่อนตัวเลข", registry[`${STORY}#1-สวิตช์มาก่อนตัวเลข`]],
  ])("%s: title, excerpt and the way to the full page", (_, href, text, entry) => {
    const link = mount(<PeekLink href={href}>go</PeekLink>).querySelector("a");
    expect(link?.getAttribute("href")).toBe(href);
    expect(click(link)).toBe(true);
    expect(dialog().textContent).toContain(text);
    expect(dialog().textContent).toContain(entry && "excerptTh" in entry ? entry.excerptTh : "missing");
    expect(full()?.getAttribute("href")).toBe(href);
    expect(back()).toBeUndefined();
    expect(network).not.toHaveBeenCalled();
  });

  it("card: datasheet header, summary and review question, never the answer", () => {
    click(mount(<PeekLink href="/cards#CARD-OP-BITMASK">go</PeekLink>).querySelector("a"));
    expect(title()).toBe("สูตรบิตมาสก์");
    for (const text of ["CARD-OP-BITMASK", "E3", "Stage 2", "Bitmask Recipes", "flags = 11"]) expect(dialog().textContent).toContain(text);
    expect(dialog().textContent).not.toContain("เหลือสิทธิ์ฝาก");
    expect(full()?.getAttribute("href")).toBe("/cards#CARD-OP-BITMASK");
  });

  it("term: the six pronunciation layers and playback, on the lesson's own lexicon link", () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ name: "Samantha", lang: "en-US", localService: true }],
      speak,
      cancel,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        text: string;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    click(mount(<PeekLink href={STAGE0}>go</PeekLink>).querySelector("a"));
    const pill = inDialog("a", "binary");
    expect(pill?.getAttribute("href")).toBe(`${STAGE0}#lexicon`);
    click(pill);
    for (const text of ["/ˈbaɪ.nə.ri/", "ไบ-นะ-รี", "รากศัพท์", "ความหมายในงานจริง", "Leibniz"]) expect(dialog().textContent).toContain(text);
    expect(full()).toBeUndefined();
    click([...dialog().querySelectorAll("button")].find((b) => b.textContent?.includes("ฟังเสียง")));
    expect(speak.mock.calls[0]?.[0].text).toBe("binary");
    // Leaving the term for the previous view stops its reading.
    click(back());
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("finds a Thai section id that Markdown percent-encoded, and survives a malformed one", () => {
    const encoded = `${STORY}#${encodeURIComponent("1-สวิตช์มาก่อนตัวเลข")}`;
    const [good, bad] = mount(
      <>
        <PeekLink href={encoded}>good</PeekLink>
        <PeekLink href={`${STORY}#%E0%`}>bad</PeekLink>
      </>,
    ).querySelectorAll("a");
    expect(bad?.hasAttribute("aria-haspopup")).toBe(false);
    click(good);
    expect(dialog().textContent).toContain("1. สวิตช์มาก่อนตัวเลข");
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }])(
    "leaves a %o click to the browser",
    (init) => {
      expect(click(mount(<PeekLink href={STAGE1}>go</PeekLink>).querySelector("a"), init)).toBe(false);
      expect(dialogs()).toHaveLength(0);
    },
  );

  it("is a plain link outside a provider and for an href without a preview", () => {
    const outside = mount(<PeekLink href={STAGE1}>go</PeekLink>, false).querySelector("a");
    expect(outside?.getAttribute("href")).toBe(STAGE1);
    expect(outside?.hasAttribute("aria-haspopup")).toBe(false);
    act(() => root?.unmount());
    // "constructor" is on every object's prototype and must not pass for an entry.
    for (const href of ["/docs/adr/README", `${STAGE1}#no-such-section`, "constructor"]) {
      expect(mount(<PeekLink href={href}>go</PeekLink>).querySelector("a")?.hasAttribute("aria-haspopup"), href).toBe(false);
      act(() => root?.unmount());
    }
  });
});

describe("one dialog, replaced in place", () => {
  it("swaps the view, keeps focus inside and walks back", () => {
    click(mount(<PeekLink href={STAGE0}>go</PeekLink>).querySelector("a"));
    const lesson = title();
    click(inDialog("a", "binary"));
    expect(title()).toContain("binary");
    expect(dialog().contains(document.activeElement)).toBe(true);
    click(back());
    expect(title()).toBe(lesson);
    expect(dialog().contains(document.activeElement)).toBe(true);
    expect(back()).toBeUndefined();
  });

  it("offers a section the cards and terms of its lesson", () => {
    click(mount(<PeekLink href={`${STAGE0}#history-stdio`}>go</PeekLink>).querySelector("a"));
    const entry = registry[STAGE0];
    const card = entry?.kind === "lesson" ? entry.relatedCards?.[0] : undefined;
    click(inDialog("a", card?.titleTh ?? "missing"));
    expect(title()).toBe(card?.titleTh);
  });

  it(`keeps at most ${MAX_STACK} views`, () => {
    // The page links behind the backdrop stand in for links inside the view: both go through open().
    const hrefs = Object.keys(registry).filter((k) => k.startsWith("/learn/")).slice(0, MAX_STACK + 5);
    const links = mount(hrefs.map((href) => <PeekLink key={href} href={href}>{href}</PeekLink>)).querySelectorAll("a");
    for (const link of links) click(link);
    let steps = 0;
    while (back()) {
      click(back());
      steps++;
    }
    expect(steps).toBe(MAX_STACK - 1);
    // The five oldest views are the ones that went.
    expect(full()?.getAttribute("href")).toBe(hrefs[5]);
  });

  it("does not stack the view it is already showing", () => {
    const link = mount(<PeekLink href={STAGE1}>go</PeekLink>).querySelector("a");
    click(link);
    click(link);
    expect(back()).toBeUndefined();
  });

  it("closes on Escape from any depth, returns focus to the link and starts afresh", () => {
    const link = mount(<PeekLink href={STAGE0}>go</PeekLink>).querySelector("a");
    click(link);
    click(inDialog("a", "binary"));
    key({ key: "Escape" });
    expect(dialogs()).toHaveLength(0);
    expect(document.activeElement).toBe(link);
    click(link);
    expect(back()).toBeUndefined();
  });

  it("closes when the full page is opened", () => {
    click(mount(<PeekLink href={STAGE1}>go</PeekLink>).querySelector("a"));
    click(full());
    expect(dialogs()).toHaveLength(0);
  });
});

describe("term fonts", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "fonts");
    document.documentElement.removeAttribute("style");
  });
  function loads(page: PreviewRegistry) {
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, "fonts", { value: { load }, configurable: true });
    document.documentElement.setAttribute("style", "--cp-font-mono: Mono, monospace; --cp-font-looped: Looped, sans-serif");
    mount(<PeekProvider registry={page}>x</PeekProvider>, false);
    return load.mock.calls;
  }

  it("load with the page for the glyphs its terms use, and not at all without terms", () => {
    const term = registry["lexicon:binary"] as PreviewEntry;
    expect(loads({ "lexicon:binary": term })).toEqual([
      ["16px Mono", "/ˈbaɪ.nə.ri/"],
      ["16px Looped", "ไบ-นะ-รี"],
    ]);
    act(() => root?.unmount());
    expect(loads({ [STORY]: registry[STORY] as PreviewEntry })).toEqual([]);
    act(() => root?.unmount());
    expect(loads({})).toEqual([]);
  });
});

describe("<CardRef />", () => {
  it("links a known card by its title or the author's own words", () => {
    const [byTitle, byWords] = mount(
      <>
        <CardRef id="CARD-OP-BITMASK" />
        <CardRef id="CARD-OP-BITMASK">มาสก์</CardRef>
      </>,
    ).querySelectorAll("a");
    expect([byTitle?.textContent, byWords?.textContent]).toEqual(["สูตรบิตมาสก์", "มาสก์"]);
    click(byWords);
    expect(title()).toBe("สูตรบิตมาสก์");
  });

  it("reads as plain text for an unknown id, and outside a provider", () => {
    const host = mount(
      <>
        <CardRef id="CARD-NOPE" /> <CardRef id="CARD-NOPE">คำเดิม</CardRef>
      </>,
    );
    expect(host.querySelector("a")).toBeNull();
    expect(host.textContent).toBe("CARD-NOPE คำเดิม");
    act(() => root?.unmount());
    expect(mount(<CardRef id="CARD-OP-BITMASK" />, false).textContent).toBe("CARD-OP-BITMASK");
  });
});
