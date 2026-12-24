import type { Page } from "@playwright/test";
import { expect, IOT_STAGE0, openDock, readStore, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P26-WB-001 (DR-W15B-001): Workbench tabs, the free Sandbox, and a depth switch that changes the page.
const MAIN = "โจทย์หลัก";
const SANDBOX = "ทดลองอิสระ (Sandbox)";
const UNI_C_STAGE1 = "/learn/c-cpp/university-c/stage-01-types-memory-buffer";

const taskTabs = (page: Page) => page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" });
const task = (page: Page, name: string) => taskTabs(page).getByRole("tab", { name });
const panel = (page: Page, name: string) => page.getByRole("tabpanel", { name, exact: true });
const editor = (page: Page, name: string) => panel(page, name).locator(".cm-content");
const depth = (page: Page, label: string) => page.locator("article fieldset label").filter({ hasText: new RegExp(`^${label}$`) });
const cue = (page: Page) => page.locator('[data-slot="depth-cue"]');

const overflow = (page: Page) =>
  page.evaluate(() => {
    const bench = document.querySelector("#workbench") as HTMLElement;
    return [document.documentElement, bench].map((node) => node.scrollWidth - node.clientWidth);
  });

/** Everything pressable in the bench and the depth switch that a thumb would miss. */
const smallTargets = (page: Page) =>
  page.locator("#workbench :is(button, summary, label:has(input)), article fieldset label").evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const { width, height } = node.getBoundingClientRect();
      if (width <= 1 || height <= 1 || node.closest(".cm-editor")) return [];
      return width < 44 || height < 44 ? [`${node.textContent?.trim().slice(0, 40)} ${Math.round(width)}×${Math.round(height)}`] : [];
    }),
  );

/** Replaces the Sandbox's code; the fixture's setCode() expects the page's only editor. */
async function writeSandbox(page: Page, code: string) {
  await editor(page, SANDBOX).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
  await expect(editor(page, SANDBOX)).toContainText(code.split("\n")[0] ?? "");
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the Sandbox switches machine, survives a reload, and leaves the lesson's draft alone`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    // The lab first, the exercises of this depth in lesson order, the Sandbox pinned last.
    await expect(taskTabs(page).getByRole("tab")).toHaveText([
      MAIN,
      "ตัวอย่าง 1",
      ...Array.from({ length: 6 }, (_, i) => `แบบฝึก ${i + 1}`),
      SANDBOX,
    ]);
    await setCode(page, "// the lesson's own draft\nint main(void) { return 0; }\n");

    // From the keyboard: the tabs are one stop, and arrows move between them.
    await task(page, MAIN).focus();
    await page.keyboard.press("ArrowRight");
    await expect(task(page, "ตัวอย่าง 1")).toBeFocused();
    await expect(task(page, "ตัวอย่าง 1")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("End");
    await expect(task(page, SANDBOX)).toBeFocused();
    await expect(task(page, SANDBOX)).toHaveAttribute("aria-selected", "true");
    const sandbox = panel(page, SANDBOX);
    await expect(editor(page, SANDBOX)).toContainText("int main(void)");
    await expect(sandbox.getByRole("button", { name: "ตรวจชุดทดสอบ" })).toHaveCount(0);

    // A C lesson gets a board here, and NodeMCU pin names once the dialect is on.
    await sandbox.locator("label").filter({ hasText: "ESP32 / NodeMCU" }).click();
    await expect(editor(page, SANDBOX)).toContainText("void setup()");
    await expect(sandbox.getByRole("region", { name: "Virtual ESP32 Bench Tier 2" })).toBeVisible();
    await sandbox.getByRole("checkbox", { name: /^NU 303203 Compat/ }).check();
    const sketch = "// sandbox sketch\nvoid setup() {\n  Serial.begin(115200);\n  pinMode(D0, OUTPUT);\n  Serial.println(\"from the sandbox\");\n}\nvoid loop() {}\n";
    await writeSandbox(page, sketch);
    await sandbox.getByRole("button", { name: /^รัน/ }).click();
    await sandbox.getByRole("tab", { name: "Serial", exact: true }).click();
    await expect(sandbox.locator("pre").first()).toContainText("from the sandbox");
    await expect(sandbox.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).toContainText("warning · NU 303203 Compat");
    await expect(sandbox.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).not.toContainText("error ·");
    expect(await overflow(page)).toEqual([0, 0]);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);

    // The result is still there after a look at the lesson, whose code nothing touched.
    await task(page, MAIN).click();
    await expect(editor(page, MAIN)).toContainText("// the lesson's own draft");
    await task(page, SANDBOX).click();
    await expect(sandbox.locator("pre").first()).toContainText("from the sandbox");

    // No wait for the debounce: the last keystroke before a reload counts (W4-01), here too.
    await editor(page, SANDBOX).click();
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.insertText("// last words\n");
    await page.reload();
    await expect(editor(page, MAIN)).toContainText("// the lesson's own draft");
    await task(page, SANDBOX).click();
    await expect(editor(page, SANDBOX)).toContainText("// last words");
    await expect(editor(page, SANDBOX)).toContainText("// sandbox sketch");
    await expect(sandbox.getByRole("radio", { name: "ESP32 / NodeMCU" })).toBeChecked();
    await expect(sandbox.getByRole("checkbox", { name: /^NU 303203 Compat/ })).toBeChecked();
    expect((await readStore<{ code: string }>(page, "drafts")).map((draft) => draft.code)).toEqual([
      "// the lesson's own draft\nint main(void) { return 0; }\n",
    ]);

    // One Sandbox for every lesson, the other track included.
    await page.goto(IOT_STAGE0);
    await task(page, SANDBOX).click();
    await expect(editor(page, SANDBOX)).toContainText("// last words");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });

  test(`${theme}: each depth changes the page at once, and the choice follows the learner`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    const notes = page.locator('.prose [data-slot="deep-dive"]');
    const criteria = page.locator("article details").filter({ hasText: "เกณฑ์ผ่าน" }).first();
    const workbench = page.locator("#workbench");
    const clang = workbench.locator("label").filter({ hasText: "คอมไพเลอร์ Clang WASM" });
    const total = await notes.count();
    expect(total).toBeGreaterThan(0);
    const opened = () => notes.evaluateAll((nodes) => nodes.filter((node) => (node as HTMLDetailsElement).open).length);
    const firstParagraph = async () => (await page.locator(".prose p").first().boundingBox())?.y ?? Number.POSITIVE_INFINITY;
    const height = page.viewportSize()?.height ?? 0;

    const cues: (string | null)[] = [];
    const openAt: number[] = [];
    for (const [tier, label] of [[1, "พื้นฐาน"], [2, "ลงลึก"], [3, "มืออาชีพ"]] as const) {
      await depth(page, label).click();
      await expect(page.getByRole("radio", { name: label })).toBeChecked();
      if (tier === 2) await expect.poll(opened).toBeGreaterThan(0);
      else await expect.poll(opened).toBe(tier === 1 ? 0 : total);
      openAt.push(await opened());
      await expect(criteria).not.toHaveAttribute("open");
      cues.push(await cue(page).textContent());
      const line = await cue(page).evaluate((node) => node.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(node).lineHeight));
      expect(line, `cue ${tier} keeps to one line`).toBeLessThan(1.5);
      expect(await firstParagraph(), `first paragraph at depth ${tier}`).toBeLessThan(height * 0.7);
      await expect(workbench.locator('[data-slot="evidence"]')).toHaveCount(tier === 1 ? 0 : 1);
      await expect(clang).toBeVisible({ visible: tier === 3 });
      await expect(workbench.getByRole("button", { name: "เริ่มจากไฟล์ว่าง" })).toHaveCount(tier === 3 ? 1 : 0);
      await expect(page.getByRole("list", { name: "สะพานข้ามภาษา" })).toHaveCount(tier === 3 ? 1 : 0);
      expect(await overflow(page)).toEqual([0, 0]);
    }
    expect(new Set(cues).size).toBe(3);
    // Each step deeper opens more notes: some wait for มืออาชีพ.
    expect(openAt[1]).toBeLessThan(openAt[2] ?? 0);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);

    // The next lesson, never opened before, starts at the same depth.
    await page.goto(UNI_C_STAGE1);
    await expect(page.getByRole("radio", { name: "มืออาชีพ" })).toBeChecked();
    await expect.poll(opened).toBe(await notes.count());
  });
}

