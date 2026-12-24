---
title: "CHANGELOG"
timestamp: "2026-12-23T23:17:16+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-23T23:17:16+07:00"
version: "2.5.0"
status: "active"
owner: "main-director"
assembly_source: "docs/changelog/YYYY-MM/"
generator: "tools/docs/assemble-changelog.mjs"
source_sha256: "5e3d541402b2e27e03ba19dca70df4719fc6e115b3eacc756f041d0120a0f3b9"
---

# Changelog

บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ประกอบอัตโนมัติด้วย `pnpm docs:sync` จาก Change Record ใน `docs/changelog/YYYY-MM/` (เรียงใหม่ → เก่าตาม `timestamp`, โซนเวลา `+07:00`) ห้ามแก้ไฟล์นี้ด้วยมือ ให้เพิ่ม Change Record ฉบับใหม่ตาม `docs/changelog/README.md` แทน (บันทึกฉบับเต็มเป็นเอกสารส่วนตัวใน `.gitignore` จึงแสดงเป็นพาธ ไม่ใช่ลิงก์)

## [2.5.0] - 2026-12-23T23:17:16+07:00 (Wave 13 & Pre-Phase 3 (PHASE-02.5) Closeout: Calm Local-First Mastery Gamification & Final Audit)

- **Record ID:** `CR-20261223-2317`
- **Phase:** Pre-Phase 3 (PHASE-02.5) / Wave 13 (Calm Mastery Gamification & Final Closeout)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-2317-wave-13-calm-mastery-and-pre-phase-3-closeout.md`

ปิด Wave 13 (Calm Local-First Mastery Gamification) และปิดระยะ Pre-Phase 3 (PHASE-02.5 · Wave 9-13) ครบ 100% (9/9 ข้อกำหนด Verified) ด้วย Zero New npm Dependencies และ Zero Dopamine Slop: ขยาย apps/web/lib/db.ts เป็น db.version(2) แบบ backward-compatible เพิ่ม logbook store จำกัด 200 รายการ, optional milestones และ lastVisitedAt ใน LessonSchema, atomic milestone union merge(), idempotent recordLog() และ onCardsChange() listener; สร้าง lib/mastery.ts กลาง; ส่งมอบ 4 พื้นผิวสงบ (DueCardsBadge บน TopBar, Live Mastery Progress Rail บน HomeEntry, MicroChallenges แบบพับได้ใน Studio, และ Mastery Map พร้อมสมุดบันทึกแล็บใน LessonNav); ผ่าน /ponytail-audit ทั้งคลัง (0 Must-Fix defects), Local (1,170/1,170 Vitest x2, 41/41 routes + 7/7 bundle, 222/222 E2E x2), Public /tmp Clone (401 files Exit 0) และ Live 3-Viewport Visual QA (0 overflow, 0 small targets, 0 console errors)

---

## [2.5.0-wave12] - 2026-12-23T20:23:27+07:00 (Wave 12 Closeout: 5 Reusable /unslop SVG Diagram Primitives & Zero-Unanswered-Why 14-Lesson Depth Upgrade)

- **Record ID:** `CR-20261223-2023`
- **Phase:** Pre-Phase 3 (PHASE-02.5) / Wave 12 (Parallel Track A Diagrams + Track B 14-Lesson Depth)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-2023-wave-12-svg-diagrams-and-14-lesson-depth.md`

