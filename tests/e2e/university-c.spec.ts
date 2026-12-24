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
  await expect(tabs.getByRole("tab")).toHaveText(["คอนโซล", "หน่วยความจำ", "แผนผังการทำงาน", "ผลตรวจ"]);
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
  // FR-P25-GAM-001: both halves make one milestone; it is practice, so it claims no evidence tier.
  await expect
    .poll(async () => (await readStore<{ kind: string; evidenceTier?: string }>(page, "logbook")).map((e) => [e.kind, e.evidenceTier]))
    .toEqual([["warmup-done", undefined]]);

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

// DR-W9-001: Tab indents, and one Escape frees Tab again (WCAG 2.1.2), with a caret or a selection.
test("Tab and Shift+Tab indent the code, Escape then Tab leaves the editor", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const editor = page.locator(".cm-content");
  const lines = () => page.locator(".cm-line").allTextContents();
  await setCode(page, "int a;\nint b;\nint c;");
  await expect(page.getByText("Tab / Shift+Tab ย่อหน้า · Esc แล้ว Tab ออกจากช่องโค้ด")).toBeVisible();

  await page.keyboard.press("Tab");
  expect(await lines()).toEqual(["  int a;", "int b;", "int c;"]);
  await expect(editor).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await lines()).toEqual(["int a;", "int b;", "int c;"]);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Tab");
  expect(await lines()).toEqual(["  int a;", "  int b;", "  int c;"]);

  // The selection is still active: one Escape is enough, forwards to the run button and backwards.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^รัน/ })).toBeFocused();
  await editor.focus();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift+Tab");
  await expect(editor).not.toBeFocused();
  expect(await lines()).toEqual(["  int a;", "  int b;", "  int c;"]);

  // Coming back, Tab indents again.
  await editor.focus();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("Tab");
  expect((await lines())[0]).toBe("    int a;");
});

test("pronunciation: speaks before the voices load, then falls back from a failing cloud voice", async ({ page }) => {
  // Headless Chromium has no dependable voices, so the page gets a speechSynthesis whose cloud voice always fails.
  await page.addInitScript(() => {
    const voices: object[] = [];
    const spoken: { text: string; voice: string | null; lang: string }[] = [];
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      cancel: () => {},
      speak: (u: { text: string; voice: { name: string; localService: boolean } | null; lang: string; onend: () => void; onerror: (e: object) => void }) => {
        spoken.push({ text: u.text, voice: u.voice?.name ?? null, lang: u.lang });
        setTimeout(() => (u.voice?.localService === false ? u.onerror({ error: "network" }) : u.onend()));
      },
    });
    class Utterance {
      voice = null;
      text: string;
      constructor(text: string) {
        this.text = text;
      }
    }
    const loadVoices = () => {
      voices.push(
        { name: "Albert", lang: "en-US", localService: true },
        { name: "Google US English", lang: "en-US", localService: false },
        { name: "Samantha", lang: "en-US", localService: true },
      );
      synth.dispatchEvent(new Event("voiceschanged"));
    };
    for (const [key, value] of Object.entries({ speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, spoken, loadVoices }))
      Object.defineProperty(window, key, { value, configurable: true });
  });
  const spoken = () => page.evaluate(() => (window as unknown as { spoken: unknown[] }).spoken);
  await page.goto(UNI_C_STAGE0);
  await page.getByRole("button", { name: "binary", exact: true }).click();
  const popover = page.getByRole("dialog", { name: /binary/ });
  const play = popover.getByRole("button", { name: "ฟังเสียง" });

  await expect(popover).toContainText("เสียงอ่าน: ค่าเริ่มต้นของระบบ (en-US)");
  await play.click();
  expect(await spoken()).toEqual([{ text: "binary", voice: null, lang: "en-US" }]);

  await page.evaluate(() => (window as unknown as { loadVoices: () => void }).loadVoices());
  await expect(popover).toContainText("เสียงอ่าน: Google US English");
  await play.click();
  await expect(popover).toContainText("เสียงอ่าน: Samantha");
  expect((await spoken()).slice(1)).toEqual([
    { text: "binary", voice: "Google US English", lang: "en-US" },
    { text: "binary", voice: "Samantha", lang: "en-US" },
  ]);
  await expect(popover.getByRole("alert")).toHaveCount(0);
});