test("มืออาชีพ: an empty file is one press away, and so is the draft it replaced", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, "// work I care about\nint main(void) { return 0; }\n");
  await depth(page, "มืออาชีพ").click();
  await expect(editor(page, MAIN)).toContainText("// work I care about");
  const bench = panel(page, MAIN);
  await bench.getByRole("button", { name: "เริ่มจากไฟล์ว่าง" }).click();
  await expect(editor(page, MAIN)).toHaveText("");
  await page.reload();
  await expect(editor(page, MAIN)).toHaveText("");
  await bench.getByRole("button", { name: "เอาโค้ดเดิมกลับมา" }).click();
  await expect(editor(page, MAIN)).toContainText("// work I care about");
});

test("a tutor turn carries the depth, and the offline answer asks a deeper question", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const ask = async (label: string) => {
    await page.keyboard.press("Escape");
    await depth(page, label).click();
    const dock = await openDock(page);
    const sending = page.waitForRequest("**/api/ai/tutor");
    const responding = page.waitForResponse("**/api/ai/tutor");
    await dock.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" }).fill("ช่วยดูโค้ดตรงนี้หน่อย");
    await page.keyboard.press("Enter");
    const body = await (await responding).text();
    return {
      depthTier: ((await sending).postDataJSON() as { depthTier: number }).depthTier,
      question: /event: done\ndata: (.*)/.exec(body)?.[1],
    };
  };
  const basic = await ask("พื้นฐาน");
  const pro = await ask("มืออาชีพ");
  expect([basic.depthTier, pro.depthTier]).toEqual([1, 3]);
  expect(basic.question).toBeTruthy();
  expect(pro.question).not.toBe(basic.question);
});

test("W4-03: Alt+J stays shut behind a dialog opened over the Sandbox at full depth", async ({ page }) => {
  await page.goto(`${UNI_C_STAGE0}?tier=3`);
  await expect(page.getByRole("radio", { name: "มืออาชีพ" })).toBeChecked();
  await task(page, SANDBOX).click();
  const dock = page.locator(".jk-dock");
  await expect(dock).toBeHidden();
  await page.getByRole("button", { name: "binary", exact: true }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: /binary/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Alt+KeyJ");
  await expect(dock).toBeHidden();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
});
