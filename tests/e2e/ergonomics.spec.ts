import type { Page } from "@playwright/test";
import { expect, IOT_STAGE0, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P26-DS-001 (DR-W14-001): Design System v2 and Studio ergonomics.
const UNI_C_STAGE2 = "/learn/c-cpp/university-c/stage-02-operators-branching";
const IOT_STAGE5 = "/learn/c-cpp/iot/stage-05-isr-relay-motor";

const pageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const focusMode = (page: Page) => page.getByRole("group", { name: "มุมมองหน้าเรียน" });
const layerBar = (page: Page) => page.getByRole("navigation", { name: "ชั้นของบทเรียน" });

for (const path of ["/", "/cards", UNI_C_STAGE0, IOT_STAGE5]) {
  test(`${path}: enabled controls point, disabled ones refuse, and every field has a name`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const found = await page.evaluate(() => {
      const name = (node: Element) => `${node.tagName} ${(node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 40)}`;
      const off = (node: Element) => node.matches(':disabled, [aria-disabled="true"]');
      const controls = [...document.querySelectorAll('button, [role="button"], summary, select, input[type="range"]')];
      const wrong = (nodes: Element[], cursor: string) => nodes.filter((node) => getComputedStyle(node).cursor !== cursor).map(name);
      return {
        controls: controls.length,
        enabled: wrong(controls.filter((node) => !off(node)), "pointer"),
        disabled: wrong(controls.filter(off), "not-allowed"),
        // The tutor's textarea ships with the mascot package.
        unnamed: [...document.querySelectorAll("input, textarea, select")]
          .filter((node) => !node.id && !node.getAttribute("name") && !node.closest(".jk-dock"))
          .map((node) => node.outerHTML),
      };
    });
    expect(found.controls).toBeGreaterThan(3);
    expect(found).toMatchObject({ enabled: [], disabled: [], unnamed: [] });
  });
}

/** Every lesson table, folded ones opened: its columns, what is hidden to the right, and whether it says so. */
async function tables(page: Page) {
  await page.evaluate(async () => {
    for (const details of document.querySelectorAll<HTMLDetailsElement>("article details")) details.open = true;
    await document.fonts.ready;
  });
  const measure = () =>
    page.locator(".prose [data-slot=table]").evaluateAll((boxes) =>
      boxes.map((box) => ({
        columns: box.querySelector("tr")?.cells.length ?? 0,
        header: box.querySelector("tr")?.textContent ?? "",
        hidden: box.scrollWidth - box.clientWidth > 1,
        cue: box.hasAttribute("data-more") && getComputedStyle(box).maskImage !== "none",
        focusable: box.getAttribute("tabindex") === "0" && box.getAttribute("role") === "region",
      })),
    );
  // The cue follows a ResizeObserver, one frame after the layout it reports.
  await expect.poll(async () => (await measure()).filter((t) => t.hidden !== t.cue || t.hidden !== t.focusable)).toEqual([]);
  return measure();
}

test("no lesson table clips a column in silence", async ({ page }) => {
  const project = test.info().project.name;
  await page.goto(UNI_C_STAGE0);
  const binary = (await tables(page)).find((table) => table.columns === 9);
  expect(binary).toBeDefined();
  if (project === "desktop") expect(binary?.hidden).toBe(false);
  expect(await pageOverflow(page)).toBe(0);

  await page.goto(UNI_C_STAGE2);
  const leap = (await tables(page)).find((table) => table.columns === 5 && table.header.includes("isLeap"));
  expect(leap).toBeDefined();
  if (project !== "tablet") expect(leap?.hidden).toBe(false);
  expect(await pageOverflow(page)).toBe(0);
});

test("a table wider than the phone scrolls from the keyboard, and its fade ends with it", { tag: "@mobile" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  // By place, not by [data-more]: that locator would move on to the next table once this one is read.
  const at = (await tables(page)).findIndex((table) => table.hidden);
  expect(at).toBeGreaterThanOrEqual(0);
  const wide = page.locator(".prose [data-slot=table]").nth(at);
  await wide.scrollIntoViewIfNeeded();
  await wide.focus();
  await expect(wide).toBeFocused();
  await expect(async () => {
    await page.keyboard.press("ArrowRight");
    await expect(wide).not.toHaveAttribute("data-more", { timeout: 200 });
  }).toPass();
  await expect(wide).toHaveCSS("mask-image", "none");
});

