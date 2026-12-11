import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { issueLearner, LEARNER_COOKIE, verifyLearner } from "./lib/learner-session";
import { config, proxy } from "./proxy";

const request = (cookie?: string) =>
  new NextRequest("http://localhost/learn/c-cpp/iot/stage-00-silicon-and-binary", {
    headers: cookie ? { cookie: `${LEARNER_COOKIE}=${cookie}` } : {},
  });

describe("proxy.ts (Next.js 16 request guard)", () => {
  it("issues a signed httpOnly cookie and forwards it to the same request's handler", () => {
    const response = proxy(request());
    const issued = response.cookies.get(LEARNER_COOKIE);
    expect(verifyLearner(issued?.value)).not.toBeNull();
    expect(response.headers.get("set-cookie")).toMatch(/cp_learner=[^;]+; .*HttpOnly/i);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=lax/i);
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      `${LEARNER_COOKIE}=${issued?.value}`,
    );
  });

  it("keeps a valid cookie and replaces a forged one", () => {
    const { cookieValue } = issueLearner();
    expect(proxy(request(cookieValue)).headers.get("set-cookie")).toBeNull();
    const forged = proxy(request(`${issueLearner().learnerId}.forged`));
    expect(forged.cookies.get(LEARNER_COOKIE)?.value).not.toContain("forged");
  });

  it("sets the baseline security headers on every response", () => {
    for (const response of [proxy(request()), proxy(request(issueLearner().cookieValue))]) {
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
      expect(response.headers.get("x-frame-options")).toBe("DENY");
    }
  });

  it("skips static assets and /api/ai/*, whose bodies must reach the 64 KiB cap unbuffered", () => {
    const [pattern = ""] = config.matcher;
    const matches = (path: string) => new RegExp(`^${pattern}$`).test(path);
    expect(matches("/api/ai/tutor")).toBe(false);
    expect(matches("/api/ai/defense")).toBe(false);
    expect(matches("/learn/c-cpp/iot/stage-00-silicon-and-binary")).toBe(true);
    expect(matches("/docs")).toBe(true);
    expect(matches("/api/circuits/c-cpp/iot/tier1-led-btn.diagram.json")).toBe(true);
    expect(matches("/_next/static/chunks/app.js")).toBe(false);
    expect(matches("/favicon.ico")).toBe(false);
  });

  it("next.config.ts sends the same security headers on /api/ai/* and caps any proxy clone at 64 KiB", async () => {
    const { default: nextConfig } = await import("./next.config");
    expect(await nextConfig.headers?.()).toEqual([
      {
        source: "/api/ai/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ]);
    expect(nextConfig.experimental?.proxyClientMaxBodySize).toBe(64 * 1024);
  });
});