ปิด Wave 12 แบบ Parallel Track (Track A + Track B · 0 File Collision · Zero New npm Dependencies) ครบ 100%: Track A สร้าง 5 Reusable /unslop Data-Driven SVG Diagram Primitives (MemoryLayoutDiagram, BitFieldDiagram, FlowDiagram, TimingDiagram, PinoutWiringDiagram) พร้อม svg.ts กลาง (token paints, grapheme-safe Thai clip/wrap, interval lanes), Frame.tsx (WIDTH=360, fontSize=14, useId title/desc, 0 marker collision), ลงทะเบียนในหน้าบทเรียนและ /docs/design-system, ปรับ withoutBlocks() แบบนับวงเล็บใน preview-registry.ts, และเพิ่ม measureDiagrams() ตรวจครบทุกบททั้ง 3 viewports; Track B (Zero-Ponytail DR-W1-002) ยกระดับครบทั้ง 14 บทเรียน (Stage 0-6 ทั้ง 2 สาย) ด้วยตารางอธิบายทุกคำและทุกเลขในไฟล์เฉลยพร้อมอ้างอิง ISO C/TRM, แทรกแผนภาพจริง 39 ภาพ (10 M, 6 B, 11 F, 7 T, 5 P), <Term>, <CardRef> และ cross-links ครบทุกบท, ปิดบันทึก ISR ล้าสมัยใน IoT Stage 5 ครบทุกจุด ผ่าน Local (1,152/1,152 Vitest x2, 41/41 routes + 7/7 bundle, 209/209 E2E x2), Public /tmp Clone (397 files Exit 0) และ Live 3-Viewport Visual QA (minFontPx 12.47-15.56 px, 0 overflow, 0 faults)

---

## [2.5.0-wave11] - 2026-12-23T19:45:21+07:00 (Wave 11 Closeout: Zero-Context-Switching Cross-Link Preview System & Per-Page Registry Pruning)

- **Record ID:** `CR-20261223-1945`
- **Phase:** Pre-Phase 3 (PHASE-02.5) / Wave 11 (Zero-Context-Switching Cross-Link Preview System)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-1945-wave-11-cross-link-preview.md`

ปิด Wave 11 (Cross-Link Preview System) ของ Pre-Phase 3 ครบ 100% ด้วย Zero New npm Dependencies: สร้าง Build-Time Preview Registry (Lexicon, Cards, Lesson Sections, History) ผ่าน curriculum.ts พร้อมคัดเฉพาะชุดข้อมูลที่แต่ละหน้าเข้าถึงได้จริงใน 1 hop (ลดขนาดจาก 287,480 B เหลือ 11,402-22,883 B สำหรับบทเรียน และ 57,180 B สำหรับหน้าประวัติศาสตร์ ต่ำกว่าเพดาน 120 KB ทุกหน้า), สร้าง Single-Layer Peek Popover/Drawer แบบ replace-in-place + Back stack จำกัด 16 ขั้น + ปุ่มเปิดอ่านเต็ม (ออฟไลน์ 0 ms, คง W4-03 และ WCAG 2.5.8 ผ่าน semantic <a>), แชร์ Web Speech helper กับ LexiconTerm, เพิ่ม <CardRef /> และ anchor บน CardDeck, และปิดข้อค้นพบ Director Audit ครบทั้ง 3 ข้อ (W11-01 clamp พิกัด popover + resize listener กันหลุดจอเมื่อข้ามจุดตัด xl:, W11-02 per-page registry pruning + font-load guard + py-1.5 pill breathing room, W11-03 ลบแท็ก inline JSX/HTML และ grapheme fallback ใน excerptOf) ผ่าน Local (1,109/1,109 Vitest x2, 41/41 routes + 7/7 bundle, 203/203 E2E x2), Public /tmp Clone (386 files Exit 0) และ Live 3-Viewport Visual QA

---

## [2.5.0-wave10] - 2026-12-23T18:12:30+07:00 (Wave 10 Closeout: Pure-TS Heap Snapshots, ISR Edge Dispatch & Generic ExecutionFlowView)

- **Record ID:** `CR-20261223-1812`
- **Phase:** Pre-Phase 3 (PHASE-02.5) / Wave 10 (Generic Live Execution Flow Visualizer)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-1812-wave-10-execution-flow-heap-isr.md`

