// @vitest-environment happy-dom
import type { LexiconEntry } from "@cp/curriculum-schema";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LexiconTerm } from "./LexiconTerm";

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
function speechWith(voices: { name: string; lang: string }[]) {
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
