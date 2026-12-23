import { expect, readRepoFile, readStore, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-UI-001/002 · FR-RUN-001/002 · FR-CON-001: the code-and-memory loop from the home page to a reload.
const SOLUTION = readRepoFile(
  "content/languages/c-cpp/tracks/university-c/modules/stage-00-binary-ascii-stdio/solution.c",
);
const INFINITE = "int main(void){ while(1){} return 0; }";

test("Standard C Stage 0: lexicon, warm-up, run, checks, infinite-loop guard and reload", async ({ page }) => {
  test.slow();
  await page.goto("/");
  // The radios are visually hidden inside their labels, so the learner clicks the label.
  await page.locator("label").filter({ hasText: "ภาษา C มาตรฐาน" }).click();
  await page.locator("label").filter({ hasText: /^ลงลึก$/ }).click();
  await expect(page.getByRole("radio", { name: "ลงลึก" })).toBeChecked();
  await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).click();
  await expect(page).toHaveURL(`${UNI_C_STAGE0}?tier=2`);
  await expect(page.getByRole("radio", { name: "ลงลึก" })).toBeChecked();

  // code-and-memory: console, stdin queue and memory, never the breadboard.
  await expect(page.getByRole("region", { name: "Virtual ESP32 Bench Tier 1" })).toHaveCount(0);
  const tabs = page.getByRole("tablist", { name: "แผงโต๊ะทดลอง" });
  await expect(tabs.getByRole("tab")).toHaveText(["คอนโซล", "หน่วยความจำ", "ผลตรวจ"]);
  await expect(page.getByRole("heading", { name: "คิวบัฟเฟอร์ของ stdin" })).toBeVisible();

  // 6-layer pronunciation popover: IPA, Thai reading, both rates; Escape returns focus.
  const term = page.getByRole("button", { name: "binary", exact: true }).filter({ visible: true }).first();
  await term.click();
  const popover = page.getByRole("dialog", { name: /binary/ });
  await expect(popover).toBeVisible();
  await expect(popover).toContainText("/ˈbaɪ.nə.ri/");
  await expect(popover).toContainText("ไบ-นะ-รี");
  await expect(popover.getByRole("button", { name: "1.0x" })).toHaveAttribute("aria-pressed", "true");
  await popover.getByRole("button", { name: "0.75x" }).click();
  await expect(popover.getByRole("button", { name: "0.75x" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(term).toBeFocused();

  // Warm-up: Predict, then the Parsons puzzle solved from the keyboard only.
  const warmup = page.getByRole("region", { name: "อุ่นเครื่องก่อนลงมือ" });
  await warmup.getByRole("textbox").fill("5 + 2 = 7\n5 + 2 = 7END");
  await warmup.getByRole("button", { name: "ส่งคำทาย แล้วดูผลจริง" }).click();
  await expect(warmup.getByRole("status")).toContainText("ทายตรงกับผลจริง");
  await warmup.getByRole("tab", { name: /เรียงบรรทัดโค้ด/ }).click();
  const solution = [
    "#include <stdio.h>",
    "int main(void) {",
    'printf("Hello, NU!\\n");',
    "return 0;",
    "}",
  ];
  const lines = warmup.getByRole("tabpanel").filter({ visible: true }).locator("ol > li code");
  for (const [target, text] of solution.entries()) {
    const order = (await lines.allTextContents()).map((line) => line.trim());
    for (let at = order.indexOf(text); at > target; at--) {
      await warmup.getByRole("button", { name: `เลื่อนบรรทัด ${text} ขึ้น` }).focus();
      await page.keyboard.press("Enter");
      await expect.poll(async () => (await lines.nth(at - 1).textContent())?.trim()).toBe(text);
    }
  }
  await warmup.getByRole("button", { name: "ตรวจลำดับ" }).click();
  await expect(warmup.getByText("ถูก 5/5 บรรทัด")).toBeVisible();
  await expect(warmup.getByText("ทำแล้ว 2/2")).toBeVisible();

  // An infinite loop is cut off inside the runner worker (its 10,000-step guard trips before the
  // 2 s terminate() timeout) while the page keeps answering input.
  const run = page.getByRole("button", { name: /^รัน/ });
  await setCode(page, INFINITE);
  await run.click();
  // The guard can trip before a poll ever sees "กำลังรัน", so only the settled state is asserted.
  await expect(page.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).toContainText(
    "execution stopped after 10000 steps: possible infinite loop",
    { timeout: 10_000 },
  );
  await expect(run).toBeEnabled();
  await tabs.getByRole("tab", { name: "หน่วยความจำ" }).click();
  await expect(tabs.getByRole("tab", { name: "หน่วยความจำ" })).toHaveAttribute("aria-selected", "true");
  await tabs.getByRole("tab", { name: "คอนโซล" }).click();
  await expect(tabs.getByRole("tab", { name: "คอนโซล" })).toHaveAttribute("aria-selected", "true");

  // The reference solution: Ctrl/Cmd+Enter runs it, then every E3 check passes and unlocks cards.
  await setCode(page, SOLUTION);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.locator("#workbench pre").filter({ hasText: "===== Score Report =====" })).toContainText(
    "Initial : S = 83 = 0x53",
  );
  await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(page.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id).sort())
    .toEqual(["CARD-C-STDIO-PRINTF", "CARD-TYPE-BIT-BYTE"]);
  await expect
    .poll(async () => (await readStore<{ code: string }>(page, "drafts"))[0]?.code)
    .toBe(SOLUTION);

  // Reload: the draft, the goal tier and the lesson progress come back from IndexedDB.
  await page.goto(UNI_C_STAGE0);
  await expect(page.locator(".cm-content")).toContainText("Stage 0 · ใบสรุปคะแนน (Score Report) · เฉลย");
  expect((await readStore<{ code: string }>(page, "drafts"))[0]?.code).toBe(SOLUTION);
  await expect(page.getByRole("radio", { name: "ลงลึก" })).toBeChecked();
  await expect(page.getByText("ทำแล้ว 2/2")).toBeVisible();
  const lessons = await readStore<{ key: string; checksPassedAt?: number; targetTier?: number }>(page, "lessons");
  expect(lessons).toContainEqual(
    expect.objectContaining({ key: "c-cpp/university-c/stage-00-binary-ascii-stdio", targetTier: 2, checksPassedAt: expect.any(Number) }),
  );
});

test("reading order: lexicon, history and mental model come before the warm-up, ids stay unique", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const warmup = page.getByRole("region", { name: "อุ่นเครื่องก่อนลงมือ" });
  await expect(warmup).toBeAttached();
  const order = await page.evaluate(() => {
    const at = (selector: string) => document.querySelector(selector);
    const before = (a: Element | null, b: Element | null) =>
      Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const warm =
      [...document.querySelectorAll("section")].find(
        (section) => section.querySelector("h2")?.textContent === "อุ่นเครื่องก่อนลงมือ",
      ) ?? null;
    return {
      lexicon: before(at("#lexicon"), at(".prose")),
      history: before(at('[id^="history-"]'), warm),
      mentalModel: before(at('[id^="mental-model-"]'), warm),
      // The authored #primm-predict heading is followed directly by the warm-up slot.
      slot: Boolean(at("#primm-predict")?.nextElementSibling?.contains(warm)),
      defenseIds: document.querySelectorAll("#professor-defense").length,
    };
  });
  expect(order).toEqual({ lexicon: true, history: true, mentalModel: true, slot: true, defenseIds: 1 });
});