ปิด Wave 10 (Generic Live Execution Flow Visualizer) ของ Pre-Phase 3 ครบ 100% ด้วย Zero New npm Dependencies: ขยาย @cp/code-runner แบบ Pure TS ปิด shortcut ทั้ง interpreter.ts:1824 (MemorySnapshot.heap พร้อม block memoization และ cap 256 เซลล์/64 บล็อกกัน OOM) และ interpreter.ts:1709 (ยิง ISR callback จริงตาม pinEvents edges ใน delay()/loopTickMs พร้อม non-reentrant guard) รวมทั้งเพิ่ม StepKind และ streaming UTF-8 stdoutLength โดยคุม runner.worker.ts ที่ 27,933 B gzipped (< 200 KB, 0 third-party imports); สร้าง pointer-graph.ts และ ExecutionFlowView.tsx วาดเส้นเวลาการทำงาน, กราฟลูกศร Stack-to-Heap SVG อัตโนมัติสำหรับโค้ด C/ESP32 ใดก็ได้ (ป้ายไทยไม่ฉีกกลางสระ, ไม่มี ligature, 0 gradients/glows, คงชื่อแท็บและ stepper เดิม 100%) และปิดข้อค้นพบ Director Audit ทั้ง 4 ข้อ (W10-01..04) ผ่าน Local (1,061/1,061 Vitest x2, 7/7 bundle, 198/198 E2E x2), Public /tmp Clone (381 files Exit 0) และ Live Chrome DevTools 3 Viewports

---

## [2.4.0-wave9] - 2026-12-23T17:05:11+07:00 (Wave 9 Closeout: Web Speech Pronunciation Resilience, Inline Term API & CodeMirror Tab Indentation with WCAG 2.1.2 Single-Escape Exit)

- **Record ID:** `CR-20261223-1705`
- **Phase:** Pre-Phase 3 (PHASE-02.5) / Wave 9 (Priority 0 Bug Fixes)
- **Category:** `fixed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-1705-wave-9-voice-resilience-codemirror-tab.md`

ปิด Wave 9 (Priority 0 Bug Fixes) ของ Pre-Phase 3 ครบ 100%: แก้ Bug A เสียงอ่านคำศัพท์ฟรีให้เล่นได้แม้ getVoices() ยังว่างตอน cold start พร้อมคง W4-10 novelty guard เมื่อรายการเสียงโหลดแล้ว, เพิ่ม pickLocalVoice() fallback อัตโนมัติ 1 ครั้งเมื่อเสียง cloud (Google US English) ล้มเหลว, กัน Chromium GC/paused queue และไม่ยิง cancel() ข้าม instance ตอน mount, ใส่ไอคอนลำโพงข้างหัวข้อศัพท์และส่ง <Term> เข้า MDX; แก้ Bug B ประกาศ @codemirror/commands@6.11.2, ผูก Tab/Shift+Tab ย่อหน้า 2 ช่องว่าง และกด Escape ครั้งเดียวแล้ว Tab/Shift+Tab ออกจากช่องโค้ดได้เสมอทั้งตอนมีเคอร์เซอร์เดี่ยวและคลุมข้อความ (WCAG 2.1.2) พร้อมป้ายคีย์ลัดใต้ช่องโค้ดโดยคง stdout และ LED1 เหนือพับ 900 px ผ่าน Local (1,005/1,005 Vitest x2, 7/7 bundle, 192/192 E2E x2), Public /tmp Clone (378 files Exit 0) และ Live Chrome DevTools 3 Viewports

---

## [2.3.0-wave8] - 2026-12-23T14:04:37+07:00 (Wave 8 & Phase 2 Closeout: WebP 256/512 Derivatives, Live countTokens Contract, Offline WASM E2E, W8-V01 Fix & Phase 2 100% Sign-Off)

