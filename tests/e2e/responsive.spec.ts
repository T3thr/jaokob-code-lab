import type { Locator, Page } from "@playwright/test";
import { expect, IOT_STAGE0, IOT_STAGE2, test, UNI_C_STAGE0 } from "./fixtures.ts";

// NFR-A11Y-001 · FR-UI-001 · FR-MAS-002: every page at 1440×900, 768×1024 and 390×844.
const PAGES = ["/", UNI_C_STAGE0, IOT_STAGE0, "/cards", "/docs", "/docs/design-system"];

for (const path of PAGES) {
  test(`${path} renders with no overflow, no console errors and no adult-neutral sprite`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return { scroll: root.scrollWidth, client: root.clientWidth };
    });
    expect(overflow.scroll).toBeLessThanOrEqual(overflow.client);

    const sources = await page.locator("img").evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src),
    );
    expect(sources.filter((src) => src.includes("adult-neutral"))).toEqual([]);
    if (path === "/" || path.startsWith("/learn/")) {
      expect(sources.some((src) => src.includes("childhood-neutral-left"))).toBe(true);
    }
  });
}

/** Every authored lesson: each one mounts a different explorable. */
const LESSONS = [
  UNI_C_STAGE0,
  "/learn/c-cpp/university-c/stage-01-types-memory-buffer",
  "/learn/c-cpp/university-c/stage-02-operators-branching",
  "/learn/c-cpp/university-c/stage-03-loops-and-modular-atm",
  IOT_STAGE0,
  "/learn/c-cpp/iot/stage-01-types-and-memory",
  IOT_STAGE2,
  "/learn/c-cpp/iot/stage-03-control-flow-and-millis",
];

for (const path of LESSONS) {
  test(`${path} fits its explorable: no overflow, 44 px controls`, async ({ page }) => {
    await page.goto(path);
    const explorable = page.locator('[id^="mental-model-"] + div > section');
    await expect(explorable).toHaveCount(1);
    await expect(explorable).toBeVisible();
    expect(await smallTargets(explorable)).toEqual([]);
    const overflow = await explorable.evaluate((section) => ({
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      explorable: section.scrollWidth - section.clientWidth,
    }));
    expect(overflow).toEqual({ page: 0, explorable: 0 });
  });
}

test("favicon.ico and icon.svg are served", async ({ request }) => {
  for (const path of ["/favicon.ico", "/icon.svg"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("light and dark theme switch through data-theme only", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  const canvas = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // Desktop and tablet show the segmented control; the phone gets one cycling button.
  const segmented = page.getByRole("button", { name: "ธีมมืด (Oscilloscope Night Shift)" });
  const toDark = async () => {
    if (await segmented.isVisible()) return segmented.click();
    const cycle = page.getByRole("button", { name: /กดเพื่อเปลี่ยนเป็น/ });
    while ((await html.getAttribute("data-theme")) !== "dark") await cycle.click();
  };

  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await canvas()).toBe("rgb(247, 244, 238)");

  await toDark();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).not.toHaveClass(/\bdark\b/);
  await expect.poll(canvas).toBe("rgb(18, 20, 23)");
});

test("home CTA sits above the 900 px fold", { tag: "@desktop" }, async ({ page }) => {
  await page.goto("/");
  const cta = page.getByRole("link", { name: "เริ่มเรียน Stage 0" });
  const box = await cta.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(900);
});

test.describe("phone touch targets", { tag: "@mobile" }, () => {
  for (const path of PAGES) {
    test(`${path} controls are at least 44 px`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await smallTargets(page)).toEqual([]);
    });
  }

  test("controls inside the opened drawer, popover and full JaoKob sheet are at least 44 px", async ({ page }) => {
    await page.goto(UNI_C_STAGE0);
    await page.getByRole("button", { name: "เปิดสารบัญบทเรียน" }).click();
    const nav = page.getByRole("dialog", { name: "สารบัญบทเรียน" });
    await expect(nav).toBeVisible();
    expect(await smallTargets(nav)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "binary", exact: true }).click();
    const popover = page.getByRole("dialog", { name: /binary/ });
    await expect(popover).toBeVisible();
    expect(await smallTargets(popover)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" }).click();
    await page.getByRole("button", { name: "ขยายแผง" }).click();
    const sheet = page.getByRole("dialog", { name: "เจ้ากบ" });
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    expect(await smallTargets(sheet)).toEqual([]);
  });

  test("workbench controls keep clearance above the JaoKob pill", async ({ page }) => {
    await page.goto(UNI_C_STAGE0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const pill = await page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" }).boundingBox();
    const workbench = await page.locator("#workbench").boundingBox();
    expect(pill && workbench).toBeTruthy();
    expect((workbench?.y ?? 0) + (workbench?.height ?? 0)).toBeLessThanOrEqual(pill?.y ?? 0);
  });
});

/**
 * Visible buttons, tabs, form controls and links under 44 px. Exempt (WCAG 2.5.8 inline targets):
 * links in running text or table cells and heading self-links, whose 44 px copy button sits beside
 * them. CodeMirror's internals and inert or hidden layers are not page controls.
 */
function smallTargets(scope: Page | Locator): Promise<string[]> {
  return scope
    .locator(
      "button, [role=tab], select, textarea, label:has(input[type=radio]), a:not(p a, td a, .prose li a, :is(h1, h2, h3, h4) > a)",
    )
    .evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const el = node as HTMLElement;
        if (el.closest(".cm-editor, [hidden], [inert], [aria-hidden=true]")) return [];
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const shown = rect.width > 1 && rect.height > 1 && style.visibility !== "hidden" && style.display !== "none";
        if (!shown || el.closest(".sr-only")) return [];
        return rect.width < 44 || rect.height < 44
          ? [`${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(rect.width)}×${Math.round(rect.height)}`]
          : [];
      }),
    );
}
