import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type Facing,
  JAOKOB_ASSETS,
  MASCOT_STATES,
  type MascotEvent,
  type MascotState,
  resolveSprite,
  transition,
} from "./index.ts";

const PKG = resolve(dirname(new URL(import.meta.url).pathname), "..");
const ALL_EVENTS: MascotEvent[] = [
  { type: "LEARNER_INPUT" },
  { type: "REQUEST_SENT" },
  ...MASCOT_STATES.map((state) => ({ type: "TUTOR_REPLY", state }) as const),
  { type: "HAZARD" },
  { type: "HAZARD_CLEARED" },
  { type: "START_DEFENSE" },
  { type: "END_DEFENSE" },
  { type: "SETTLE" },
];

describe("8-state mascot FSM (FR-MAS-002)", () => {
  it("has exactly the 8 contract states, each reachable from idle in one event", () => {
    expect(MASCOT_STATES).toEqual([
      "idle",
      "listening",
      "thinking",
      "explaining",
      "playful-scold",
      "celebrating",
      "circuit-alert",
      "professor-mode",
    ]);
    const reached = new Set(ALL_EVENTS.map((event) => transition("idle", event)));
    expect([...reached].sort()).toEqual([...MASCOT_STATES].sort());
  });

  it.each<[MascotState, MascotEvent, MascotState]>([
    ["idle", { type: "LEARNER_INPUT" }, "listening"],
    ["listening", { type: "REQUEST_SENT" }, "thinking"],
    ["thinking", { type: "TUTOR_REPLY", state: "explaining" }, "explaining"],
    ["thinking", { type: "TUTOR_REPLY", state: "playful-scold" }, "playful-scold"],
    ["explaining", { type: "TUTOR_REPLY", state: "celebrating" }, "celebrating"],
    ["celebrating", { type: "SETTLE" }, "idle"],
    ["playful-scold", { type: "LEARNER_INPUT" }, "listening"],
    // Only the learner's button starts a defense; a reply asking for it is downgraded.
    ["thinking", { type: "TUTOR_REPLY", state: "professor-mode" }, "explaining"],
    ["explaining", { type: "START_DEFENSE" }, "professor-mode"],
    ["professor-mode", { type: "LEARNER_INPUT" }, "professor-mode"],
    ["professor-mode", { type: "REQUEST_SENT" }, "professor-mode"],
    ["professor-mode", { type: "TUTOR_REPLY", state: "explaining" }, "professor-mode"],
    ["professor-mode", { type: "TUTOR_REPLY", state: "celebrating" }, "celebrating"],
    ["professor-mode", { type: "SETTLE" }, "professor-mode"],
    ["professor-mode", { type: "END_DEFENSE" }, "idle"],
    ["circuit-alert", { type: "HAZARD_CLEARED" }, "idle"],
    ["idle", { type: "HAZARD_CLEARED" }, "idle"],
    ["idle", { type: "END_DEFENSE" }, "idle"],
  ])("%s + %o → %s", (from, event, to) => {
    expect(transition(from, event)).toBe(to);
  });

  it("a hazard pre-empts every state, and only HAZARD_CLEARED leaves circuit-alert", () => {
    for (const state of MASCOT_STATES)
      expect(transition(state, { type: "HAZARD" })).toBe("circuit-alert");
    for (const event of ALL_EVENTS.filter((e) => e.type !== "HAZARD_CLEARED"))
      expect(transition("circuit-alert", event)).toBe("circuit-alert");
  });

  it("is deterministic: the same state and event always give the same result", () => {
    for (const state of MASCOT_STATES)
      for (const event of ALL_EVENTS)
        expect(transition(state, event)).toBe(transition(state, event));
  });
});

describe("sprite resolver (mirrorAllowed: false)", () => {
  it("returns a synced file whose real facing matches its name, with eye anchor 0.22–0.23", () => {
    for (const state of MASCOT_STATES)
      for (const facing of ["left", "right"] satisfies Facing[]) {
        const sprite = resolveSprite(state, facing);
        expect(existsSync(join(PKG, "assets", sprite.file)), sprite.file).toBe(true);
        expect(sprite.file.endsWith(`-${sprite.facing}.webp`)).toBe(true);
        expect(sprite.eyeAnchorFromTop).toBeGreaterThanOrEqual(0.22);
        expect(sprite.eyeAnchorFromTop).toBeLessThanOrEqual(0.23);
        expect(sprite.file).not.toMatch(/miracle-plush/);
      }
  });

  it("uses the generated -left file when it exists, else the -right file as drawn", () => {
    expect(resolveSprite("idle", "left")).toEqual({
      file: "childhood-neutral-left.webp",
      facing: "left",
      eyeAnchorFromTop: 0.22,
    });
    expect(resolveSprite("listening", "left")).toEqual({
      file: "childhood-curious-right.webp",
      facing: "right",
      eyeAnchorFromTop: 0.23,
    });
    expect(resolveSprite("thinking", "left").file).toBe("adult-observant-right.webp");
    expect(resolveSprite("circuit-alert", "left").file).toBe("adult-determined-right.webp");
  });

  it("DR-W4-006: no state or facing ever resolves to adult-neutral (lumpy -left render)", () => {
    for (const state of MASCOT_STATES)
      for (const facing of ["left", "right"] as const)
        expect(resolveSprite(state, facing).file).not.toMatch(/^adult-neutral/);
    // Still synced and locked, so verify:jaokob and the provenance lock are unchanged.
    expect(Object.keys(JAOKOB_ASSETS.files)).toContain("adult-neutral-left.webp");
  });

  it("reads its manifest from the verified lock", () => {
    expect(JAOKOB_ASSETS.mirrorAllowed).toBe(false);
    expect(JAOKOB_ASSETS.poReviewStatus).toBe("pending-public-release");
    expect(Object.keys(JAOKOB_ASSETS.files)).toHaveLength(9);
  });
});

/** Every file under dir, recursively. */
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

describe("package invariants", () => {
  it("never mirrors a portrait: no negative-scale transform anywhere in the package", () => {
    for (const file of [...walk(join(PKG, "src")), join(PKG, "assets/lotus-mark.svg")])
      expect(readFileSync(file, "utf8"), file).not.toMatch(/scaleX\(\s*-1|scale\(\s*-1/);
  });

  it("keeps the root entry headless: no React, DOM, network or secrets", () => {
    for (const file of ["index.ts", "state-machine.ts"]) {
      const code = readFileSync(join(PKG, "src", file), "utf8").replace(/\/\/.*$/gm, "");
      for (const [, specifier = ""] of code.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g))
        expect(specifier.startsWith("."), `${file} imports ${specifier}`).toBe(true);
      expect(code).not.toMatch(/\b(?:document|window|fetch|localStorage|process\.env)\b/);
    }
  });
});