- **Record ID:** `CR-20261223-1404`
- **Phase:** Phase 2 / Wave 8 (Production Hardening & Phase 2 Sign-Off)
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-1404-wave-8-hardening-webp-offline-wasm-phase-2-closeout.md`

ปิด Wave 8 และลงนามปิด Phase 2 ครบ 100% (12/12 Requirements Verified) ด้วย Zero New npm Dependencies: สร้างและล็อกภาพ WebP 256x256 (9.6-11.4 KiB) และ 512x512 (24.7-30.2 KiB) ครบ 14 ไฟล์ด้วย host cwebp 1.6.0 พร้อมตัวตรวจขนาดภาพ RIFF/WEBP แบบ pure Node ใน verify:jaokob (ผ่าน public-only clone แม้ไม่มี cwebp และไม่มี jao-kob/) และต่อ img srcSet/sizes ใน @cp/mascot-jaokob/react + BenchSchematic, เพิ่ม server-only countPrefixTokens() ใน @cp/ai-tutor/server ปิด shortcut ทั้ง 2 จุดของ Wave 8 (เหลือ 8 รายการ Phase 3-4 ตาม /ponytail และ DR-W5-004), ขยาย Playwright Multi-Viewport E2E เป็น 186/186 ครอบคลุม Lazy @yowasp/clang Cache Storage offline จริง (route abort + context.setOffline(true)), NU 303203 Compat, Stage 4-6 ทั้ง 2 สาย, Bench Tier 2 ADC1/LCD/PWM และ circuit-alert, และปิดบั๊กภาพ W8-V01 (การ์ดเลือกสายเรียนบน / ล้น +51 px) ที่ตรวจเจอผ่าน Chrome DevTools MCP พร้อมผ่าน Director Independent Final Review, Local (979/979 Vitest, 7/7 bundle, 186/186 E2E x2) และ Public-Only Clone (378 files)

---

## [2.2.0-wave7] - 2026-12-23T07:02:10+07:00 (Wave 7: Calm 2-Pane Studio Redesign (DR-W7-001), Stage 0-6 Dual-Track Curriculum, NU 303203 Lab 1-7, Bench Tier 2 Live Lessons, 25 Cards & 78-Item Ingestion Ledger Closure)

- **Record ID:** `CR-20261223-0702`
- **Phase:** Phase 2 / Pre-Wave 7 Prototype (DR-W7-001) + Wave 7 Parallel Curriculum
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-23-0702-wave-7-redesign-curriculum-stage4-6-nu303203.md`

ปิด Pre-Wave 7 Redesign Prototype (DR-W7-001) และ Wave 7 Parallel Curriculum (DR-W7-002 ถึง DR-W7-004) ครบ 100% แบบ Zero Technical Debt: ปรับ Desktop Studio เป็น Calm 2-Pane Focus (คืนความกว้าง +612 px, ยุบ LessonNav และ JaoKobTutorDock เริ่มต้น, พับตั้งค่าตัวรันขั้นสูงเหนือ fold, สร้างคอมโพเนนต์ /unslop 2 ตัวคือ DeepDive และ TrapCard), รีโทรฟิต Stage 0-3 ทั้ง 8 บทเป็น Interactive Textbook พร้อมโจทย์คู่ขนาน NU 303203 Lab01-1 ถึง Lab04-3, เขียน Stage 4-6 ครบทั้ง 2 สาย (university-c และ iot เปิด benchTier: 2 จริงใน Stage 5-6 พร้อม Opto-Relay + 1N4007, L298N + DC Motor, ADC1 POT/LDR และ I2C LCD 16x2 + Lab04-4 ถึง Lab 7), เพิ่มการ์ดดาต้าชีต 12 ใบพร้อม SVG เฉพาะใบ (รวม 25 ใบ มี CARD-HW-NODEMCU-TO-ESP32) และศัพท์ IPA ใหม่ 33 คำ (รวม 63 คำ), บันทึก adc34/adc35 ใน _template/README.md, ปิด INGESTION_LEDGER.yaml ครบ 78/78 รายการเป็น ingested ด้วย target_files สาธารณะ, ผ่าน Director Independent Zero-Bias Audit (ปิด 4/4 P2 W7-01..W7-04, 0 P0/P1, 0 Wave 6 defects, 0 new shortcuts), Local 953/953 Vitest x2 + 6/6 bundle + 158/158 Playwright E2E, และ Disposable Public-Only Clone

---

## [2.1.0-wave6] - 2026-12-22T19:54:17+07:00 (Wave 6: Bench Tier 2 Simulator, Tier 2 Safety Guards, Web Serial E1 (esptool-js 0.7.1) & 8 Interactive Mental-Model Explorables)