// FR-P25-FLOW-002: the flow view is drawn from the trace, so the authored Stage 6 list shows real blocks.
test("Stage 6 flow view: heap blocks, pointer arrows, a freed block, a timeline jump and synced stdout", async ({ page }) => {
  await page.goto("/learn/c-cpp/university-c/stage-06-linked-list-stack-queue");
  await setCode(
    page,
    readRepoFile("content/languages/c-cpp/tracks/university-c/modules/stage-06-linked-list-stack-queue/solution.c"),
  );
  await page.getByRole("textbox", { name: "ข้อมูลที่ป้อนให้โปรแกรมทาง stdin" }).fill("push 7\npush 8\npop\nquit\n");
  const workbench = page.locator("#workbench");
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.locator("#workbench pre").first()).toContainText("Freed 1 nodes");
  await workbench.getByRole("tab", { name: "หน่วยความจำ" }).click();

  const flow = workbench.locator('[data-slot="execution-flow"]');
  const heap = workbench.getByRole("region", { name: "Heap", exact: true });
  const stdout = flow.locator('[data-slot="flow-stdout"]');
  const slider = workbench.getByRole("slider");
  const next = workbench.getByRole("button", { name: "ถัดไป" });
  await expect(heap).toHaveCount(0);
  await expect(stdout).toHaveText("โปรแกรมยังไม่ได้พิมพ์อะไรออกมา");

  /** Steps until `done` holds; the trace is a few dozen steps long. */
  const stepUntil = async (done: () => Promise<boolean>) => {
    for (let i = 0; i < 80 && !(await done()); i++) await next.click();
    expect(await done()).toBe(true);
  };
  // Two pushed nodes: the second one's next field points at the first.
  await stepUntil(async () => (await flow.locator('[data-edge="heap-heap"]').count()) > 0);
  await expect(heap.locator("[data-heap]")).toHaveCount(2);
  await expect(heap).toContainText("จองที่บรรทัด 91 · 8 B");
  expect(await flow.locator('[data-edge="stack-heap"]').count()).toBeGreaterThan(0);
  await expect(flow.getByRole("img")).toHaveAccessibleName(/มีลูกศร \d+ เส้น และกล่องบน Heap 2 กล่อง/);

  // Labels stay readable and the page never scrolls sideways, whatever the viewport.
  const fit = await flow.evaluate((view) => ({
    page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    labels: [...view.querySelectorAll("svg text")].map((text) => {
      const svg = text.closest("svg") as SVGSVGElement;
      return (Number(text.getAttribute("font-size")) * svg.getBoundingClientRect().width) / svg.viewBox.baseVal.width;
    }),
  }));
  expect(fit.page).toBeLessThanOrEqual(0);
  expect(fit.labels.length).toBeGreaterThan(4);
  expect(Math.min(...fit.labels)).toBeGreaterThanOrEqual(11);
  const small = await flow.locator("button").evaluateAll((nodes) =>
    nodes.filter((node) => Math.min(node.getBoundingClientRect().width, node.getBoundingClientRect().height) < 44).length,
  );
  expect(small).toBe(0);

  // pop() frees the top node: a badge for this step, and its pointer is left hanging.
  await stepUntil(async () => (await heap.locator("[data-freed]").count()) > 0);
  await expect(heap.locator("[data-freed]")).toHaveText("heap#2 คืนด้วย free() แล้ว (8 ไบต์)");
  await expect(heap.locator("[data-heap]")).toHaveCount(1);
  // W10-01: the reason shows whole, and no name runs into the label at the end of its row.
  await expect(flow.getByRole("img")).toContainText("คืนแล้ว");
  const collisions = await flow.locator("svg [data-box]").evaluateAll((boxes) =>
    boxes.flatMap((box) => {
      const texts = [...box.querySelectorAll("text")].map((text) => ({
        text: text.textContent,
        y: text.getAttribute("y"),
        end: text.hasAttribute("text-anchor"),
        rect: text.getBoundingClientRect(),
      }));
      return texts
        .filter((label) => label.end && texts.some((name) => !name.end && name.y === label.y && name.rect.right > label.rect.left))
        .map((label) => label.text);
    }),
  );
  expect(collisions).toEqual([]);
  await expect(stdout).toHaveText("โปรแกรมยังไม่ได้พิมพ์อะไรออกมา");
  await stepUntil(async () => (await stdout.textContent()) === "pop 8\n");

  // A timeline node jumps the stepper and the editor line with it; arrow keys go on from there.
  const timeline = flow.getByRole("list", { name: "ขั้นการทำงาน" });
  const at = Number(await slider.inputValue());
  const target = timeline.getByRole("button").first();
  const name = (await target.getAttribute("aria-label")) ?? "";
  const [, number, line] = /ขั้นที่ (\d+) บรรทัด (\d+)/.exec(name) ?? [];
  expect(Number(number) - 1).toBeLessThan(at);
  await target.click();
  await expect(slider).toHaveValue(String(Number(number) - 1));
  const marked = page.locator(".cm-stepLine");
  await expect(marked).toHaveCount(1);
  const source = readRepoFile(
    "content/languages/c-cpp/tracks/university-c/modules/stage-06-linked-list-stack-queue/solution.c",
  ).split("\n");
  await expect(marked).toHaveText(source[Number(line) - 1] ?? "");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue(String(Number(number)));
  await expect(timeline.locator('[aria-current="step"]')).toBeFocused();
  await page.keyboard.press("End");
  await expect(stdout).toContainText("Freed 1 nodes");
  await expect(heap).toHaveCount(0);
});

