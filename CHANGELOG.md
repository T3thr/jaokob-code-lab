---
title: "CHANGELOG"
timestamp: "2026-12-22T19:54:17+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-22T19:54:17+07:00"
version: "2.1.0-wave6"
status: "active"
owner: "main-director"
assembly_source: "docs/changelog/YYYY-MM/"
generator: "tools/docs/assemble-changelog.mjs"
source_sha256: "e80b822a5be05b913df285dc8a8aa67a122f1e6828e55abf7d1586e78b3c1d81"
---

# Changelog

บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ประกอบอัตโนมัติด้วย `pnpm docs:sync` จาก Change Record ใน `docs/changelog/YYYY-MM/` (เรียงใหม่ → เก่าตาม `timestamp`, โซนเวลา `+07:00`) ห้ามแก้ไฟล์นี้ด้วยมือ ให้เพิ่ม Change Record ฉบับใหม่ตาม `docs/changelog/README.md` แทน (บันทึกฉบับเต็มเป็นเอกสารส่วนตัวใน `.gitignore` จึงแสดงเป็นพาธ ไม่ใช่ลิงก์)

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
