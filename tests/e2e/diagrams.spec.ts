import { expect, measureDiagrams, test } from "./fixtures.ts";

// FR-P25-VIS-001 · DR-W12-001: the five lesson diagrams, on the page that shows one of each.
for (const theme of ["light", "dark"] as const) {
  test(`all five diagrams are readable and inside the page in ${theme}`, async ({ page }, testInfo) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto("/docs/design-system");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    const diagrams = await measureDiagrams(page);
    testInfo.annotations.push({ type: "measured", description: JSON.stringify(diagrams) });
    expect(diagrams).toHaveLength(8);
    for (const { title, minFontPx, overflow, faults } of diagrams) {
      expect(faults, title).toEqual([]);
      expect(minFontPx, title).toBeGreaterThanOrEqual(11);
      expect(overflow, title).toBeLessThanOrEqual(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

    // Every paint is a token, so each one resolves and the same shape differs between themes.
    const unpainted = await page.locator("figure[data-slot=diagram] svg :is(rect, polygon, text, path, line)").evaluateAll((nodes) =>
      nodes.filter((node) => {
        const { fill, stroke } = getComputedStyle(node);
        return fill === "none" && stroke === "none";
      }).length,
    );
    expect(unpainted).toBe(0);
    const ink = page.locator("figure[data-slot=diagram] svg text[fill='var(--color-text-primary)']").first();
    await expect(ink).toHaveCSS("fill", theme === "light" ? "rgb(28, 25, 21)" : "rgb(236, 239, 244)");
  });
}