// DR-W11-001: a cross-link peeks at its target in one dialog, from data the page already holds.
test("a cross-link peeks offline, replaces in place, walks back and returns focus", async ({ page, context }) => {
  await page.goto(UNI_C_STAGE0);
  const mobile = test.info().project.name === "mobile";
  const dialogs = page.locator('[aria-modal="true"]');
  const dock = page.locator(".jk-dock");
  const story = page.locator(".prose").getByRole("link", { name: "จากซิลิคอนสู่ภาษา C" });
  const next = page.locator('.prose a[href="/learn/c-cpp/university-c/stage-01-types-memory-buffer"]');
  await next.scrollIntoViewIfNeeded();
  await story.scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  const dockWasOpen = await dock.isVisible();

  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await context.setOffline(true);
  try {
    await story.click();
    const peek = page.getByRole("dialog", { name: /จากซิลิคอนสู่ภาษา C/ });
    await expect(peek).toBeVisible();
    await expect(dialogs).toHaveCount(1);
    await expect(page).toHaveURL(UNI_C_STAGE0);
    await expect(peek.getByRole("link", { name: "เปิดอ่านเต็ม" })).toHaveAttribute("href", "/learn/c-cpp/history/00-silicon-to-c");
    await page.keyboard.press("Escape");
    await expect(dialogs).toHaveCount(0);
    await expect(story).toBeFocused();

    await next.click();
    const lesson = dialogs.getByRole("heading", { level: 2 });
    await expect(lesson).toContainText("หน่วยความจำ");
    const lessonTitle = (await lesson.textContent()) ?? "";
    const full = dialogs.getByRole("link", { name: "เปิดอ่านเต็ม" });
    await expect(full).toHaveAttribute("href", "/learn/c-cpp/university-c/stage-01-types-memory-buffer");

    // W4-03: the dock neither opens nor closes behind the dialog, and focus stays inside it.
    const focusInside = () => dialogs.evaluate((node) => node.contains(document.activeElement));
    await page.keyboard.press("Alt+KeyJ");
    expect(await dock.isVisible()).toBe(dockWasOpen);
    await expect(dialogs).toHaveCount(1);
    const stops = await dialogs.locator("a, button").count();
    for (const key of ["Tab", "Shift+Tab"])
      for (let i = 0; i <= stops; i++) {
        await page.keyboard.press(key);
        expect(await focusInside(), `${key} #${i + 1}`).toBe(true);
      }

    /** The panel fits the viewport, and on a phone every control in it is a 44 px target. */
    const expectFit = async () => {
      // The panel slides in over 200 ms, so its settled box is polled.
      await expect
        .poll(() =>
          dialogs.evaluate((node) => {
            const box = node.getBoundingClientRect();
            return box.top >= 0 && box.left >= 0 && box.bottom <= window.innerHeight && box.right <= window.innerWidth && node.scrollWidth <= node.clientWidth;
          }),
        )
        .toBe(true);
      if (!mobile) return;
      const sizes = await dialogs.locator("a, button").evaluateAll((nodes) =>
        nodes.map((node) => ({ name: node.textContent, w: node.getBoundingClientRect().width, h: node.getBoundingClientRect().height })),
      );
      expect(sizes.filter(({ w, h }) => w < 44 || h < 44)).toEqual([]);
    };
    await expectFit();

    // A term, then back, then a card: always the same single dialog.
    const back = dialogs.getByRole("button", { name: "ย้อนกลับ" });
    await expect(back).toHaveCount(0);
    await dialogs.locator('a[href$="#lexicon"]').first().click();
    await expect(dialogs.getByRole("button", { name: "ฟังเสียง" })).toBeVisible();
    await expect(dialogs).toHaveCount(1);
    expect(await focusInside()).toBe(true);
    await expectFit();
    await back.click();
    await expect(lesson).toHaveText(lessonTitle);
    await expect(back).toHaveCount(0);
    await dialogs.locator('a[href^="/cards#"]').first().click();
    await expect(dialogs).toContainText("คำถามทบทวน");
    await expect(dialogs).toHaveCount(1);
    await expectFit();

    await page.keyboard.press("Escape");
    await expect(dialogs).toHaveCount(0);
    await expect(next).toBeFocused();
    expect(requests).toEqual([]);
  } finally {
    await context.setOffline(false);
  }

  // Back online, the full page of a card is that card in the deck.
  await next.click();
  const card = dialogs.locator('a[href^="/cards#"]').first();
  const href = (await card.getAttribute("href")) ?? "";
  await card.click();
  await dialogs.getByRole("link", { name: "เปิดอ่านเต็ม" }).click();
  await expect(page).toHaveURL(href);
  await expect(dialogs).toHaveCount(0);
  await expect(page.locator(href.slice("/cards".length))).toBeInViewport();
});

