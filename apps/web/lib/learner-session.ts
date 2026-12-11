// Anonymous learner identity for the BFF (DR-W4-002): an HMAC-SHA256 signed httpOnly cookie.
// The routes key quotas, hint tiers and history on this id, never on anything in a request body.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const LEARNER_COOKIE = "cp_learner";
const MAX_AGE_S = 60 * 60 * 24 * 180;
const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
const KEY_SLOT = Symbol.for("cp.learnerSessionKey");

/**
 * SESSION_SECRET when set, else one random 32-byte key per process. The global symbol registry
 * shares it between the proxy and route bundles, which load this module separately; a restart
 * rotates it, so every learner simply gets a fresh anonymous id.
 */
function signingKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (secret) {
    if (secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
    return Buffer.from(secret, "utf8");
  }
  const slot = globalThis as { [KEY_SLOT]?: Buffer };
  slot[KEY_SLOT] ??= randomBytes(32);
  return slot[KEY_SLOT];
}

const sign = (id: string) => createHmac("sha256", signingKey()).update(id).digest("base64url");

/** A new learner id and its signed cookie value. */
export function issueLearner(): { learnerId: string; cookieValue: string } {
  const learnerId = randomBytes(16).toString("base64url");
  return { learnerId, cookieValue: `${learnerId}.${sign(learnerId)}` };
}

/** The learner id of a cookie value, or null when it is missing, malformed or forged. */
export function verifyLearner(cookieValue: string | undefined): string | null {
  if (!cookieValue || cookieValue.length > 128) return null;
  const dot = cookieValue.lastIndexOf(".");
  const learnerId = cookieValue.slice(0, dot);
  if (dot < 0 || !ID_PATTERN.test(learnerId)) return null;
  const given = Buffer.from(cookieValue.slice(dot + 1));
  const expected = Buffer.from(sign(learnerId));
  return given.length === expected.length && timingSafeEqual(given, expected) ? learnerId : null;
}

export function learnerCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE_S,
  } as const;
}
