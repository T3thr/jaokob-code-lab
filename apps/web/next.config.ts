import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./lib/security-headers";

const config: NextConfig = {
  // The workspace packages ship TypeScript source with .ts import specifiers.
  transpilePackages: [
    "@cp/ai-tutor",
    "@cp/circuit-sim",
    "@cp/code-runner",
    "@cp/curriculum-schema",
    "@cp/design-tokens",
    "@cp/mascot-jaokob",
  ],
  poweredByHeader: false,
  reactStrictMode: true,
  // The proxy skips /api/ai/*, so their security headers come from here.
  async headers() {
    return [
      {
        source: "/api/ai/:path*",
        headers: Object.entries(SECURITY_HEADERS).map(([key, value]) => ({ key, value })),
      },
    ];
  },
  experimental: {
    // Any body the proxy still clones (every other matched route) stops at the BFF's own 64 KiB cap.
    proxyClientMaxBodySize: 64 * 1024,
  },
};

export default createMDX()(config);
