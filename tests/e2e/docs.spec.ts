import { expect, readRepoFile, test } from "./fixtures.ts";

// FR-DOC-001 · CON-001: the public Fumadocs portal, live design tokens and the LLM index.
const tokens = JSON.parse(readRepoFile("packages/design-tokens/tokens.json")) as {
  color: { light: Record<string, string>; dark: Record<string, string> };
};
const meta = JSON.parse(readRepoFile("packages/design-tokens/dist/tokens-meta.json")) as {
  summary: { pairs: number; failures: number; minimumRatio: number };
  contrast: { mode: string; foreground: string; background: string; ratio: number }[];
};

test("/docs links public pages and never dead-links a private folder", async ({ page }) => {
  expect((await page.goto("/docs"))?.status()).toBe(200);
  const body = page.locator("#nd-page");
  await expect(body.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(body.locator('a[href^="/docs/adr"]').first()).toBeAttached();
  await expect(body.locator('a[href*="sprints/"], a[href*="integration/"], a[href*="traceability/"]')).toHaveCount(0);
});

test("/docs/design-system renders every swatch and the WCAG table from the token build", async ({ page }) => {
  expect((await page.goto("/docs/design-system"))?.status()).toBe(200);
  const { summary, contrast } = meta;
  await expect(page.getByText(`ครบ ${summary.pairs} คู่ ไม่ผ่าน ${summary.failures} คู่ ค่าต่ำสุด ${summary.minimumRatio}:1`)).toBeVisible();

  const names = Object.keys(tokens.color.light);
  const swatchTable = page.getByRole("table").first();
  await expect(swatchTable.getByRole("rowheader")).toHaveText(names);
  const first = names[0] ?? "";
  const swatches = swatchTable.getByRole("row", { name: new RegExp(`^${first}`) }).locator("[aria-hidden=true]");
  await expect(swatches).toHaveCount(2);
  expect(await swatches.evaluateAll((spans) => spans.map((span) => getComputedStyle(span).backgroundColor))).toEqual(
    [tokens.color.light[first], tokens.color.dark[first]].map((hex) => {
      const n = Number.parseInt((hex ?? "").slice(1), 16);
      return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
    }),
  );

  await expect(page.getByRole("heading", { name: `ความเปรียบต่าง WCAG (${contrast.length} คู่)` })).toBeVisible();
  const pairs = page.getByRole("table").nth(1).getByRole("row");
  await expect(pairs).toHaveCount(contrast.length + 1);
  const pair = contrast[0];
  await expect(pairs.nth(1)).toContainText(`${pair?.foreground} / ${pair?.background}`);
  await expect(pairs.nth(1)).toContainText(`${pair?.ratio.toFixed(2)}:1`);
});

test("/llms.txt indexes the documented pages", async ({ request }) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const links = (await response.text()).match(/\]\(\/docs[^)]*\)/g) ?? [];
  expect(links.length).toBeGreaterThanOrEqual(10);
  expect(links).toContain("](/docs/adr/README)");
});
