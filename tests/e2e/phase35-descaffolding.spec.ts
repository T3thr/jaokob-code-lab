import { expect, overflow, setCode, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P35-DESCAF-001: 3-band Progressive De-Scaffolding & Thai Compiler Doctor
// across Desktop 1440×900, Tablet 768×1024, and Mobile 390×844 in Light and Dark themes.
const BROKEN_C = "int main(void) {\n  return missing_var;\n}\n";
const themeHere = () => (test.info().project.name === "tablet" ? "dark" : "light");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), themeHere());
});

async function expectFits(page: import("@playwright/test").Page) {
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeHere());
  expect(await overflow(page)).toBe(0);
  if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
}

test("Stage 0 (full): expands Thai Compiler Doctor under raw diagnostics with no production banner", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const workbench = page.locator("#workbench");
  await expect(workbench.locator('[data-slot="production-banner"]')).toHaveCount(0);
  await setCode(page, BROKEN_C);
  await workbench.getByRole("button", { name: /^รัน/ }).click();

  const raw = workbench.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" });
  await expect(raw).toContainText("missing_var");
  const doctor = workbench.locator('section[data-slot="compiler-doctor"][data-band="full"]');
  await expect(doctor).toBeVisible();
  await expect(doctor).toContainText("เกิดอะไรขึ้น");
  await expect(doctor).toContainText("ทำไมเครื่องถึงงง");
  await expect(doctor).toContainText("ลองตรวจ 2 จุดนี้");
  await expectFits(page);
});

test("Stage 3 (guided): raw diagnostics first, Thai Compiler Doctor collapsed until opened", async ({ page }) => {
  await page.goto("/learn/c-cpp/university-c/stage-03-loops-and-modular-atm");
  const workbench = page.locator("#workbench");
  await expect(workbench.locator('[data-slot="production-banner"]')).toHaveCount(0);
  await setCode(page, BROKEN_C);
  await workbench.getByRole("button", { name: /^รัน/ }).click();

  const raw = workbench.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" });
  await expect(raw).toContainText("missing_var");
  const doctor = workbench.locator('details[data-slot="compiler-doctor"][data-band="guided"]');
  await expect(doctor).toBeVisible();
  await expect(doctor).not.toHaveAttribute("open", "");
  await doctor.locator("summary").click();
  await expect(doctor).toHaveAttribute("open", "");
  await expect(doctor).toContainText("เกิดอะไรขึ้น");
  await expectFits(page);
});

test("Stage 6 C (production): displays Clang -Wall -Wextra banner and collapsed doctor", async ({ page }) => {
  await page.goto("/learn/c-cpp/university-c/stage-06-linked-list-stack-queue");
  const workbench = page.locator("#workbench");
  await expect(workbench.locator('[data-slot="production-banner"]')).toHaveText(
    "โหมดมาตรฐานงานจริง: Clang -Wall -Wextra",
  );
  await setCode(page, BROKEN_C);
  await workbench.getByRole("button", { name: /^รัน/ }).click();

  const raw = workbench.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" });
  await expect(raw).toContainText("missing_var");
  const doctor = workbench.locator('details[data-slot="compiler-doctor"][data-band="production"]');
  await expect(doctor).toBeVisible();
  await expect(doctor).not.toHaveAttribute("open", "");
  await expectFits(page);
});

test("nu-303203 Stage 9 Tier 3 (production): displays production mode banner", async ({ page }) => {
  await page.goto("/learn/c-cpp/nu-303203/stage-09-lab08-thingspeak-cloud?tier=3");
  const workbench = page.locator("#workbench");
  await expect(workbench.locator('[data-slot="production-banner"]')).toHaveText("โหมดมาตรฐานงานจริง");
  await expectFits(page);
});
