import { expect, IOT_STAGE0, overflow, setCode, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P35-VIS-001 & FR-P35-MEDIA-001: MachineTheater, BuildPipelineTheater, and interactive isr-latency
// across Desktop 1440×900, Tablet 768×1024, and Mobile 390×844 in Light and Dark themes.
const themeHere = () => (test.info().project.name === "mobile" ? "dark" : "light");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), themeHere());
});

async function expectFits(page: import("@playwright/test").Page) {
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeHere());
  expect(await overflow(page)).toBe(0);
  if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
}

test("C Stage 0: MachineTheater open and synced, 4 tabs intact, BuildPipelineTheater above Flowchart", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const workbench = page.locator("#workbench");
  const tabs = workbench.getByRole("tablist", { name: "แผงโต๊ะทดลอง" }).getByRole("tab");
  await expect(tabs).toHaveText(["คอนโซล", "หน่วยความจำ", "แผนผังการทำงาน", "ผลตรวจ"]);

  await setCode(page, '#include <stdio.h>\nint main(void) {\n  int a = 1;\n  printf("%d\\n", a);\n  return 0;\n}\n');
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();

  await tabs.nth(1).click();
  const theater = workbench.locator('details[data-slot="machine-theater"]');
  await expect(theater).toBeVisible();
  await expect(theater).toHaveAttribute("open", "");
  await expect(theater).toHaveAttribute("data-topology", "c");
  const before = await theater.locator('[data-slot="machine-narration"]').textContent();
  await workbench.getByRole("button", { name: "ถัดไป" }).click();
  await expect(theater.locator('[data-slot="machine-narration"]')).not.toHaveText(before ?? "");

  await tabs.nth(2).click();
  const pipeline = workbench.locator('[data-slot="build-pipeline"]');
  await expect(pipeline).toBeVisible();
  await expect(pipeline.locator("button[data-station]")).toHaveCount(5);
  await pipeline.locator('button[data-station="preprocess"]').click();
  await expect(pipeline.getByRole("status")).toContainText("stdio.h");
  await expect(workbench.locator('[data-slot="flowchart"]')).toBeVisible();
  await expectFits(page);
});

test("IoT Stage 0: ESP32 MachineTheater open and 5 tabs intact; BuildPipelineTheater visible", async ({ page }) => {
  await page.goto(IOT_STAGE0);
  const workbench = page.locator("#workbench");
  const tabs = workbench.getByRole("tablist", { name: "แผงโต๊ะทดลอง" }).getByRole("tab");
  await expect(tabs).toHaveText(["บอร์ด ESP32", "หน่วยความจำและบิต", "แผนผังการทำงาน", "Serial และผลตรวจ", "บอร์ดจริง (E1)"]);

  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();

  await tabs.nth(1).click();
  const theater = workbench.locator('details[data-slot="machine-theater"]');
  await expect(theater).toBeVisible();
  await expect(theater).toHaveAttribute("open", "");
  await expect(theater).toHaveAttribute("data-topology", "iot");
  await expect(theater.locator('[data-actor="gpio"]')).toBeVisible();
  await expect(theater.locator('[data-actor="wifi"]')).toBeVisible();

  await tabs.nth(2).click();
  await expect(workbench.locator('[data-slot="build-pipeline"] button[data-station]')).toHaveCount(5);
  await expect(workbench.locator('[data-slot="flowchart"]')).toBeVisible();
  await expectFits(page);
});

test("IoT Stage 5: interactive isr-latency works and MachineTheater starts collapsed on Stage 3+", async ({ page }) => {
  await page.goto("/learn/c-cpp/iot/stage-05-isr-relay-motor");
  const isr = page.getByRole("region", { name: "งบเวลาและควอนตัมของ ISR (Interrupt Latency)" });
  await expect(isr).toBeVisible();
  await isr.locator("label").filter({ hasText: "1200 µs" }).click();
  await expect(isr.getByRole("status")).toContainText("เกินงบ");
  await isr.getByRole("button", { name: /volatile/ }).click();
  await expect(isr.getByRole("status")).toContainText("ไม่มี volatile");

  const workbench = page.locator("#workbench");
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();
  await workbench.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const theater = workbench.locator('details[data-slot="machine-theater"]');
  await expect(theater).toBeVisible();
  await expect(theater).not.toHaveAttribute("open", "");
  await theater.locator("summary").click();
  await expect(theater).toHaveAttribute("open", "");
  await expectFits(page);
});