- **Record ID:** `CR-20261222-1954`
- **Phase:** Phase 2 / Wave 6 + Batch 6.5 (Bench Tier 2, Web Serial E1 & 8 Interactive Explorables)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-22-1954-wave-6-circuit-sim-tier2-webserial-explorables.md`

ปิด Wave 6 และ Batch 6.5 ของ Phase 2 ครบ 100% (DR-W6-001 ถึง DR-W6-006): ขยาย CircuitDiagramSchema และ wokwiPinForGpio พร้อมปิด 3 shortcuts เดิม (circuit.ts:4, verify-schema.mjs:156, esp32-hal.ts:40 + แก้สลับขา GND.2/GND.3 ตรง Wokwi board), สร้างระบบจำลอง Bench Tier 2 (ADC1 POT/LDR GPIO 34/35, LEDC Core 3.x PWM, HD44780 I2C LCD 0x27/0x3F, Active-Low Opto-Relay + 1N4007, L298N H-Bridge + DC Motor) คู่กับ 5 Tier 2 Safety Guards (relay-missing-flyback, i2c-five-volt-pullup, l298n-missing-common-gnd, L298N strapping, LEDC input-only/SPI-flash, ADC2 + Wi-Fi/ESP-NOW) เชื่อมครบถึง @cp/ai-tutor และ BFF, แยก subpath @cp/circuit-sim/serial ด้วย lazy esptool-js 0.7.1 พร้อม Web Serial Monitor 115200 baud และ Verified .bin Flasher (E1 vs E3/E4), เพิ่ม 8 Interactive Mental-Model Explorables + Step Debugger เชื่อม Active Line ใน CodeMirror 6 (@codemirror/view 6.44.3), ผ่าน Director Independent Review (0 P0/P1/P2, 0 new shortcuts), Local 912/912 Vitest x2 + 6/6 bundle isolation + 136/136 Playwright E2E, Disposable Public-Only Clone (326 files), และ Live Chrome DevTools MCP Audit (0 console errors)

---

## [2.0.0-wave5] - 2026-12-15T01:13:49+07:00 (Wave 5: Step 0.5 NU 303203 Ingestion, Code Runner Tier A Stage 4–6, NU Legacy Compat & Lazy @yowasp/clang WASM Worker)

- **Record ID:** `CR-20261215-0113`
- **Phase:** Phase 2 / Wave 5 (Step 0/0.5 + Batch 5A–5C)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-15-0113-wave-5-code-runner-wasm-clang.md`

ปิด Wave 5 ของ Phase 2 ครบ 100% (DR-W5-000 ถึง DR-W5-008): จัดระเบียบและถอดความภาพคู่มือ NU 303203 ครบ 78 ภาพ (หน้า 1–76 และภาคผนวก ASCII หน้า 111) พร้อม MANIFEST.sha256 และ INGESTION_LEDGER.yaml, ขยาย @cp/code-runner Tier A รองรับ Stage 4–6 (pointers, static, enum, self-referential struct, string.h, stdlib.h heap + exit, math.h, Arduino Core 3.x ledcAttach/ledcWrite/analogRead/Wire/LiquidCrystal_I2C/attachInterrupt void(void)) และ NU 303203 Legacy Compat Mode โดยคุมขนาด worker อยู่ที่ 27,028 B gzipped (ต่ำกว่า 200 KB), แยก Lazy Tier B @yowasp/clang 22.0.0-git20695-13 + zero-dependency WASI preview1 host + Cache Storage flush ใน worker ชังก์แยก, เพิ่มตัวสลับโหมด/คอมไพเลอร์ใน Studio Workbench, และปิดข้อค้นพบจาก Codex CLI ครบทั้ง 21/21 ข้อ (W5-01..W5-20 + ISR void(void)) ผ่าน 730/730 Vitest x2 + 5/5 production bundle isolation + 91/91 Playwright Multi-Viewport E2E x2 ทั้ง local และ disposable public-only clone

---

## [1.0.0-phase1-mvp] - 2026-12-11T13:46:30+07:00 (Wave 4: Learning Studio, IC-Datasheet Cards, Fumadocs Portal, BFF SSE & Multi-Viewport E2E (Phase 1 MVP Closeout))

