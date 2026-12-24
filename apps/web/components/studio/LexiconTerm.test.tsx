// @vitest-environment happy-dom
import type { LexiconEntry } from "@cp/curriculum-schema";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LexiconContext, LexiconTerm, Term } from "./LexiconTerm";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const entry = {
  id: "binary",
  termEn: "binary",
  partOfSpeech: "noun",
  ipa: "/ˈbaɪ.nə.ri/",
  thaiPhonetic: "ไบ-นะ-รี",
  literalRootTh: "ทีละสอง",
  csMeaningTh: "เลขฐานสอง",
  historyNoteTh: "ละติน binarius",
} as LexiconEntry;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

/** A speechSynthesis that lists the given voices and records what it is asked to speak. */
function speechWith(voices: { name: string; lang: string; localService?: boolean }[]) {
  const speak = vi.fn();
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => voices,
    speak,
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      text: string;
      voice: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    },
  );
  return speak;
}

function open() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<LexiconTerm entry={entry} />));
  act(() => host.querySelector("button")?.click());
  const play = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("ฟังเสียง"));
  return play as HTMLButtonElement;
}

describe("<LexiconTerm /> voice guard (W4-10)", () => {
  it("never speaks through a novelty default: no eligible voice disables playback and says why", () => {
    const speak = speechWith([{ name: "Albert", lang: "en-US" }, { name: "Kanya", lang: "th-TH" }]);
    const play = open();
    expect(play.disabled).toBe(true);
    expect(document.body.textContent).toContain("อุปกรณ์นี้ยังไม่มีเสียงอ่านภาษาอังกฤษที่เหมาะสม");
    act(() => play.click());
    expect(speak).not.toHaveBeenCalled();
  });

  it("speaks with the picked voice once one exists", () => {
    const speak = speechWith([{ name: "Albert", lang: "en-US" }, { name: "Samantha", lang: "en-US" }]);
    const play = open();
    expect(play.disabled).toBe(false);
    expect(document.body.textContent).toContain("เสียงอ่าน: Samantha");
    act(() => play.click());
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0]?.[0]).toMatchObject({ text: "binary", voice: { name: "Samantha" } });
  });
});

const GOOGLE = { name: "Google US English", lang: "en-US", localService: false };
const SAMANTHA = { name: "Samantha", lang: "en-US", localService: true };
const FAILED = "เล่นเสียงไม่สำเร็จ ลองกดฟังอีกครั้ง หรือตรวจระดับเสียงของเครื่อง";
const cancelOf = () => window.speechSynthesis.cancel as ReturnType<typeof vi.fn>;
/** Reports an error on the nth utterance handed to speak(), the way the browser does. */
const fail = (speak: ReturnType<typeof vi.fn>, nth: number, error: string) =>
  act(() => speak.mock.calls[nth]?.[0].onerror({ error }));
const close = () =>
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });

describe("<LexiconTerm /> playback resilience (DR-W9-001)", () => {
  it("speaks en-US with the system default while getVoices() is still empty", () => {
    const speak = speechWith([]);
    const play = open();
    expect(play.disabled).toBe(false);
    expect(document.body.textContent).toContain("เสียงอ่าน: ค่าเริ่มต้นของระบบ (en-US)");
    act(() => play.click());
    expect(speak).toHaveBeenCalledOnce();
    expect(speak.mock.calls[0]?.[0]).toMatchObject({ text: "binary", lang: "en-US", voice: null });
  });

  it("reads the voices again on click: a late novelty-only list still never speaks", () => {
    const voices: { name: string; lang: string }[] = [];
    const speak = speechWith(voices);
    const play = open();
    voices.push({ name: "Albert", lang: "en-US" });
    act(() => play.click());
    expect(speak).not.toHaveBeenCalled();
    expect(play.disabled).toBe(true);
  });

  it("retries once with a local voice when the cloud voice fails", () => {
    const speak = speechWith([GOOGLE, SAMANTHA]);
    const play = open();
    act(() => play.click());
    expect(speak.mock.calls[0]?.[0].voice).toBe(GOOGLE);
    fail(speak, 0, "network");
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak.mock.calls[1]?.[0].voice).toBe(SAMANTHA);
    expect(document.body.textContent).toContain("เสียงอ่าน: Samantha");
    expect(document.body.textContent).not.toContain(FAILED);
  });

  it("says so in Thai when the fallback fails too, and clears it on the next try", () => {
    const speak = speechWith([GOOGLE, SAMANTHA, { name: "Karen", lang: "en-AU", localService: true }]);
    const play = open();
    act(() => play.click());
    fail(speak, 0, "network");
    fail(speak, 1, "synthesis-failed");
    expect(speak).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(FAILED);
    act(() => play.click());
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it("says so at once when there is no other voice to try", () => {
    const speak = speechWith([GOOGLE]);
    const play = open();
    act(() => play.click());
    fail(speak, 0, "network");
    expect(speak).toHaveBeenCalledOnce();
    expect(document.body.textContent).toContain(FAILED);
  });

  it.each(["canceled", "interrupted"])("treats %s as a stop, not a failure", (error) => {
    const speak = speechWith([GOOGLE, SAMANTHA]);
    const play = open();
    act(() => play.click());
    fail(speak, 0, error);
    expect(speak).toHaveBeenCalledOnce();
    expect(document.body.textContent).not.toContain(FAILED);
  });

  it("ignores a late error from a reading that a newer click replaced", () => {
    const speak = speechWith([GOOGLE, SAMANTHA]);
    const play = open();
    act(() => play.click());
    act(() => play.click());
    fail(speak, 0, "network");
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it("cancels only a reading it started: never on mount, open or an idle close", () => {
    speechWith([SAMANTHA]);
    const play = open();
    const second = document.createElement("div");
    document.body.append(second);
    const other = createRoot(second);
    act(() => other.render(<LexiconTerm entry={entry} />));
    act(() => play.click());
    // Another term leaving the page does not cut this one off.
    act(() => other.unmount());
    expect(cancelOf()).not.toHaveBeenCalled();
    close();
    expect(cancelOf()).toHaveBeenCalledOnce();
    act(() => document.querySelector("button")?.click());
    close();
    expect(cancelOf()).toHaveBeenCalledOnce();
  });

  it("stops its own reading when it unmounts", () => {
    speechWith([SAMANTHA]);
    const play = open();
    act(() => play.click());
    act(() => root?.unmount());
    root = null;
    expect(cancelOf()).toHaveBeenCalledOnce();
  });
});

describe("<Term />", () => {
  function render(node: ReactNode) {
    speechWith([SAMANTHA]);
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(<LexiconContext value={new Map([[entry.id, entry]])}>{node}</LexiconContext>),
    );
    return host;
  }

  it("opens the lexicon popover for a term of this lesson, under the author's own words", () => {
    const host = render(<Term id="binary">เลขฐานสอง</Term>);
    expect(host.querySelector("button")?.textContent).toBe("เลขฐานสอง");
    act(() => host.querySelector("button")?.click());
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("/ˈbaɪ.nə.ri/");
  });

  it("reads as plain text for an unknown id", () => {
    const host = render(
      <p>
        <Term id="nope">คำอื่น</Term> <Term id="nope" />
      </p>,
    );
    expect(host.querySelector("button")).toBeNull();
    expect(host.textContent).toBe("คำอื่น nope");
  });
});
