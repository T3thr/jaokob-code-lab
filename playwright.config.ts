import { defineConfig, devices } from "@playwright/test";

const PORT = 3105;
const baseURL = `http://localhost:${PORT}`;

/**
 * Batch 1.8 E2E against the production build (`pnpm build` first): `next start` on localhost, which
 * Chromium treats as a trustworthy origin, so the production `secure` cp_learner cookie round-trips.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  // A test tagged @desktop, @tablet or @mobile runs only in that viewport; untagged tests run in all three.
  projects: [
    {
      name: "desktop",
      grepInvert: /@tablet|@mobile/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "tablet",
      grepInvert: /@desktop|@mobile/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } },
    },
    {
      name: "mobile",
      grepInvert: /@desktop|@tablet/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
      },
    },
  ],
  webServer: {
    // next 16.5 + pnpm 10 breaks on a forwarded `-- --port`, so the port goes through PORT.
    command: `PORT=${PORT} pnpm --filter @cp/web start`,
    url: baseURL,
    // Always a fresh production server unless PW_REUSE_SERVER is set, so a stale build never answers.
    // biome-ignore lint/suspicious/noUndeclaredEnvVars: read by Playwright, which runs outside turbo
    reuseExistingServer: Boolean(process.env.PW_REUSE_SERVER),
    timeout: 60_000,
    // No key: the tutor must take the offline deterministic fallback on every machine.
    env: { GEMINI_API_KEY: "" },
  },
});