- **Record ID:** `CR-20261211-1346`
- **Phase:** Phase 1 / Wave 4 (Batch 1.7–1.8 · Standard Track)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-11-1346-wave-4-studio-e2e-phase-1-closeout.md`

ปิด Wave 4 (Batch 1.7, 1.7.5, 1.7.6, 1.8) และลงนามส่งมอบ Phase 1 MVP ครบ 100%: สร้างเว็บแอป Next.js 16.5.1 + React 19.3.1 (Learning Studio 3-Pane Adaptive ครบ Dual-Track university-c และ iot, การ์ด IC-Datasheet SVG เฉพาะใบครบ 13 ใบ + Dexie 4.4.7 Spaced Repetition, พอร์ทัล Fumadocs v16 /docs + /docs/design-system + /llms.txt, BFF SSE + Signed httpOnly cp_learner cookie + streaming 64 KiB cap + route ดาวน์โหลดวงจรจริง /api/circuits), ปิด Phase 1 blocking shortcuts ครบทุกตัว, ยกระดับชุดทดสอบเป็น 614/614 Vitest + 4/4 production bundle isolation + 91/91 Playwright Multi-Viewport E2E (1440x900, 768x1024, 390x844) ผ่าน Exit 0 ทั้ง local และ public-only clone พร้อมผลตรวจอิสระจาก Codex CLI 3 รอบและ Chrome DevTools MCP สด (DR-W4-011)

---

## [0.6.0-wave3-jaokob-curriculum] - 2026-12-11T00:52:06+07:00 (Wave 3: JaoKob Mascot, Dual-Brain AI Tutor Core & Dual-Track C/C++ Curriculum (Stage 0–3))

- **Record ID:** `CR-20261211-0052`
- **Phase:** Phase 1 / Wave 3 (Batch 1.5–1.6 · Parallel Track)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-11-0052-wave-3-jaokob-and-dual-track-curriculum.md`

ปิด Wave 3 (Batch 1.5 และ 1.6 แบบ Parallel Track): ซิงก์สินทรัพย์เจ้ากบ Non-spoiler 9 ไฟล์แบบ Read-Only พร้อม atomic staging และตรวจ SHA-256/WebP header ใน verify:jaokob, สร้าง @cp/mascot-jaokob (8-state FSM + React 19 JaoKobTutorDock พร้อม modal focus-trap และ alertPins), สร้าง @cp/ai-tutor (client-safe entry + server-only @google/genai 3.9.0 Dual-Brain gemini-4-hydrogen/gemini-decision-1, TutorServerContext trust boundary, Hardware Safety short-circuit และ LocalDeterministicHintEngine ครบ 5 กลุ่ม), และเขียนเนื้อหาหลักสูตร Zero-Ponytail ครบ Stage 0–3 ทั้ง 2 Tracks (university-c และ iot), ศัพท์ IPA 30 คำ, การ์ด IC-Datasheet 13 ใบ, ผังวงจร 2 ชุด, cross-file verify:schema และ Vitest รวม 463/463 เคส ผ่านทั้ง local และ public-only clone (DR-W3-007)

---

## [0.5.0-wave2-engines] - 2026-12-10T12:08:49+07:00 (Wave 2: Tier A C/C++ Code Runner (Web Worker) & Virtual ESP32 Bench Tier 1 (HAL, DC Solver, Safety Guards, Wokwi Export, React 19 Breadboard))