test("an edit made right before leaving the lesson is still there on return", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, "// written just before leaving\nint main(void) { return 0; }\n");
  // No wait for the 400 ms save debounce: leaving the lesson must write the draft itself.
  await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "การ์ดสะสม" }).click();
  await expect(page).toHaveURL("/cards");
  await page.goto(UNI_C_STAGE0);
  await expect(page.locator(".cm-content")).toContainText("// written just before leaving");
});

test("an edit followed by an immediate reload is still there after the reload", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, "// typed just before F5\nint main(void) { return 0; }\n");
  // No wait for the debounce and no IndexedDB polling: the reload can abort the IndexedDB write.
  await page.reload();
  await expect(page.locator(".cm-content")).toContainText("// typed just before F5");
});

for (const [module, ext, output] of [
  ["stage-01-types-memory-buffer", "c", "struct_message: fields 41 + padding 3 = 44 bytes"],
  ["stage-03-loops-and-modular-atm", "c", "Deposited 500"],
  ["stage-04-arrays-strings-pointers", "c", "Top: Malee (88)"],
  ["stage-05-heap-recursion-files", "c", "Average: 81.00"],
  ["stage-06-linked-list-stack-queue", "c", "Freed 4 nodes"],
] as const) {
  test(`Standard C ${module}: the reference solution runs and passes every E3 check`, async ({ page }) => {
    await page.goto(`/learn/c-cpp/university-c/${module}`);
    await setCode(page, readRepoFile(`content/languages/c-cpp/tracks/university-c/modules/${module}/solution.${ext}`));
    await page.getByRole("button", { name: /^รัน/ }).click();
    await expect(page.locator("#workbench pre").first()).toContainText(output);
    await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(page.getByText(/^ผ่าน (\d+)\/\1 กรณี · E3$/)).toBeVisible();
  });
}

