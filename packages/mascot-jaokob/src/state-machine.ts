// Headless JaoKob mascot core (FR-MAS-002, ADR-004, jaokob-mascot-and-ai.md §2.1–2.2).
// Pure TS: no React, DOM or network, so the BFF, tests and UI share one deterministic FSM.
import lock from "../assets/provenance-lock.json" with { type: "json" };

export const MASCOT_STATES = [
  "idle",
  "listening",
  "thinking",
  "explaining",
  "playful-scold",
  "celebrating",
  "circuit-alert",
  "professor-mode",
] as const;
export type MascotState = (typeof MASCOT_STATES)[number];
export type Facing = "left" | "right";

export type MascotEvent =
  /** Learner focuses the chat or starts typing. */
  | { type: "LEARNER_INPUT" }
  /** A turn left the browser; tool calls (code, compiler, pins) are running. */
  | { type: "REQUEST_SENT" }
  /** The tutor answered; state is TUTOR_RESPONSE_SCHEMA.mascot_state. */
  | { type: "TUTOR_REPLY"; state: MascotState }
  /** The rule-based circuit guard found a hazard (5 V, strapping pin, ADC2 + Wi-Fi, no resistor). */
  | { type: "HAZARD" }
  | { type: "HAZARD_CLEARED" }
  /** The learner pressed the Professor Defense button. */
  | { type: "START_DEFENSE" }
  | { type: "END_DEFENSE" }
  /** The reply was read; back to rest. */
  | { type: "SETTLE" };

/**
 * One deterministic step. Invariants: a hazard pre-empts every state and only HAZARD_CLEARED leaves
 * circuit-alert (hardware safety beats pedagogy); only the learner's button starts professor-mode,
 * and inside it learner turns never interrupt the defense.
 */
export function transition(state: MascotState, event: MascotEvent): MascotState {
  if (event.type === "HAZARD") return "circuit-alert";
  if (state === "circuit-alert") return event.type === "HAZARD_CLEARED" ? "idle" : state;
  if (event.type === "START_DEFENSE") return "professor-mode";
  if (state === "professor-mode") {
    if (event.type === "END_DEFENSE") return "idle";
    if (event.type !== "TUTOR_REPLY") return state;
    return event.state === "celebrating" || event.state === "circuit-alert" ? event.state : state;
  }
  switch (event.type) {
    case "LEARNER_INPUT":
      return "listening";
    case "REQUEST_SENT":
      return "thinking";
    case "TUTOR_REPLY":
      return event.state === "professor-mode" ? "explaining" : event.state;
    case "SETTLE":
      return "idle";
    default:
      return state;
  }
}

/**
 * Pose per state (jaokob-mascot-and-ai.md §2.2). Spoiler poses (adult-miracle-plush) never appear,
 * and neither does adult-neutral (DR-W4-006: its -left render has a stray bulge on the head); the
 * file stays synced and locked, it is just never chosen.
 */
export const STATE_POSE: Record<MascotState, string> = {
  idle: "childhood-neutral",
  listening: "childhood-curious",
  thinking: "adult-observant",
  explaining: "childhood-neutral",
  "playful-scold": "adult-determined",
  celebrating: "childhood-neutral",
  "circuit-alert": "adult-determined",
  "professor-mode": "adult-determined",
};

/** The verified 9-file asset manifest (SHA-256, byteLength, facing, eyeAnchorFromTop). */
export const JAOKOB_ASSETS = lock;
export type PortraitFile = Extract<keyof typeof lock.files, `${string}.webp`>;

export interface Sprite {
  file: PortraitFile;
  /** The facing actually drawn: may differ from the request when the pose has no -left file. */
  facing: Facing;
  /** Fraction of image height from the top to the eye line, for --jaokob-eye-anchor. */
  eyeAnchorFromTop: number;
}

/**
 * mirrorAllowed is false: a left-facing request for a pose that only ships -right resolves to the
 * -right file as drawn. Never flip the image horizontally in CSS.
 */
export function resolveSprite(state: MascotState, facing: Facing): Sprite {
  const pose = STATE_POSE[state];
  const wanted = `${pose}-${facing}.webp`;
  const file = (wanted in lock.files ? wanted : `${pose}-right.webp`) as PortraitFile;
  const entry = lock.files[file];
  return { file, facing: entry.facing as Facing, eyeAnchorFromTop: entry.eyeAnchorFromTop };
}
