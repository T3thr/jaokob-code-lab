import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { CurriculumError, historyParams, historyPath, LANGUAGES_ROOT, lessonParams, loadCards, loadLesson, loadLexicon } from "./curriculum";
import { resolveContentLink } from "./lesson-links";
import { buildPreviewRegistry, excerptOf, pickPagePreviewRegistry, type PreviewEntry } from "./preview-registry";

const registry = buildPreviewRegistry("c-cpp");
const STAGE0 = "/learn/c-cpp/university-c/stage-00-binary-ascii-stdio";
const STORY = "/learn/c-cpp/history/00-silicon-to-c";
const ofKind = <K extends PreviewEntry["kind"]>(kind: K) =>
  Object.entries(registry).filter((pair): pair is [string, Extract<PreviewEntry, { kind: K }>] => pair[1].kind === kind);

describe("buildPreviewRegistry(c-cpp)", () => {
  it("holds every lexicon entry whole, under lexicon:<id>", () => {
    const lexicon = loadLexicon("c-cpp");
    expect(ofKind("lexicon")).toHaveLength(lexicon.size);
    const { stageNumber: _, ...binary } = lexicon.get("binary") ?? { stageNumber: 0 };
    expect(registry["lexicon:binary"]).toEqual({ kind: "lexicon", href: "#lexicon", ...binary });
  });

  it("holds every card under its anchor in the deck, without the review answer", () => {
    const cards = loadCards("c-cpp");
    expect(ofKind("card").map(([key]) => key)).toEqual(cards.map((card) => `/cards#${card.id}`));
    expect(registry["/cards#CARD-OP-BITMASK"]).toMatchObject({
      kind: "card",
      id: "CARD-OP-BITMASK",
      titleTh: "สูตรบิตมาสก์",
      titleEn: "Bitmask Recipes",
      stageNumber: 2,
      evidenceTier: "E3",
      reviewQuestionTh: expect.stringContaining("flags = 11"),
      href: "/cards#CARD-OP-BITMASK",
    });
    expect(JSON.stringify(registry)).not.toContain(cards[0]?.review.answerTh);
  });

  it("holds every lesson with its cards and terms, each of which has an entry of its own", () => {
    const pages = ofKind("lesson").filter(([key]) => !key.includes("#"));
    expect(pages.map(([key]) => key)).toEqual(lessonParams().map((p) => `/learn/${p.lang}/${p.track}/${p.lesson}`));
    expect(registry[STAGE0]).toMatchObject({
      kind: "lesson",
      titleTh: "Stage 0: บิต ตาราง ASCII และโครงโปรแกรมภาษา C แรก",
      stageNumber: 0,
      trackTitleTh: "ภาษา C มาตรฐานสำหรับวิชาเขียนโปรแกรมระดับมหาวิทยาลัย",
      excerptTh: expect.stringMatching(/^ตัวอักษร S บนหน้าจอมาจากไหน/),
      href: STAGE0,
    });
    for (const [key, page] of pages) {
      expect(page.relatedCards?.length, key).toBeGreaterThan(0);
      expect(page.relatedLexicon?.length, key).toBeGreaterThan(0);
      for (const card of page.relatedCards ?? []) expect(registry[card.href]?.kind).toBe("card");
      for (const term of page.relatedLexicon ?? []) expect(registry[`lexicon:${term.id}`]?.kind).toBe("lexicon");
    }
  });

  it("holds every authored #section-id of a lesson with that section's own excerpt", () => {
    for (const { lang, track, lesson } of lessonParams()) {
      const { layers } = loadLesson(lang, track, lesson).lesson;
      for (const id of [layers.history.mdxSectionId, layers.mentalModel.mdxSectionId])
        expect(registry[`/learn/${lang}/${track}/${lesson}#${id}`], `${lesson}#${id}`).toBeDefined();
    }
    expect(registry[`${STAGE0}#history-stdio`]).toMatchObject({
      sectionTitleTh: "ที่มา: ภาษา C และไลบรารี stdio",
      excerptTh: expect.stringMatching(/^ปี 1972 ที่ Bell Labs/),
      href: `${STAGE0}#history-stdio`,
    });
    // Inline code in a heading is plain text here.
    expect(registry["/learn/c-cpp/iot/stage-00-silicon-and-binary#sketch-skeleton"]).toMatchObject({
      sectionTitleTh: "โครงสเก็ตช์: setup() กับ loop()",
    });
  });

  it("holds the history story and its sections under the ids the page renders for unmarked headings", () => {
    expect(registry[STORY]).toMatchObject({ kind: "history", titleTh: expect.stringContaining("จากซิลิคอนสู่ภาษา C") });
    expect(registry[`${STORY}#1-สวิตช์มาก่อนตัวเลข`]).toMatchObject({ sectionTitleTh: "1. สวิตช์มาก่อนตัวเลข" });
    expect(registry[`${STORY}#4-สายเลือด-cpl--bcpl--b--c`]).toBeDefined();
    expect(ofKind("history")).toHaveLength(10);
  });

  it("gives every page and section a short, plain, non-empty excerpt", () => {
    for (const [key, entry] of [...ofKind("lesson"), ...ofKind("history")]) {
      const limit = key.includes("#") ? 121 : 201;
      expect(entry.excerptTh.length, key).toBeGreaterThan(20);
      expect(entry.excerptTh.length, key).toBeLessThanOrEqual(limit);
      // A header name is C, not markup: `<stdio.h>` in a code span is part of the sentence.
      expect(entry.excerptTh.replace(/#include\s*<[\w./]+>|<[\w./]+\.h>/g, ""), key).not.toMatch(/`|\*\*|\]\(|\[#|<\/?[A-Za-z]|\| :?-|\n/);
    }
  });

  it("names no private document, source file or machine path", () => {
    const text = JSON.stringify(registry);
    expect(text).not.toMatch(/\.mdx?\b|\.yaml\b|docs\/|sprints|changelog|traceability|SESSION_BOARD|AGENTS|\.agents|\/Users\/|raw\/inbox/);
    expect(text).not.toContain(LANGUAGES_ROOT);
    for (const [key, { href }] of Object.entries(registry)) expect(href === key || (href === "#lexicon" && key.startsWith("lexicon:"))).toBe(true);
  });

  it("survives JSON, drops unused lesson titleEn, caches only default root, and stays well under budget", () => {
    const json = JSON.stringify(registry);
    expect(JSON.parse(json)).toEqual(registry);
    expect(gzipSync(json).length).toBeLessThan(90_000);
    expect(registry[STAGE0]).not.toHaveProperty("titleEn");
    expect(buildPreviewRegistry("c-cpp")).toBe(registry);
  });

  it("stays under 120 KB gzipped and 120 KB raw per page at 165+ lexicon entries (3x scale budget)", () => {
    const scaled = { ...registry };
    const template = registry["lexicon:binary"];
    if (template?.kind !== "lexicon") throw new Error("missing template lexicon entry");
    const stems = ["semaphore", "mutex", "deadlock", "watchdog", "interrupt", "bootloader", "register", "pipeline", "debounce", "hysteresis", "brownout", "endianness", "alignment", "checksum", "telemetry"];
    const contexts = ["RTOS", "SPI", "I2C", "UART", "PWM", "DMA", "ADC", "DAC", "CAN", "JTAG", "MMIO", "NVIC", "GPIO", "MQTT", "HTTP"];
    const roots = ["ละติน แปลว่า ตัวกั้นสัญญาณ", "กรีก แปลว่า จังหวะเวลาคงที่", "ฝรั่งเศส แปลว่า บัฟเฟอร์พักข้อมูล", "อังกฤษ แปลว่า วงจรหน่วงกันแกว่ง", "ละติน แปลว่า เส้นทางส่งคำสั่ง", "เยอรมัน แปลว่า หน้าต่างตรวจขอบเขต", "กรีก แปลว่า พื้นที่หน่วยความจำร่วม", "อังกฤษ แปลว่า สภาวะแรงดันตกชั่วคราว", "ละติน แปลว่า การเรียงลำดับไบต์"];
    const meanings = ["ควบคุมสิทธิ์เข้าถึงทรัพยากรร่วมของงานหลายเธรด", "ป้องกันการแกว่งของหน้าสัมผัสด้วยช่วงต่างแรงดัน", "ตรวจสอบค่าผิดปกติจากเซนเซอร์ก่อนสั่งเปิดรีเลย์", "จัดวางข้อมูลตามขอบเขตไบต์ของซีพียู 32 บิต", "สลับบริบทการประมวลผลเมื่อเกิดสัญญาณขัดจังหวะ", "ส่งต่อเฟรมข้อมูลแบบไม่บล็อกลูปหลักของบอร์ด", "แยกส่วนรีจิสเตอร์ฮาร์ดแวร์ออกจากตัวแปรสแต็ก", "บีบอัดผลรวมตรวจสอบเพื่อจับข้อมูลเสียหายระหว่างทาง", "ลดสัญญาณรบกวนดิจิทัลบนขารับปุ่มกดแบบแอกทีฟโลว์"];
    const histories = ["ริเริ่มในงานระบบปฏิบัติการเมนเฟรมทศวรรษ 1960", "พัฒนาต่อยอดในไมโครคอนโทรลเลอร์ตระกูล 8051", "บรรจุในมาตรฐาน POSIX และ C11 สำหรับงานระบบ", "แพร่หลายมากในเฟิร์มแวร์ควบคุมหุ่นยนต์ยุคปี 1990", "กลายเป็นแนวคิดหลักของ ESP-IDF และ FreeRTOS", "ใช้แก้ปัญหาการล็อกบัสในเครือข่ายเซนเซอร์อุตสาหกรรม", "ปรับปรุงจากงานสื่อสารอนุกรมความเร็วสูงในโทรคมนาคม", "พิสูจน์ความถูกต้องในบทปฏิบัติการระบบสมองกลฝังตัว"];
    const ipaSyllables = ["ˈsɛm.ə", "ˈmjuː.tɛks", "ˈdɛd.lɒk", "ˈwɒtʃ.dɒɡ", "ˌɪn.təˈrʌpt", "ˈbuːt.loʊ", "ˈrɛdʒ.ɪs", "ˈpaɪp.laɪn", "diːˈbaʊns", "ˌhɪs.təˈriː", "ˈbraʊn.aʊt", "ˈɛn.di.ən"];
    const thPhonetics = ["เซม-อะ-ฟอร์", "มิว-เทกซ์", "เดด-ล็อก", "วอตช์-ด็อก", "อิน-เทอ-รัปต์", "บูต-โหลด", "เร-จิส-เตอร์", "ไปป์-ไลน์", "ดี-เบานซ์", "ฮิส-เทอ-รี-ซิส", "บราวน์-เอาต์", "เอน-เดียน-เนส"];
    const existing = ofKind("lexicon").length;
    const needed = Math.max(0, 165 - existing);
    for (let i = 0; i < needed; i++) {
      const stem = stems[i % stems.length] ?? "term";
      const ctx = contexts[(i * 7 + Math.floor(i / stems.length)) % contexts.length] ?? "IO";
      const id = `${stem}-${ctx.toLowerCase()}-${i}`;
      scaled[`lexicon:${id}`] = {
        ...template,
        id,
        termEn: `${stem} ${ctx} #${i}`,
        ipa: `/${ipaSyllables[(i * 5) % ipaSyllables.length]}.${ctx.toLowerCase()}.${i}/`,
        thaiPhonetic: `${thPhonetics[(i * 5) % thPhonetics.length]}-${ctx}-${i}`,
        literalRootTh: `${roots[(i * 4 + 1) % roots.length]} (${stem} ${ctx})`,
        csMeaningTh: `${meanings[(i * 7 + 2) % meanings.length]} ในบริบท ${ctx} และ ${stem} ระดับปฏิบัติการ ${i + 1}`,
        historyNoteTh: `${histories[(i * 3 + 5) % histories.length]} สำหรับกลไก ${stem} บน ${ctx}`,
      };
    }
    const pages = [
      ...lessonParams().map((p) => loadLesson(p.lang, p.track, p.lesson).mdxPath),
      ...historyParams().map((p) => historyPath(p.lang, p.story)),
    ].map((path) => ({ path, mdx: readFileSync(join(LANGUAGES_ROOT, path), "utf8") }));
    expect(Object.keys(scaled).filter((k) => k.startsWith("lexicon:")).length).toBeGreaterThanOrEqual(165);
    expect(gzipSync(JSON.stringify(scaled)).length).toBeLessThan(120_000);
    for (const { path, mdx } of pages) {
      expect(Buffer.byteLength(JSON.stringify(pickPagePreviewRegistry(scaled, path, mdx))), path).toBeLessThan(120_000);
    }
  });
});

describe("pickPagePreviewRegistry (W11-02)", () => {
  const STAGE0_MDX = "c-cpp/tracks/university-c/modules/stage-00-binary-ascii-stdio/lesson.mdx";
  const pages = [
    ...lessonParams().map((p) => loadLesson(p.lang, p.track, p.lesson).mdxPath),
    ...historyParams().map((p) => historyPath(p.lang, p.story)),
  ].map((path) => ({ path, mdx: readFileSync(join(LANGUAGES_ROOT, path), "utf8") }));
  const pick = (mdx: string) => pickPagePreviewRegistry(registry, STAGE0_MDX, mdx);

  it("keeps every c-cpp page under 120 KB of raw JSON", () => {
    expect(pages).toHaveLength(30);
    for (const { path, mdx } of pages) {
      const size = Buffer.byteLength(JSON.stringify(pickPagePreviewRegistry(registry, path, mdx)));
      expect(size, path).toBeGreaterThan(2);
      expect(size, path).toBeLessThan(120_000);
    }
  });

  it("holds every previewable link of every page and all a linked lesson's view links to", () => {
    let links = 0;
    for (const { path, mdx } of pages) {
      const picked = pickPagePreviewRegistry(registry, path, mdx);
      for (const [, href = ""] of mdx.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = resolveContentLink(path, href, () => undefined);
        const entry = target === null ? undefined : registry[target];
        if (!target || !entry) continue;
        links++;
        expect(picked[target], `${path} → ${target}`).toBe(entry);
        const lesson = registry[target.split("#")[0] ?? ""];
        if (lesson?.kind !== "lesson") continue;
        for (const key of [
          lesson.href,
          ...(lesson.relatedCards ?? []).map((card) => card.href),
          ...(lesson.relatedLexicon ?? []).map((term) => `lexicon:${term.id}`),
        ])
          expect(picked[key], `${path} → ${key}`).toBe(registry[key]);
      }
    }
    // The peeking links Wave 11 shipped with: an extractor that finds nothing must not pass, more links may.
    expect(links).toBeGreaterThanOrEqual(27);
  });

  it("brings a linked section, its lesson and that lesson's cards and terms, and nothing else", () => {
    const lesson = registry[STAGE0];
    if (lesson?.kind !== "lesson") throw new Error("no Stage 0 entry");
    expect(Object.keys(pick("[ที่มา](./lesson.mdx#history-stdio)")).sort()).toEqual(
      [
        STAGE0,
        `${STAGE0}#history-stdio`,
        ...(lesson.relatedCards ?? []).map((card) => card.href),
        ...(lesson.relatedLexicon ?? []).map((term) => `lexicon:${term.id}`),
      ].sort(),
    );
  });

  it("reads <CardRef>, <PeekLink>, titled links and percent-encoded Thai ids", () => {
    const section = `${STORY}#1-สวิตช์มาก่อนตัวเลข`;
    expect(Object.keys(pick('ดู <CardRef id="CARD-OP-BITMASK" /> ก่อน'))).toEqual(["/cards#CARD-OP-BITMASK"]);
    expect(Object.keys(pick('<CardRef\n  id="CARD-OP-NOT"\n>นิเสธ</CardRef>'))).toEqual(["/cards#CARD-OP-NOT"]);
    expect(Object.keys(pick(`<PeekLink href="${STAGE0}#lexicon" entryKey="lexicon:binary">binary</PeekLink>`))).toEqual(["lexicon:binary"]);
    expect(Object.keys(pick(`<PeekLink href="${STORY}">x</PeekLink>`))).toEqual([STORY]);
    expect(Object.keys(pick('[x](../../../../cards/CARD-OP-NOT.yaml "การ์ด")'))).toEqual(["/cards#CARD-OP-NOT"]);
    for (const hash of ["1-สวิตช์มาก่อนตัวเลข", encodeURIComponent("1-สวิตช์มาก่อนตัวเลข")])
      expect(Object.keys(pick(`[x](../../../../history/00-silicon-to-c.mdx#${hash})`))).toEqual([section]);
  });

  it("ignores fenced code, unknown targets and malformed escapes", () => {
    const body = '<CardRef id="CARD-OP-BITMASK" />\n[x](../../../../cards/CARD-OP-NOT.yaml)';
    for (const [fence, indent] of [["```", ""], ["~~~~", ""], ["```", "   "]])
      expect(pick(`${indent}${fence}mdx\n${body}\n${indent}${fence}\n`), fence).toEqual({});
    expect(pick('<CardRef id="CARD-NOPE" /> [a](../nope/lesson.mdx) [b](./lesson.mdx#%E0%) [c](https://example.com)')).toEqual({});
  });
});

describe("containment", () => {
  const sandbox = mkdtempSync(join(tmpdir(), "cp-web-preview-"));
  const root = join(sandbox, "languages");
  cpSync(LANGUAGES_ROOT, root, { recursive: true });
  afterAll(() => rmSync(sandbox, { recursive: true, force: true }));

  it("rejects a language that is not a discovered slug", () => {
    for (const lang of ["../..", "_template", "python"]) expect(() => buildPreviewRegistry(lang, root)).toThrow(CurriculumError);
  });

  it("refuses a lesson body that a symlink points outside the language folder", () => {
    const outside = join(sandbox, "private.mdx");
    writeFileSync(outside, "# Private\n");
    const body = join(root, "c-cpp/tracks/iot/modules/stage-01-types-and-memory/lesson.mdx");
    rmSync(body);
    symlinkSync(outside, body);
    expect(() => buildPreviewRegistry("c-cpp", root)).toThrow(CurriculumError);
  });
});

describe("excerptOf", () => {
  it("keeps the prose and drops code, tables, headings, components and markdown syntax", () => {
    const mdx = [
      "## หัวข้อ [#id]",
      "",
      "อ่าน **ค่า** จาก `scanf` ใน [บทถัดไป](../b/lesson.mdx)",
      "",
      "```c",
      "int hidden = 1; // ## not a heading",
      "```",
      "",
      "<MentalModelSlot />",
      "",
      "<TrapCard",
      "  belief={<>ซ่อน <code>a</code></>}",
      "  truth={<>b</>}",
      "/>",
      "",
      '<DeepDive title="ลึก">',
      "",
      "รายละเอียดที่พับไว้",
      "",
      "</DeepDive>",
      "",
      "| ก | ข |",
      "| :--- | :---: |",
      "| 1 | 2 |",
      "",
      "1. ข้อแรก",
      "2. ข้อสอง",
    ].join("\n");
    expect(excerptOf(mdx)).toBe("อ่าน ค่า จาก scanf ใน บทถัดไป · ข้อแรก · ข้อสอง");
  });

  it("drops a diagram whole, however its props are laid out (DR-W12-001)", () => {
    const cells = '{ label: "int b", value: "a > b /> {", offset: 32, bytes: 4 },\n    { label: "\\"x\\"", kind: "padding" }';
    for (const diagram of [
      `<MemoryLayoutDiagram\n  title="ผัง"\n  cells={[\n    ${cells},\n  ]}\n  note="รวม 44"\n/>`,
      `<MemoryLayoutDiagram title="ผัง" cells={[\n    ${cells}\n]} />`,
      `<MemoryLayoutDiagram title="ผัง"\n  cells={[${cells.replace("\n", "")}]}\n  />`,
      `  <MemoryLayoutDiagram\n    title="ผัง"\n\n    cells={[]} />`,
      '<BitFieldDiagram title="x" bits={0b1011} width={4} groups={[{ from: 3, to: 0, label: "ก" }]} />',
      '<FlowDiagram\n  title="x"\n  steps={[{ id: "a", label: "i < 5" }]}\n  edges={[{ from: "a", to: "a", label: "-> วน" }]}\n/>',
      '<TimingDiagram\n  title="x"\n  signals={[{ name: "LED", levels: [{ at: 0, high: true }] }]} />',
      '<PinoutWiringDiagram\n  title="x"\n  connections={[\n    { gpio: "GPIO 23", role: "OUTPUT", component: "LED" },\n  ]}\n/>',
      '<StepWalkthrough\n  title="ก้าว"\n  code={"a -> b /> {"}\n  steps={[{ titleTh: "เริ่ม", stateSummaryTh: "x=1", explanationTh: "อธิบาย" }]}\n/>',
      '<CompareCode\n  title="เทียบ"\n  left={{ labelTh: "ซ้าย", code: "a /> b", noteTh: "เก่า" }}\n  right={{ labelTh: "ขวา", code: "c", noteTh: "ใหม่" }}\n/>',
      '<CodeAnatomy\n  title="ชำแหละ"\n  code={"int x = 1;"}\n  parts={[{ id: "x", token: "x", line: 1, roleTh: "ตัวแปร", detailTh: "บน Stack" }]}\n  lifelines={[{ name: "x", scopeTh: "main", bornLine: 1, endLine: 1 }]}\n/>',
      '<IpoPlanner\n  title="แผน"\n  promptTh="จัดกลุ่ม"\n  items={[{ id: "i1", labelTh: "ปุ่ม", bucket: "input" }]}\n/>',
    ]) {
      expect(excerptOf(`## ข [#x]\n\nก่อนภาพ\n\n${diagram}\n\nหลังภาพ`), diagram).toBe("ก่อนภาพ หลังภาพ");
      expect(excerptOf(`${diagram}\n\nหลังภาพ`), diagram).toBe("หลังภาพ");
    }
  });

  it("falls back to the table or the labelled misconceptions of a section without prose", () => {
    expect(excerptOf("## x\n\n| อาการ | สาเหตุ | แก้ |\n| --- | --- | --- |\n| `a \\|\\| b` | ข | ค |\n")).toBe("a || b: ข");
    expect(excerptOf("<TrapCard\n  belief={<>ใช้ <code>{\"a >= b\"}</code></>}\n  truth={<>ผิด</>}\n/>")).toBe("ที่มักเข้าใจผิด: ใช้ a >= b");
  });

  it("cuts at a word boundary and never inside a Thai cluster", () => {
    const cut = excerptOf("ที่นี่มีน้ำอยู่".repeat(40), 100);
    expect(cut.length).toBeLessThanOrEqual(100);
    expect(cut.endsWith("…")).toBe(true);
    expect("ที่นี่มีน้ำอยู่".repeat(40).charAt(cut.length - 1)).not.toMatch(/\p{M}/u);
  });

  it("unwraps inline components and HTML to their text, and drops self-closing ones (W11-03)", () => {
    expect(excerptOf('<Term id="bit">บิต</Term> คือสวิตช์ ดู <CardRef id="CARD-OP-NOT">**ตัวกลับบิต**</CardRef> ก่อน')).toBe(
      "บิต คือสวิตช์ ดู ตัวกลับบิต ก่อน",
    );
    // A paragraph that opens and closes with a tag is still prose, not a block component.
    expect(excerptOf('<Term id="bit">บิต</Term> อ่านต่อที่ <CardRef id="CARD-OP-NOT" />')).toBe("บิต อ่านต่อที่");
    expect(excerptOf('<Term id="bit">บิต</Term> กับ <CardRef id="CARD-OP-NOT">การ์ด</CardRef>')).toBe("บิต กับ การ์ด");
    expect(excerptOf('ก่อน <CardRef id="CARD-OP-NOT" /> หลัง <Term\n  id="bit"\n/> จบ')).toBe("ก่อน หลัง จบ");
    expect(excerptOf("<code>x</code> คูณ 2<sup>n</sup> และ V<sub>f</sub><br/>")).toBe("x คูณ 2n และ Vf");
    expect(excerptOf('<Term id="a" title="a > b">ก</Term>')).toBe("ก");
  });

  it("keeps angle brackets that are code, in prose and in a misconception", () => {
    expect(excerptOf("ใส่ `#include <stdio.h>` แล้วเช็ก a < b")).toBe("ใส่ #include <stdio.h> แล้วเช็ก a < b");
    expect(excerptOf('<TrapCard\n  belief={<><Term id="x">ลืม</Term> <code>{"#include <stdio.h>"}</code></>}\n/>')).toBe(
      "ที่มักเข้าใจผิด: ลืม #include <stdio.h>",
    );
  });

  it("cuts a single token longer than the limit between graphemes, not down to an ellipsis (W11-03)", () => {
    expect(excerptOf("x".repeat(300), 50)).toBe(`${"x".repeat(49)}…`);
    // Four UTF-16 units per base letter with three combining marks: 49 is mid-cluster.
    expect(excerptOf("e\u0301\u0323\u0308".repeat(80).normalize("NFD"), 50)).toBe(`${"e\u0323\u0301\u0308".repeat(12)}…`);
  });
});
