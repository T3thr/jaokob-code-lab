/** The part of SpeechSynthesisVoice the picker reads, so the ranking is testable without a browser. */
export interface VoiceLike {
  name: string;
  lang: string;
  /** false for a cloud voice such as Google US English, which needs the network to speak. */
  localService?: boolean;
}

/**
 * macOS ships joke and effect voices under en-US, and Chrome on macOS lists "Albert" first, so the
 * browser default sounds eerie. Names are compared without their "(English (US))" suffix.
 */
const NOVELTY = new Set([
  "Albert", "Bad News", "Bahh", "Bells", "Boing", "Bubbles", "Cellos", "Deranged", "Fred",
  "Good News", "Hysterical", "Jester", "Junior", "Organ", "Ralph", "Superstar", "Trinoids",
  "Whisper", "Wobble", "Zarvox", "Eddy", "Flo", "Grandma", "Grandpa", "Reed", "Rocko", "Sandy",
  "Shelley",
]);

/** Clear, natural English voices, best first. Each test is its own rank, so list order never wins. */
const RANKS: ((voice: VoiceLike) => boolean)[] = [
  (v) => v.name === "Google US English",
  (v) => /^Siri\b/.test(v.name) && /^en[-_]US$/i.test(v.lang),
  ...[
    /^Ava \((?:Premium|Enhanced)\)/,
    /^Zoe \((?:Premium|Enhanced)\)/,
    /^Samantha \(Enhanced\)/,
    /^Microsoft Aria Online \(Natural\)/,
    /^Microsoft Jenny Online \(Natural\)/,
    /^Samantha\b/,
    /^Google UK English Female$/,
    /^Karen\b/,
    /^Moira\b/,
    /^Tessa\b/,
    /^Microsoft Zira\b/,
  ].map((pattern) => (v: VoiceLike) => pattern.test(v.name)),
];

const baseName = (name: string) => name.replace(/\s*\(.*$/, "").trim();
const isEnglish = (v: VoiceLike) => /^en(?:[-_]|$)/i.test(v.lang);

/** The clearest English voice on this device, never a novelty one; undefined when there is none. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[]): T | undefined {
  const usable = voices.filter((v) => isEnglish(v) && !NOVELTY.has(baseName(v.name)));
  for (const rank of RANKS) {
    const hit = usable.find(rank);
    if (hit) return hit;
  }
  return usable.find((v) => /^en[-_]US$/i.test(v.lang)) ?? usable[0];
}

/** The clearest voice that speaks without the network, for when the picked one (`excludeName`) fails. */
export function pickLocalVoice<T extends VoiceLike>(
  voices: readonly T[],
  excludeName?: string,
): T | undefined {
  return pickVoice(voices.filter((v) => v.localService !== false && v.name !== excludeName));
}