test("the copy button never covers a one-line code block", async ({ page }) => {
  await page.goto(UNI_C_STAGE2);
  const block = page.locator(".prose figure").filter({ hasText: "int isLeap = " }).filter({ has: page.locator("pre") }).first();
  await block.scrollIntoViewIfNeeded();
  const button = await block.getByRole("button").boundingBox();
  const code = await block.locator(".fd-scroll-container").boundingBox();
  expect(button && code).toBeTruthy();
  expect((code?.x ?? 0) + (code?.width ?? 0)).toBeLessThanOrEqual(button?.x ?? 0);
  await expect(block.locator("pre")).toHaveCSS("padding-right", "56px");
});

test("Stage 5: eight pins fit 520 px, and no event line crosses a word", async ({ page }) => {
  await page.goto(IOT_STAGE5);
  const figure = (title: string) => page.locator("figure[data-slot=diagram]").filter({ hasText: title }).locator("svg");
  const pins = await figure("ปุ่ม รีเลย์ และมอเตอร์").first().boundingBox();
  expect(pins?.height).toBeLessThanOrEqual(520.5);
  const crossed = await page.locator("figure[data-slot=diagram] svg:has([data-slot=marker])").evaluateAll((drawings) =>
    drawings.flatMap((svg) => {
      const words = [...svg.querySelectorAll("text")].map((text) => {
        const { x, width } = text.getBBox();
        const y = Number(text.getAttribute("y"));
        return { text: text.textContent, x1: x, x2: x + width, y1: y - 11, y2: y + 3 };
      });
      return [...svg.querySelectorAll("[data-slot=marker]")].flatMap((marker) =>
        [...(marker.getAttribute("d") ?? "").matchAll(/M([\d.]+) ([\d.]+) V([\d.]+)/g)].flatMap(([, x, from, to]) =>
          words
            .filter((w) => Number(x) > w.x1 && Number(x) < w.x2 && Number(from) < w.y2 && Number(to) > w.y1)
            .map((w) => w.text),
        ),
      );
    }),
  );
  expect(crossed).toEqual([]);
});

test("the home preview follows the picked track and moves nothing", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const memory = page.getByRole("img", { name: /ตัวแปร c เก็บตัวอักษร S/ });
  const circuit = page.getByRole("img", { name: /ขา GPIO 23 ของ ESP32/ });
  const cta = page.getByRole("link", { name: "เริ่มเรียน Stage 0" });
  /** Its place on the page: clicking a card may scroll a phone. */
  const place = () => cta.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
  const before = await place();
  await expect(memory).toBeVisible();
  await expect(circuit).toBeHidden();
  await expect(page.getByText(/ตัว S ที่เธอเห็นบนจอ/)).toBeVisible();

  await page.locator("form label").filter({ hasText: "ESP32" }).click();
  await expect(circuit).toBeVisible();
  await expect(memory).toBeHidden();
  await expect(page.getByText(/วงจรแรกของเธออยู่ตรงนี้แล้ว/)).toBeVisible();
  await expect(page.getByText(/ตัว S ที่เธอเห็นบนจอ/)).toBeHidden();
  await expect(cta).toHaveAttribute("href", `${IOT_STAGE0}?tier=1`);
  expect(await place()).toBeCloseTo(before, 1);
  await expect(page.locator("main img[data-facing]")).toHaveCount(1);

  await page.locator("form label").filter({ hasText: "ภาษา C มาตรฐาน" }).click();
  await expect(memory).toBeVisible();
  await expect(circuit).toBeHidden();
  expect(await pageOverflow(page)).toBe(0);
});