// FR-P2-RUN-002: the lab-manual dialect runs with teaching warnings, and only while the mode is on.
test("NU 303203 Compat Mode runs main() with conio.h and getch(), Strict Mode rejects it", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(
    page,
    '#include <stdio.h>\n#include "conio.h"\nmain() {\n  char key = getch();\n  printf("key = %c\\n", key);\n}\n',
  );
  await page.getByRole("textbox", { name: "ข้อมูลที่ป้อนให้โปรแกรมทาง stdin" }).fill("K");
  await page.getByText("ตั้งค่าตัวรันขั้นสูง").click();
  const compat = page.getByRole("checkbox", { name: /^โหมดเข้ากันได้กับสมุดแล็บ NU 303203/ });
  const run = page.getByRole("button", { name: /^รัน/ });
  const diagnostics = page.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" });
  const stdout = page.locator("#workbench pre").first();

  await compat.check();
  await run.click();
  await expect(stdout).toHaveText("key = K\n");
  await expect(diagnostics).toContainText("warning · NU 303203 Compat: 'main()' has no return type");
  await expect(diagnostics).toContainText("warning · NU 303203 Compat: <conio.h> and getch()");
  await expect(diagnostics).not.toContainText("error ·");

  await compat.uncheck();
  await run.click();
  await expect(diagnostics).toContainText("error · 'conio.h' is a Windows-only header, not ISO C");
  await expect(stdout).toHaveText("");
});

// FR-P2-WASM-001: nothing of the 104 MB compiler loads before it is asked for, and Cache Storage alone serves it after.
test("Clang WASM loads on demand, then compiles a new program from Cache Storage offline", { tag: "@desktop" }, async ({ page, context }) => {
  test.slow();
  const CACHE = "cp-yowasp-clang-v1";
  const TOOLCHAIN = /llvm\.core|llvm-resources/;
  const downloads: string[] = [];
  page.on("request", (request) => {
    if (TOOLCHAIN.test(request.url())) downloads.push(request.url());
  });
  await page.goto(UNI_C_STAGE0);
  await expect(page.locator(".cm-content")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => caches.keys())).not.toContain(CACHE);
  expect(downloads).toEqual([]);

  await page.getByText("ตั้งค่าตัวรันขั้นสูง").click();
  // The radio is visually hidden inside its label, so the learner clicks the label.
  await page.locator("label").filter({ hasText: "คอมไพเลอร์ Clang WASM" }).click();
  const stdout = page.locator("#workbench pre").first();
  /** Runs one C11 program through clang; each prints its own line, so a stale result never passes. */
  const compile = async (body: string, output: string) => {
    await setCode(page, `#include <stdio.h>\nint main(void) {\n  ${body}\n  return 0;\n}\n`);
    await page.getByRole("button", { name: /^รัน/ }).click();
    await expect(stdout).toHaveText(output, { timeout: 60_000 });
    await expect(page.getByText("โปรแกรมจบด้วย exit code 0")).toBeVisible();
    await expect(page.getByText(/^ผลรอบนี้มาจากคอมไพเลอร์ Clang WASM/).first()).toBeVisible();
  };

  await compile('printf("pointer = %zu bytes\\n", sizeof(void *));', "pointer = 4 bytes\n");
  // The tracker does see the worker's downloads, which is what makes the empty list below mean something.
  expect(downloads.some((url) => /llvm\.core\.[\w-]+\.wasm$/.test(url))).toBe(true);
  expect(downloads.some((url) => /llvm-resources\.[\w-]+\.tar$/.test(url))).toBe(true);
  const cached = await page.evaluate(
    async (name) => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname),
    CACHE,
  );
  expect(cached).toContainEqual(expect.stringMatching(/llvm\.core\.[\w-]+\.wasm$/));
  expect(cached).toContainEqual(expect.stringMatching(/llvm-resources\.[\w-]+\.tar$/));

  downloads.length = 0;
  await page.route(TOOLCHAIN, (route) => route.abort("internetdisconnected"));
  await compile('_Static_assert(sizeof(long) == 4, "ILP32"); printf("route blocked, long = %zu\\n", sizeof(long));', "route blocked, long = 4\n");
  expect(downloads).toEqual([]);

  // A route turns the HTTP cache off, and the worker script itself needs that cache with no network.
  await page.unroute(TOOLCHAIN);
  await context.setOffline(true);
  try {
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    await compile('printf("offline, sum = %d\\n", 19 + 23);', "offline, sum = 42\n");
    expect(downloads).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test("the Stage 0 bit switches sit under the mental-model heading and answer clicks", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const panel = page.getByRole("region", { name: "แผงสวิตช์ 8 บิต" });
  // Exactly one, placed by the authored heading and not by the fallback after the body.
  await expect(panel).toHaveCount(1);
  const underHeading = page
    .locator('#mental-model-bits-ascii ~ [data-slot="mental-model"]')
    .getByRole("region", { name: "แผงสวิตช์ 8 บิต" });
  await expect(underHeading).toBeVisible();

  const status = panel.getByRole("status");
  await expect(status).toContainText("64 + 1 = 65");
  const bit5 = panel.getByRole("button", { name: "บิต 5 น้ำหนัก 32" });
  await expect(bit5).toHaveAttribute("aria-pressed", "false");
  await bit5.click();
  await expect(bit5).toHaveAttribute("aria-pressed", "true");
  await expect(status).toContainText("64 + 32 + 1 = 97");
  await expect(status).toContainText("'a'");
  await expect(panel.getByRole("img")).toHaveAccessibleName(/01100001/);
});

