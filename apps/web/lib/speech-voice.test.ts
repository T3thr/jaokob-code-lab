import { describe, expect, it } from "vitest";
import { pickLocalVoice, pickVoice } from "./speech-voice";

const v = (name: string, lang = "en-US") => ({ name, lang });
// Chrome on macOS, in the order getVoices() returned it on the owner's machine.
const MAC_CHROME = [
  v("Albert"), v("Bad News"), v("Bahh"), v("Bells"), v("Boing"), v("Bubbles"), v("Cellos"),
  v("Eddy (English (US))"), v("Fred"), v("Grandma (English (US))"), v("Junior"), v("Zarvox"),
  v("Karen", "en-AU"), v("Moira", "en-IE"), v("Samantha"), v("Tessa", "en-ZA"),
  v("Kanya", "th-TH"), v("Google UK English Female", "en-GB"), v("Google US English"),
];

describe("pickVoice: a clear English voice instead of the macOS novelty default", () => {
  it("prefers Google US English over everything Chrome lists before it", () => {
    expect(pickVoice(MAC_CHROME)?.name).toBe("Google US English");
  });

  it("walks the ranks: Siri, then premium and natural voices, then Samantha and friends", () => {
    const siri = [v("Samantha"), v("Siri Voice 4"), v("Ava (Premium)")];
    expect(pickVoice(siri)?.name).toBe("Siri Voice 4");
    expect(pickVoice([v("Samantha"), v("Ava (Premium)")])?.name).toBe("Ava (Premium)");
    expect(pickVoice([v("Karen", "en-AU"), v("Samantha (Enhanced)")])?.name).toBe("Samantha (Enhanced)");
    expect(
      pickVoice([v("Microsoft David - English (United States)"), v("Microsoft Aria Online (Natural) - English (United States)")])
        ?.name,
    ).toBe("Microsoft Aria Online (Natural) - English (United States)");
    // Rank order, not list order: Karen comes first in getVoices() but Samantha outranks her.
    expect(pickVoice(MAC_CHROME.filter((x) => !x.name.startsWith("Google")))?.name).toBe("Samantha");
    expect(pickVoice([v("Tessa", "en-ZA"), v("Karen", "en-AU"), v("Moira", "en-IE")])?.name).toBe("Karen");
  });

  it("never returns a novelty voice, even when it is the only en-US one", () => {
    const novelty = MAC_CHROME.filter((x) => /Albert|Bad News|Bahh|Fred|Zarvox|Eddy|Grandma|Junior/.test(x.name));
    expect(pickVoice(novelty)).toBeUndefined();
    expect(pickVoice([...novelty, v("Daniel", "en-GB")])?.name).toBe("Daniel");
  });

  it("falls back to any other en-US voice, then any English one, and ignores other languages", () => {
    expect(pickVoice([v("Alex", "en-GB"), v("Nathan")])?.name).toBe("Nathan");
    expect(pickVoice([v("Kanya", "th-TH"), v("Rishi", "en_IN")])?.name).toBe("Rishi");
    expect(pickVoice([v("Kanya", "th-TH")])).toBeUndefined();
    expect(pickVoice([])).toBeUndefined();
  });
});

describe("pickLocalVoice: the fallback when a cloud voice cannot speak", () => {
  const cloud = (name: string, lang?: string) => ({ ...v(name, lang), localService: false });
  const local = (name: string, lang?: string) => ({ ...v(name, lang), localService: true });

  it("keeps the ranks but skips cloud voices; a voice that does not say counts as local", () => {
    const voices = [local("Albert"), local("Karen", "en-AU"), cloud("Google US English"), local("Samantha")];
    expect(pickVoice(voices)?.name).toBe("Google US English");
    expect(pickLocalVoice(voices)?.name).toBe("Samantha");
    expect(pickLocalVoice([v("Samantha"), local("Karen", "en-AU")])?.name).toBe("Samantha");
  });

  it("never returns the voice that just failed", () => {
    const voices = [local("Samantha"), local("Karen", "en-AU")];
    expect(pickLocalVoice(voices, "Samantha")?.name).toBe("Karen");
    expect(pickLocalVoice([local("Samantha")], "Samantha")).toBeUndefined();
  });

  it("keeps the novelty and language filters", () => {
    expect(
      pickLocalVoice([local("Albert"), local("Kanya", "th-TH"), cloud("Google US English")]),
    ).toBeUndefined();
  });
});
