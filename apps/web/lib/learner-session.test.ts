import { afterEach, describe, expect, it, vi } from "vitest";
import { issueLearner, learnerCookieOptions, verifyLearner } from "./learner-session";

afterEach(() => vi.unstubAllEnvs());

describe("signed cp_learner cookie (DR-W4-002)", () => {
  it("round-trips a fresh 128-bit id", () => {
    const { learnerId, cookieValue } = issueLearner();
    expect(learnerId).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(verifyLearner(cookieValue)).toBe(learnerId);
    expect(issueLearner().learnerId).not.toBe(learnerId);
  });

  it("rejects forged, truncated, swapped and malformed values", () => {
    const { learnerId, cookieValue } = issueLearner();
    const other = issueLearner();
    const signature = cookieValue.slice(learnerId.length + 1);
    expect(verifyLearner(`${other.learnerId}.${signature}`)).toBeNull();
    expect(verifyLearner(`${learnerId}.${signature.slice(0, -1)}`)).toBeNull();
    const flipped = signature.at(-1) === "A" ? "B" : "A";
    expect(verifyLearner(`${learnerId}.${signature.slice(0, -1)}${flipped}`)).toBeNull();
    expect(verifyLearner(learnerId)).toBeNull();
    expect(verifyLearner(`../${learnerId}.${signature}`)).toBeNull();
    expect(verifyLearner(`${cookieValue}${"x".repeat(200)}`)).toBeNull();
    expect(verifyLearner("")).toBeNull();
    expect(verifyLearner(undefined)).toBeNull();
  });

  it("signs with SESSION_SECRET when set, so another key cannot verify", () => {
    const random = issueLearner();
    vi.stubEnv("SESSION_SECRET", "s".repeat(32));
    const secret = issueLearner();
    expect(verifyLearner(secret.cookieValue)).toBe(secret.learnerId);
    expect(verifyLearner(random.cookieValue)).toBeNull();
    vi.stubEnv("SESSION_SECRET", "t".repeat(32));
    expect(verifyLearner(secret.cookieValue)).toBeNull();
  });

  it("refuses a short SESSION_SECRET instead of signing with it", () => {
    vi.stubEnv("SESSION_SECRET", "short");
    expect(() => issueLearner()).toThrow("at least 32 characters");
  });

  it("is httpOnly, lax, site-wide and secure in production", () => {
    expect(learnerCookieOptions()).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    vi.stubEnv("NODE_ENV", "production");
    expect(learnerCookieOptions().secure).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    expect(learnerCookieOptions().secure).toBe(false);
  });
});