test("a step and its editor line land in the same paint, scrolled into view", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const workbench = page.locator("#workbench");
  await expect(page.locator(".cm-content")).toBeVisible();
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await workbench.getByRole("tab", { name: "หน่วยความจำ" }).click();
  await expect(page.locator(".cm-stepLine")).toHaveCount(1);
  // React applies the click in a microtask; no paint can happen before the read that follows it, so a mark
  // that needs another task still shows the last step here.
  const steps = await page.evaluate(async () => {
    const next = [...document.querySelectorAll<HTMLElement>("#workbench button")].find((b) => b.textContent === "ถัดไป");
    const code = [...document.querySelectorAll(".cm-line")].map((line) => line.textContent);
    const seen: { line: number; expected?: string | null; marked?: string | null }[] = [];
    for (let i = 0; i < 4; i++) {
      next?.click();
      await Promise.resolve();
      const line = Number(/บรรทัด (\d+) ·/.exec(document.querySelector("#workbench")?.textContent ?? "")?.[1]);
      const mark = document.querySelector(".cm-stepLine");
      seen.push({ line, expected: code[line - 1], marked: mark?.textContent });
    }
    return seen;
  });
  expect(new Set(steps.map(({ line }) => line)).size, "every click moved to another line").toBe(4);
  for (const { line, expected, marked } of steps) expect(marked, `line ${line}`).toBe(expected);
  // The starter's later steps sit below the fold of the editor.
  for (let i = 0; i < 6; i++) await workbench.getByRole("button", { name: "ถัดไป" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const mark = document.querySelector(".cm-stepLine")?.getBoundingClientRect();
        const box = document.querySelector(".cm-scroller")?.getBoundingClientRect();
        return Boolean(mark && box && mark.top >= box.top && mark.bottom <= box.bottom);
      }),
    )
    .toBe(true);
  expect(await page.locator(".cm-scroller").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("stepping the memory view marks the running line in the editor until the code changes", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, "int main(void) {\n  int a = 1;\n  a = 2;\n  return a;\n}\n");
  const workbench = page.locator("#workbench");
  const marked = page.locator(".cm-stepLine");
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();
  await expect(marked).toHaveCount(0);

  await workbench.getByRole("tab", { name: "หน่วยความจำ" }).click();
  await expect(marked).toHaveText("  int a = 1;");
  await workbench.getByRole("button", { name: "ถัดไป" }).click();
  await expect(marked).toHaveText("  a = 2;");
  await workbench.getByRole("button", { name: "ถอย" }).click();
  await expect(marked).toHaveText("  int a = 1;");

  await workbench.getByRole("tab", { name: "คอนโซล" }).click();
  await expect(marked).toHaveCount(0);
  await workbench.getByRole("tab", { name: "หน่วยความจำ" }).click();
  await expect(marked).toHaveCount(1);
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(" ");
  await expect(marked).toHaveCount(0);
});