test("a modified click on a cross-link opens the full page in a new tab", { tag: "@desktop" }, async ({ page, context }) => {
  await page.goto(UNI_C_STAGE0);
  const opened = context.waitForEvent("page");
  await page.locator(".prose").getByRole("link", { name: "จากซิลิคอนสู่ภาษา C" }).click({ modifiers: ["ControlOrMeta"] });
  await expect(await opened).toHaveURL("/learn/c-cpp/history/00-silicon-to-c");
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
});

// W11-01: crossing xl swaps the article's own scroller for the page's, which carries the clicked link far off screen.
test("a peek stays on screen when its link leaves the viewport under it", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await page.locator('.prose a[href="/learn/c-cpp/university-c/stage-01-types-memory-buffer"]').click();
  const peek = page.locator('[aria-modal="true"]');
  await peek.locator('a[href$="#lexicon"]').first().click();
  /** The whole panel, close button included, lies inside a viewport of this height. */
  const expectOnScreen = (height: number) =>
    expect
      .poll(async () => {
        const box = await peek.boundingBox();
        return Boolean(box && box.y >= 16 && box.y + box.height <= height - 16);
      })
      .toBe(true);
  await page.setViewportSize({ width: 1024, height: 700 });
  const link = await page.locator('.prose a[href="/learn/c-cpp/university-c/stage-01-types-memory-buffer"]').boundingBox();
  expect(link && (link.y > 700 || link.y + link.height < 0), "the link is off screen").toBe(true);
  await expectOnScreen(700);
  await peek.getByRole("button", { name: "ย้อนกลับ" }).click({ timeout: 5_000 });
  await expectOnScreen(700);
  await expect(peek.getByRole("link", { name: "เปิดอ่านเต็ม" })).toBeInViewport({ ratio: 1 });
});
