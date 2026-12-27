import type { Locator, Page } from "@playwright/test";
import { expect, IOT_STAGE0, IOT_STAGE2, measureDiagrams, test, UNI_C_STAGE0 } from "./fixtures.ts";

// NFR-A11Y-001 · FR-UI-001 · FR-MAS-002: every page at 1440×900, 768×1024 and 390×844.
const PAGES = ["/", UNI_C_STAGE0, IOT_STAGE0, "/cards", "/codex", "/docs", "/docs/design-system"];

for (const path of PAGES) {
  test(`${path} renders with no overflow, no console errors and no adult-neutral sprite`, async ({ page }) => {
    const masters: string[] = [];
    page.on("request", (request) => {
      if (/\/(?:adult|childhood)-[a-z-]+\.[\w-]+\.webp$/.test(request.url())) masters.push(request.url());
    });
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
      // FR-P2-HRD-001: srcSet hands every shown portrait a 256 or 512 render, never the 1024 px master.
      expect(masters).toEqual([]);
      const portraits = await visiblePortraits(page);
      expect(portraits.length).toBeGreaterThan(0);
      for (const portrait of portraits) {
        expect(portrait.src).toMatch(/\/childhood-neutral-left-(?:256|512)\.[\w-]+\.webp$/);
        expect(portrait.complete, portrait.src).toBe(true);
        expect(portrait.width, portrait.src).toBeGreaterThan(0);
        expect(portrait.width, portrait.src).toBeLessThanOrEqual(512);
      }
    }
    if (path === "/") {
      // W8-V01: a card's stage rail once ran past its border, which the page-level check above cannot see.
      const cards = await page.locator("form fieldset:first-of-type label").evaluateAll((nodes) =>
        nodes.map((card) => {
          const { left, top } = card.getBoundingClientRect();
          return { scroll: card.scrollWidth, client: card.clientWidth, top, left, right: left + card.scrollWidth };
        }),
      );
      expect(cards).toHaveLength(3);
      for (const card of cards) expect(card.scroll).toBeLessThanOrEqual(card.client);
      // Cards share a row from 768 px up; the phone stacks them.
      const pairs = cards.slice(1).map((card, i) => [cards[i], card] as const).filter(([a, b]) => a?.top === b.top);
      expect(pairs.length > 0).toBe((page.viewportSize()?.width ?? 0) >= 768);
      for (const [a, b] of pairs) expect(a?.right).toBeLessThanOrEqual(b.left);
    }
  });
}

/** The JaoKob portraits on screen; the dock's own one stays hidden until it opens. */
function visiblePortraits(page: Page) {
  return page.locator("img[data-facing]").evaluateAll((nodes) =>
    (nodes as HTMLImageElement[])
      .filter((img) => img.checkVisibility())
      .map((img) => ({ src: img.currentSrc, complete: img.complete, width: img.naturalWidth })),
  );
}

/** Every authored lesson of the 3 tracks: each one mounts the explorable its manifest names. */
const LESSONS = [
  UNI_C_STAGE0,
  "/learn/c-cpp/university-c/stage-01-types-memory-buffer",
  "/learn/c-cpp/university-c/stage-02-operators-branching",
  "/learn/c-cpp/university-c/stage-03-loops-and-modular-atm",
  "/learn/c-cpp/university-c/stage-04-arrays-strings-pointers",
  "/learn/c-cpp/university-c/stage-05-heap-recursion-files",
  "/learn/c-cpp/university-c/stage-06-linked-list-stack-queue",
  "/learn/c-cpp/university-c/stage-07-multifile-projects-defensive-c",
  "/learn/c-cpp/university-c/stage-08-real-world-debug-defense",
  IOT_STAGE0,
  "/learn/c-cpp/iot/stage-01-types-and-memory",
  IOT_STAGE2,
  "/learn/c-cpp/iot/stage-03-control-flow-and-millis",
  "/learn/c-cpp/iot/stage-04-struct-tables-callbacks",
  "/learn/c-cpp/iot/stage-05-isr-relay-motor",
  "/learn/c-cpp/iot/stage-06-adc1-pwm-lcd-serial",
  "/learn/c-cpp/iot/stage-07-networked-iot-protocols",
  "/learn/c-cpp/iot/stage-08-iot-debug-professor-defense",
  "/learn/c-cpp/nu-303203/stage-00-c-foundations-ascii",
  "/learn/c-cpp/nu-303203/stage-01-lab01-stdio-atm",
  "/learn/c-cpp/nu-303203/stage-02-lab02-conditions-grade",
  "/learn/c-cpp/nu-303203/stage-03-lab03-loops-ascii-break",
  "/learn/c-cpp/nu-303203/stage-04-lab04-functions-modules",
  "/learn/c-cpp/nu-303203/stage-05-iot-mcu-ohm-pinmap",
  "/learn/c-cpp/nu-303203/stage-06-lab05-relay-serial",
  "/learn/c-cpp/nu-303203/stage-07-lab06-l298n-motor-pwm-lcd",
  "/learn/c-cpp/nu-303203/stage-08-lab07-ldr-adc-lux-lcd",
  "/learn/c-cpp/nu-303203/stage-09-lab08-thingspeak-cloud",
  "/learn/c-cpp/nu-303203/stage-10-lab09-blynk-iot",
];

for (const path of LESSONS) {
  test(`${path} fits its explorable: no overflow, 44 px controls`, async ({ page }) => {
    await page.goto(path);
    const explorable = page.locator('[id^="mental-model-"] ~ [data-slot="mental-model"] > section');
    await expect(explorable).toHaveCount(1);
    await expect(explorable).toBeVisible();
    expect(await smallTargets(explorable)).toEqual([]);
    const overflow = await explorable.evaluate((section) => ({
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      explorable: section.scrollWidth - section.clientWidth,
    }));
    expect(overflow).toEqual({ page: 0, explorable: 0 });
    // FR-P25-VIS-001: whatever diagrams the lesson embeds, also inside its folded details.
    for (const { title, minFontPx, overflow, faults } of await measureDiagrams(page)) {
      expect(faults, title).toEqual([]);
      expect(minFontPx, title).toBeGreaterThanOrEqual(11);
      expect(overflow, title).toBeLessThanOrEqual(0);
    }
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