- **Record ID:** `CR-20261210-0305`
- **Phase:** Phase 1 / Wave 2 (Batch 1.3–1.4 · Standard Track)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-10-0305-wave-2-runner-and-circuit-engines.md`

ปิด Wave 2: @cp/code-runner เป็นตัวแกะรอย C/C++ แบบ Deterministic (Preprocessor → Lexer → Recursive-Descent Parser → Step Interpreter) รองรับทั้ง standard-c (printf/scanf + คิว stdin ที่เก็บอักขระขึ้นบรรทัดใหม่ไว้จริง) และ arduino-esp32 (setup/loop บนนาฬิกาเสมือน) ขนาด worker bundle 18.1 KB gzipped พร้อม WorkerRunnerClient ที่ตัดลูปอนันต์ด้วย worker.terminate() ส่วน @cp/circuit-sim ได้ HAL 38 ขา, DC Nodal Solver (5.91 mA / 3.94 mA), Safety Guard 9 แบบ, ตัวส่งออก diagram.json ที่ตรงกับ LAB01 และ Breadboard บน React 19 + @wokwi/elements 1.9.2 ที่แยกอยู่ใน subpath /react โดย root ไม่แตะ React/DOM เลย ผ่าน Vitest 148 เคสใหม่ หลังแก้ตามผลตรวจ Codex (8 P1 + 7 P2 + 2 lean) ครบทุกข้อพร้อมเทสต์กันถดถอยที่พิสูจน์ red-green แล้ว

---

## [0.4.0-wave1-foundation] - 2026-12-10T01:43:48+07:00 (Wave 1: Monorepo Harness, Design Tokens (WCAG) & Curriculum Schema (Zod 4 + JSON Schema 2020-12))

- **Record ID:** `CR-20261209-2303`
- **Phase:** Phase 1 / Wave 1 (Batch 1.1–1.2 · Standard Track)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-09-2303-wave-1-foundation-tokens-schemas.md`

วางฐาน Wave 1: Monorepo pnpm + Turborepo พร้อมประตูตรวจ verify:docs / docs:sync แบบ Deterministic, กฎ Biome GritQL /unslop + zero-LaTeX, แพ็กเกจ @cp/design-tokens ที่ตรวจ WCAG 62 คู่ (ต่ำสุด 4.61:1) และ @cp/curriculum-schema (Zod 4.6.7) ที่ส่งออก JSON Schema Draft 2020-12 ครบ 7 ฉบับ ผ่าน Vitest 122 เคส หลังแก้ตามผลตรวจ Codex (6 P1 + P2) ให้ทั้ง dev checkout และ public clone ผ่านทุกประตูตรวจ

---

## [0.3.1-lean-sdlc] - 2026-12-07T22:10:07+07:00 (Wave 0 (Lean SDLC): 3-Gear AI-Native Workflow, Wave-Level Changelogs & SESSION_BOARD)

- **Record ID:** `CR-20261207-2210`
- **Status:** `verified`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-07-2210-lean-ai-sdlc-and-session-board.md`

---

## [0.3.0-wave0-locked] - 2026-12-07T21:35:43+07:00 (Wave 0: Dual-Track Curriculum Syllabus v1.0-ready & Standard C Console I/O Phase 1 Update)

- **Record ID:** `CR-20261207-2135`
- **Status:** `verified`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-07-2135-wave-0-dual-track-syllabus-and-console-spec.md`

---

## [CR-20261204-2350] - 2026-12-04T23:50:33+07:00 (Change Record: บันทึกร่าง Curriculum Syllabus SSOT (Stage 0-8) และสเปก Dual-Brain AI (gemini-4-hydrogen + gemini-decision-1))

- **Record ID:** `CR-20261204-2350`
- **Phase:** Phase 1 Prep
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-04-2350-curriculum-syllabus-draft-and-ai-routing-spec.md`

---

## [CR-20261204-2302] - 2026-12-04T23:02:14+07:00 (Change Record: เชื่อม Public Repo T3thr/jaokob-code-lab, ตั้งค่า .gitignore และล็อกสิทธิ์ Commit/Push ของ T3thr)

- **Record ID:** `CR-20261204-2302`
- **Phase:** Phase 1 Prep
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-04-2302-git-repo-setup-and-owner-rules.md`

---

## [CR-20261204-1921] - 2026-12-04T19:21:21+07:00 (Change Record: จัดโครงสร้าง docs ครบชุด ล็อกกฎเวลา/Changelog รายเดือน และจัดทำ Phase 1 SSOT สำหรับ Claude Code)

- **Record ID:** `CR-20261204-1921`
- **Phase:** Phase 1 Prep
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-04-1921-phase-1-ssot-and-docs-governance.md`

---

## [CR-20261204-0340] - 2026-12-04T03:40:27+07:00 (Change Record: วางพิมพ์เขียวสถาปัตยกรรม Phase 0 ครบชุด)

- **Record ID:** `CR-20261204-0340`
- **Phase:** Phase 0
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-04-0340-phase-0-architecture-blueprint.md`