test("focus mode gives either side the whole width and keeps the run", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const mode = (name: string) => focusMode(page).getByRole("button", { name });
  const lesson = page.locator("article");
  const bench = page.locator("#workbench");
  await expect(mode("ปกติ")).toHaveAttribute("aria-pressed", "true");
  await setCode(page, '#include <stdio.h>\nint main(void) { printf("still here"); return 0; }\n');
  await bench.getByRole("button", { name: /^รัน/ }).click();
  const stdout = bench.locator("pre").first();
  await expect(stdout).toHaveText("still here");
  const width = async () => (await bench.boundingBox())?.width ?? 0;
  const normal = await width();

  await mode("ขยายโต๊ะทดลอง").click();
  await expect(lesson).toBeHidden();
  await expect(stdout).toHaveText("still here");
  if (test.info().project.name === "mobile") expect(await width()).toBe(normal);
  else expect(await width()).toBeGreaterThan(normal * 1.5);
  expect(await pageOverflow(page)).toBe(0);

  await mode("โหมดอ่านเต็มจอ").click();
  await expect(mode("โหมดอ่านเต็มจอ")).toHaveAttribute("aria-pressed", "true");
  await expect(lesson).toBeVisible();
  await expect(bench).toBeHidden();
  expect(await pageOverflow(page)).toBe(0);

  // The hands-on layer lives on the bench, so its link brings the bench back.
  await layerBar(page).getByRole("link", { name: /ลงมือ/ }).click();
  await expect(mode("ปกติ")).toHaveAttribute("aria-pressed", "true");
  await expect(bench).toBeInViewport();
  await expect(stdout).toHaveText("still here");

  // So does starting the defense, whose panel opens there.
  await page.evaluate(() => window.scrollTo(0, 0));
  await mode("โหมดอ่านเต็มจอ").click();
  await page.locator("#professor-defense-cta").getByRole("button", { name: "เริ่มสอบอธิบายกลับ" }).click();
  await expect(page.getByRole("textbox", { name: "คำอธิบายของคุณ" })).toBeVisible();

  if (test.info().project.name !== "mobile") return;
  for (const button of await focusMode(page).getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
});

test("the layer bar marks the part being read, whichever way the learner gets there", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const current = layerBar(page).locator('[aria-current="location"]');
  // Down, up past several headings at once, and to the last one, which ends near the foot of the lesson.
  for (const name of ["ที่มา", "ภาพจำ", "อธิบายกลับ", "ที่มา", "ศัพท์"]) {
    await layerBar(page).getByRole("link", { name: new RegExp(name) }).click();
    await expect(current).toHaveCount(1);
    await expect(current).toContainText(name);
  }
  // By scrolling alone, the warm-up opens the hands-on layer.
  await page.locator("#primm-predict").evaluate((node) => node.scrollIntoView({ block: "start" }));
  await expect(current).toContainText("ลงมือ");
});

test("Stage 5 shows its own devices and folds the rest", async ({ page }) => {
  await page.goto(IOT_STAGE5);
  const bench = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 2" });
  const devices = bench.getByRole("list", { name: "อุปกรณ์ Bench Tier 2" });
  await expect(devices).toContainText("รีเลย์ Opto + 1N4007");
  await expect(devices).toContainText("L298N + มอเตอร์ DC");
  await expect(bench.getByRole("button", { name: /^BTN1/ })).toBeVisible();
  const pot = bench.getByRole("slider", { name: "ปรับ POT-1 ที่ GPIO 34" });
  await expect(pot).toBeHidden();
  await bench.getByText("อุปกรณ์อื่นบนบอร์ด").click();
  await expect(pot).toBeVisible();
  await expect(bench.getByText(/^LED1 ·/)).toBeVisible();
  expect(await pageOverflow(page)).toBe(0);
});

test("/cards filters by track, and a locked card leads to the lesson that opens it", async ({ page }) => {
  await page.goto("/cards");
  const filters = page.getByRole("group", { name: "กรองการ์ด" });
  await expect(filters.getByRole("button", { name: "ทั้งหมด" })).toHaveAttribute("aria-pressed", "true");
  const all = await page.getByRole("article").count();
  await filters.getByRole("button", { name: "ESP32 IoT" }).click();
  await expect(page.getByRole("article", { name: /printf/i })).toHaveCount(0);
  expect(await page.getByRole("article").count()).toBeLessThan(all);
  const relay = page.locator("#CARD-HW-FLYBACK-DIODE");
  const link = relay.getByRole("link", { name: "ไปด่าน Stage 5 →" });
  if (test.info().project.name === "mobile") expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL(IOT_STAGE5);
});
