---
title: "CHANGELOG"
timestamp: "2026-12-28T05:37:36+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-28T05:37:36+07:00"
version: "3.5.0"
status: "active"
owner: "main-director"
assembly_source: "docs/changelog/YYYY-MM/"
generator: "tools/docs/assemble-changelog.mjs"
source_sha256: "0d36e336f1eef5ffc48ab360068e331a60baedd97475e17679c8323c9fd9e470"
---

# Changelog

บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ประกอบอัตโนมัติด้วย `pnpm docs:sync` จาก Change Record ใน `docs/changelog/YYYY-MM/` (เรียงใหม่ → เก่าตาม `timestamp`, โซนเวลา `+07:00`) ห้ามแก้ไฟล์นี้ด้วยมือ ให้เพิ่ม Change Record ฉบับใหม่ตาม `docs/changelog/README.md` แทน (บันทึกฉบับเต็มเป็นเอกสารส่วนตัวใน `.gitignore` จึงแสดงเป็นพาธ ไม่ใช่ลิงก์)

## [3.5.0] - 2026-12-28T05:37:36+07:00 (Wave 27 Sign-Off: Machine Theater, Build Pipeline, Thai Compiler Doctor, Progressive De-Scaffolding, 4 MDX Primitives & 13 Interactive Explorables)

- **Record ID:** `CR-20261228-0537`
- **Phase:** Phase 3.5 (PHASE-03.5) / Wave 27 (Machine Theater, Progressive De-Scaffolding & Data-Driven Media Primitives)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-28-0537-wave-27-theater-doctor-descaffolding-media.md`

ปิด Wave 27 ครบ 100% (DR-W27-004 · FR-P35-VIS-001, FR-P35-DESCAF-001 และ FR-P35-MEDIA-001 Verified): สร้าง MachineTheater และ BuildPipelineTheater ซิงก์ทุกขั้นจากโค้ดจริงใน Workbench, สร้าง Thai Compiler Doctor ครอบคลุม 143 รหัสจริงจากตัวแปลภาษา (MISSING 0 รายการ) พร้อม Progressive De-Scaffolding 3 ระดับและธง Clang -Wall -Wextra แบบ opt-in ใน Stage 6 ถึง 8, เพิ่ม 4 Data-Driven MDX Primitives (StepWalkthrough, CompareCode, CodeAnatomy, IpoPlanner) และอัปเกรดเป็น 13 Interactive Explorables (0 Preview, ลบ Preview.tsx ลด biome-ignore เหลือ 53), ปิดข้อสังเกต DR-W27-002 ครบ 5/5 และ DR-W27-003 (W27-V01, W27-V02) ครบ 2/2: ผ่าน Local (verify:all 116+ docs 0 errors, typecheck 7/7 + e2e, 2,048/2,048 Vitest x2, 57/57 routes + 7/7 bundle, 589/589 E2E, Next worker chunk 39,531 B gz < 200 KB, buildPreviewRegistry 84,729 B gz < 120 KB), Clean Public /tmp Clone (975 files, Exit 0) และ Live 3-Viewport Visual QA (0 console errors, 0 SVG overlaps, 0 overflow)

---

## [3.4.0] - 2026-12-28T02:29:01+07:00 (Wave 26 Sign-Off: Modular Refactor, Preview Registry 3x Budget, Systems C Engine (snprintf/union/goto/narration) & IoT Safety (EC1/Hysteresis/Fail-Safe))

- **Record ID:** `CR-20261228-0229`
- **Phase:** Phase 3.5 (PHASE-03.5) / Wave 26 (Architecture Refactor, Systems C Engine & IoT Safety)
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-28-0229-wave-26-refactor-systems-c-iot-safety.md`

ปิด Wave 26 ครบ 100% (DR-W26-003 · FR-P35-ARCH-001 และ FR-P35-ENG-001 Verified): แยกโมดูลไฟล์ใหญ่ครบ 3 ชุดโดยไม่เกิด regression (interpreter.ts 2,746 → 1,033 LOC + 5 โมดูล, Workbench.tsx 1,503 → 181 LOC + 4 โมดูล, SpecCard.tsx 1,460 → 84 LOC + 4 โมดูล SVG), ปรับ buildPreviewRegistry ลดขนาดจาก 97,874 → 84,729 B gzipped (165+ ศัพท์หลากหลาย 91,023 B gz, หน้าใหญ่สุด 5,935 B raw), เพิ่ม snprintf(), union แบบ Little-Endian, goto/label ปิด shortcut parser.ts:21 (8 → 7), StepNarration แบบ ASCII สำหรับ Machine Theater ใน Wave 27, ปิด EC1 ซ่อนแผง Blynk บนบทที่ไม่ใช้ Blynk, เพิ่ม analyzeRelayHysteresis() และ checkSensorSanity(), และปิดข้อสังเกต DR-W26-002 ครบทั้ง 5 รายการ (W26-P1-01..04, W26-P2-01): ผ่าน Local (verify:all 115 docs 0 errors, typecheck 7/7 + e2e, 2,014/2,014 Vitest x2, 57/57 routes + 7/7 bundle, 568/568 E2E · worker 40,258 B gz < 200 KB), Clean Public /tmp Clone (958 files, 2,012 passed | 2 skipped, Exit 0) และ Live 3-Viewport QA (0 console errors, 0 overflow)

---

## [3.3.0] - 2026-12-27T18:00:20+07:00 (Wave 25 & PHASE-03 Sign-Off: nu-303203 Stage 9–10 (Lab 8 ThingSpeak & Lab 9 Blynk), 11-Stage Rail & Full Phase 3 Closeout)

- **Record ID:** `CR-20261227-1800`
- **Phase:** Phase 3 (PHASE-03) / Wave 25 Final (nu-303203 Stage 9–10 & PHASE-03 Closeout)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-27-1800-wave-25-nu-303203-stage9-10-and-phase03-signoff.md`

ปิด Wave 25 และ PHASE-03 ครบ 100% (DR-W25-002 · 6/6 Requirements Verified): ส่งมอบ nu-303203 Stage 9 (Lab 8 ThingSpeak Cloud, secrets.h, 8 แบบฝึก, 9 errata, ปลดล็อก CARD-PROTO-HTTP-IDEMPOTENT และ CARD-PROTO-TLS-8883) และ Stage 10 (Lab 9 Blynk IoT, BLYNK_WRITE/BlynkTimer, แก้ errata Lab 9-3 ENA PWM และ Lab 9-4 pinMode/Flood 10 ms, 8 แบบฝึก, อ้างอิงบรรณานุกรม, ปลดล็อก CARD-FLOW-MILLIS-GUARD และ CARD-DEFENSE-ZERO-DEFECT), รวมครบ 29 บทเรียน (9 university-c + 9 iot + 11 nu-303203) และ 30 การ์ด (18 ใบใน nu-303203), ปรับ HomeEntry.tsx ราง 11 ด่านไม่ล้นขอบจอ 390×844 และ CTA เหนือเส้นพับ 900 px บน 1440×900: ผ่าน Local (verify:all 112 docs 0 errors, typecheck 7/7 + e2e, 1,991/1,991 Vitest x2 · worker chunk 36,057 B gzipped < 200 KB, 57/57 routes + 7/7 bundle, 568/568 E2E), Clean Public /tmp Clone (944 files Exit 0, 1,989 passed | 2 skipped) และ Live Visual QA (Desktop Light 1440×900 + Mobile Dark 390×844, 0 console errors, 0 overflow)

---

## [3.2.0] - 2026-12-27T09:26:08+07:00 (Wave 24 (PHASE-03): Cloud IoT Capstone (iot Stage 7–8), Interactive ProtocolFrame & 4 Protocol Cards)

- **Record ID:** `CR-20261227-0926`
- **Phase:** Phase 3 (PHASE-03) / Wave 24 (iot Stage 7–8 & 4 Protocol Cards)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-27-0926-wave-24-iot-stage7-8-and-protocol-cards.md`

ปิด Wave 24 (PHASE-03, DR-W24-001 -> DR-W24-002) ส่งมอบบทเรียนปลายสาย iot Stage 7 (Networked IoT Protocols: secrets.h, Bench Tier 3, 8 แบบฝึก / 15 ไฟล์ .ino) และ Stage 8 (IoT Debug & Hardware-to-WAN Defense: Bench Tier 3, hardwareSafetyOverride บน MC-S8-01/02, 8 แบบฝึก / 15 ไฟล์ .ino), อัปเกรด ProtocolFrame.tsx เป็นสื่อโต้ตอบ 5 โหมด (INTERACTIVE 8 -> 9), การ์ดโพรโทคอล 4 ใบ (CARD-PROTO-MQTT-QOS, CARD-PROTO-HTTP-IDEMPOTENT, CARD-PROTO-ESPNOW-87B, CARD-PROTO-TLS-8883) พร้อม SVG เฉพาะใบไม่ซ้อนทับ (ระยะห่างต่ำสุด 23.55–38.17 px), ส่งต่อ httpRequests ใน Workbench.tsx และอัปเดต Bench Tier 3 ใน curriculum-solutions.test.mjs: ผ่าน Local (verify:all 109 docs 0 errors, typecheck 7/7 + e2e, 1,949/1,949 Vitest x2 · worker 37,036 B gzipped < 200 KB, 55/55 routes + 7/7 bundle, 548/548 E2E), Clean Public /tmp Clone (905 files Exit 0) และ Live Visual QA (Light Desktop 1440×900 + Dark Mobile 390×844, 0 console errors, 0 collision, 0 overflow)

---

## [3.1.0] - 2026-12-27T08:57:25+07:00 (Wave 23 (PHASE-03): Core C Capstone (university-c Stage 7–8) & CARD-DEFENSE-ZERO-DEFECT)

- **Record ID:** `CR-20261227-0857`
- **Phase:** Phase 3 (PHASE-03) / Wave 23 (university-c Stage 7–8 & Defense Card)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-27-0857-wave-23-university-c-stage7-8.md`

ปิด Wave 23 (PHASE-03, DR-W23-001 -> DR-W23-002 -> DR-W23-003) ส่งมอบบทเรียนปลายสาย university-c Stage 7 (Multi-File C & Defensive C: 5 ตอนย่อย, 8 แบบฝึก, ledger.h/report.h/ledger.c) และ Stage 8 (Real-World Debug & Professor Defense: 5 ตอนย่อย, 8 แบบฝึก, audit.h/audit.c รวมการแก้ W23-P1-01 เปลี่ยน stddef.h เป็น stdio.h), การ์ด CARD-DEFENSE-ZERO-DEFECT พร้อม SVG เฉพาะใบที่แก้ช่องไฟไม่ทับกัน (W23-P1-02, ระยะห่างต่ำสุด 16.20 px ข้าม 3 ขนาดจอ), อัปเดต Workbench.tsx (filesState เสถียรสำหรับ FlowchartView + คืนค่าไฟล์ประกอบเมื่อกดคืนโค้ดตั้งต้น), HomeEntry.tsx (ราง 9 ด่าน), ชุดทดสอบนับจำนวนและ E2E phase3-university-c.spec.ts: ผ่าน Local (verify:all 106 docs 0 errors, typecheck 7/7 + e2e, 1,905/1,905 Vitest x2 · worker 37,036 B gzipped < 200 KB, 53/53 routes + 7/7 bundle, 522/522 E2E), Clean Public /tmp Clone (861 files Exit 0) และ Live Visual QA (Light Desktop 1440×900 + Dark Mobile 390×844, 0 console errors, 0 collision, 0 overflow)

---

## [3.0.0] - 2026-12-27T06:26:04+07:00 (Wave 22 (PHASE-03): Multi-File C Engine, Virtual Network/Protocol Simulator & Bench Tier 3)

- **Record ID:** `CR-20261227-0626`
- **Phase:** Phase 3 (PHASE-03) / Wave 22 (Multi-File C Engine & Bench Tier 3)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-27-0626-wave-22-multifile-c-and-bench-tier3.md`

ปิด Wave 22 (PHASE-03, DR-W22-001 rev 1.1 -> DR-W22-002) ส่งมอบ Multi-File C Engine (รองรับไฟล์ประกอบ .h/.c, Include Guards #ifndef/#ifdef/#else/#endif/#undef, #pragma once, ตรวจ circular-include และ ODR duplicate-symbol, fgets() ทั้ง Batch และ Interactive, random()/randomSeed() deterministic, Arduino String(x) เฉพาะ arduino-esp32 โดยคง standard-c reject, และส่ง files เข้า Clang WASM), Virtual Network/Protocol Simulator แบบออฟไลน์ครบ 6 โพรโทคอล (WiFi/ESP8266WiFi.h, HTTPClient/WebServer, PubSubClient MQTT TLS 8883 เทียบ Plaintext 1883, esp_now Core 3.x 44 B, ThingSpeak Lab 8, Blynk IoT Lab 9 พร้อม BLYNK_WRITE V0..V15, Direct Pin 2/4, BlynkTimer, Flood rate-limit และ runtime ADC2+Wi-Fi hazard), แผง Bench Tier 3 Network Packet Inspector + แท็บสลับไฟล์ใน Workbench + สคีมา Stage 0..10 + ปิด LiveTerminal label notice: ผ่าน Local (verify:all 103 docs 0 errors, typecheck 7/7 + e2e, 1,865/1,865 Vitest x2 · worker 37,036 B gzipped < 200 KB, 51/51 routes + 7/7 bundle, 504/504 E2E), Clean Public /tmp Clone (821 files Exit 0) และ Live 3-Viewport QA (0 console errors, 0 DevTools issues, 0 overflow)

---

## [2.7.0] - 2026-12-25T04:06:55+07:00 (Wave 21 (PHASE-02.7 Hotfix): Live Interactive Terminal (scanf/getchar/getch) & verify-docs AGENTS.md Guard)

- **Record ID:** `CR-20261225-0406`
- **Phase:** Post-Overhaul Hotfix (PHASE-02.7) / Wave 21 (Live Interactive Terminal)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-25-0406-wave-21-live-interactive-terminal.md`

ปิด Wave 21 (PHASE-02.7 Hotfix, DR-W21-001 -> DR-W21-002) เพิ่มโหมดเทอร์มินัลโต้ตอบสด (Live Interactive Terminal) แบบ VS Code / Code::Blocks ให้ scanf(), getchar() และ getch() (NU 303203 Compat) หยุดรอแป้นพิมพ์จริงที่เคอร์เซอร์กะพริบ สะท้อนค่าที่พิมพ์ต่อท้ายข้อความ prompt และแยกคิว live.keys สำหรับ getch() เพื่อรับปุ่มเดียวโดยไม่ต้องกด Enter และไม่ echo ผ่านโปรโตคอล pause-and-resume แบบ deterministic บน Web Worker เดิม (0 SharedArrayBuffer, 0 COOP/COEP, 0 new npm deps, runner.worker.ts 29,435 B gzipped < 200 KB) พร้อมแก้ verify-docs.mjs ให้ข้ามเฉพาะ apps/web/AGENTS.md ที่ next dev สร้างอัตโนมัติ: ผ่าน Local (verify:all 100 docs 0 errors, typecheck 7/7, 1,843/1,843 Vitest x2, 51/51 routes + 7/7 bundle, 498/498 E2E), Clean Public /tmp Clone (816 files Exit 0) และ Live Chrome Playtest (scanf 2765 inline echo และ getch() รับปุ่มเดียวไม่ echo, 0 console errors)

---

## [2.6.8] - 2026-12-25T03:43:58+07:00 (Wave 20 Final & PHASE-02.6 Sign-Off: ESP32 IoT Engineering (iot Stage 0–6) Deep Retrofit, Workbench Tab Auto-Scroll & Full Quality Parity)

- **Record ID:** `CR-20261225-0343`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 20 Final (IoT Retrofit & Phase Sign-Off)
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-25-0343-wave-20-iot-retrofit-and-phase-026-signoff.md`

ปิด Wave 20 Final และ PHASE-02.6 (Waves 14–20 · 10/10 Requirements Verified, DR-W20-002) ยกระดับบทเรียนสาย iot ทั้ง 7 บท (Stage 0–6) สู่ Lesson Authoring & QA Contract v2 ครบ 100% (5–6 ตอนย่อยต่อบท, แบบฝึกรันได้จริง 56 ข้อ .ino/.solved.ino, ปุ่ม <TryCode /> 8 ปุ่มต่อบท, Misconceptions ครบ 3 ข้อทุกบท, เพิ่มคำอธิบายไดโอดกันไฟย้อน L298N 8 ตัวบน PCB, 0 ศัพท์ระบบรั่ว) พร้อมปิดรายการ Batch 0 ครบ 5 จุด (Workbench active-tab auto-scroll, worker-client timer tolerance 290 ms, JaoKobTutorDock textarea name, curriculum-solutions 23/23 บทเรียน, types.test.ts) และชุด E2E iot-exercises.spec.ts (+53 เคส): ผ่าน PhD 3-Axis Pedagogy Audit (PASS · 0 P0/P1/P2), Local (1,819/1,819 Vitest x2, 51/51 routes + 7/7 bundle, 485/485 E2E), Clean Public /tmp Clone (812 files Exit 0) และ Live Visual QA (0 errors, 0 DevTools issues, 0 overflow) พร้อมเปิดคิว PHASE-02.7 Wave 21 (Live Interactive Terminal สำหรับ scanf/getchar/getch)

---

## [2.6.7] - 2026-12-25T02:08:43+07:00 (Wave 19 (PHASE-02.6): Core C Mastery (university-c Stage 0–6) Deep Retrofit to Contract v2 & E2E)

- **Record ID:** `CR-20261225-0208`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 19 (Core C Mastery Deep Retrofit)
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-25-0208-wave-19-university-c-retrofit.md`

ปิด Wave 19 (FR-P26-RET-001, DR-W19-001) ยกระดับบทเรียนหลัก university-c ทั้ง 7 บท (Stage 0–6) สู่ Lesson Authoring & QA Contract v2 เต็มรูปแบบ (5–6 ตอนย่อยต่อบท, แบบฝึกรันได้จริง 56 ข้อ / 105 ไฟล์ .c และ .solved.c, ปุ่ม <TryCode /> 8 ปุ่มต่อบท, แก้ลำดับ Stage 0 โดยสอน char name[32], if, !=, & ในตอนที่ 4–5 ก่อนโจทย์หลัก, เพิ่ม Misconceptions ครบ >= 3 รายการทุกบท, ล้างศัพท์ระบบภายในออกทั้งหมด และคง malloc ของ Stage 6 ไว้ที่บรรทัด 91) พร้อมขยาย curriculum-solutions.test.mjs ครอบคลุม 16 บทเรียน, แก้หัวข้อย่อย SpecCard.tsx:1213 ให้แสดงเลข Stage ตรงตามแทร็ก และเพิ่ม/ปรับชุด E2E (+40 เคส) ด้วย Zero New npm Dependencies: ผ่าน PhD 3-Axis Pedagogy Audit (PASS · 0 P0/P1/P2), Local (verify:all 98 docs / 59 content / 23 lessons, typecheck 7/7, 1,714/1,714 Vitest x2, 51/51 routes + 7/7 bundle, 432/432 E2E), Clean Public /tmp Clone (706 files Exit 0) และ Live 3-Viewport QA (0 errors, 0 overflow)

---

## [2.6.6] - 2026-12-24T22:41:38+07:00 (Wave 18 (PHASE-02.6): NU 303203 Lab Track Part 2 (Stage 5–8, 32 Exercises, Serial Input, 9-Stage UI & E2E))

- **Record ID:** `CR-20261224-2241`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 18 (NU 303203 Lab Track Part 2)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-2241-wave-18-nu-303203-part2.md`

ปิด Wave 18 (FR-P26-NU-002, DR-W18-001) เติมสายปฏิบัติการ nu-303203 (hybrid) ฝั่ง Part 2 ครบ 4 บทเรียน (Stage 5–8: ทฤษฎี IoT/MCU + กฎของโอห์ม + ตารางเทียบขา NodeMCU V.3 ↔ ESP32, Lab 5 Relay Active-Low + 1N4007 + Serial, Lab 6 L298N + DC Motor + PWM + LCD, Lab 7 LDR + LM393 + ADC 10-bit vs 12-bit + Lux + LCD) ทำให้แทร็ก nu-303203 ครบสมบูรณ์ 9 ด่าน (Stage 0–8) พร้อมแบบฝึกรันได้จริง 32 ข้อ (60 ไฟล์ .ino), ช่อง serialInput บน Workbench และสคีมา, การ์ดข้ามสาย 14 ใบชี้ตรงสู่ nu-303203, การ์ดหน้าแรก 9 ด่าน และชุด E2E nu-303203-part2.spec.ts (+46 เคส) ด้วย Zero New npm Dependencies: ผ่าน PhD 3-Axis Pedagogy Audit (PASS · 0 P0/P1/P2), Local (verify:all 97 docs / 59 content / 23 lessons, typecheck 7/7, 1,608/1,608 Vitest x2, 51/51 routes + 7/7 bundle, 392/392 E2E), Clean Public /tmp Clone (600 files Exit 0) และ Live 3-Viewport Visual QA (0 errors, 0 overflow)

---

## [2.6.5] - 2026-12-24T20:11:24+07:00 (Wave 17 (PHASE-02.6): NU 303203 Lab Track Part 1 (Stage 0–4, 40 Exercises, 3-Track UI & E2E))

- **Record ID:** `CR-20261224-2011`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 17 (NU 303203 Lab Track Part 1)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-2011-wave-17-nu-303203-part1.md`

ปิด Wave 17 (FR-P26-NU-001, DR-W17-001) เปิดสายปฏิบัติการ nu-303203 (hybrid) ฝั่ง Part 1 ครบ 5 บทเรียน (Stage 0–4: ทฤษฎีส่วนที่ 1, การทดลองที่ 1–4 และภาคผนวก ASCII) พร้อมแบบฝึกรันได้จริง 40 ข้อ (8 ข้อ/บท), ปุ่ม <TryCode /> ครบทุกข้อ, รองรับ 3 แทร็กใน harness/UI (HomeEntry, BenchSchematic hybrid preview, CardDeck TRACK_TAB) และชุด E2E nu-303203-part1.spec.ts (+29 เคส) ปิด caveats ของ DR-W15B-002 และ DR-W16-002 ด้วย Zero New npm Dependencies: ผ่าน PhD 3-Axis Pedagogy Audit (PASS · 0 P0/P1/P2), Local (verify:all 92 docs / 55 content / 19 lessons, typecheck 7/7, 1,504/1,504 Vitest x2, 47/47 routes + 7/7 bundle, 346/346 E2E), Clean Public /tmp Clone (523 files Exit 0) และ Live 3-Viewport Visual QA (0 errors, 0 overflow)

---

## [2.6.4] - 2026-12-24T17:11:48+07:00 (Wave 16 (PHASE-02.6): Dynamic AST Flowchart, Reusable Call Blueprint, Hidden Empty Heap & First-Run Knowledge Codex)

- **Record ID:** `CR-20261224-1711`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 16 (Dynamic AST Flowchart & First-Run Knowledge Codex)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-1711-wave-16-ast-flowchart-and-codex.md`

ปิด Wave 16 (FR-P26-FLOW-001, FR-P26-CDX-001, DR-W16-001) ซึ่งเป็นรอบวิศวกรรมสุดท้ายของ PHASE-02.6 ด้วย Zero New npm Dependencies: เพิ่ม Pure-TS AST CFG (cfg.ts) และ Symbol Extractor (symbols.ts) ผ่าน analyzeCpp() ใน @cp/code-runner โดยไม่จับคำในคอมเมนต์หรือสตริง และคง worker ที่ 29,229 B gzipped (< 200 KB); เพิ่มแท็บหลัก แผนผังการทำงาน (FlowchartView.tsx) พาร์สสดด้วย debounce 300 ms และเมื่อมี syntax error ชั่วคราวระหว่างพิมพ์จะคงแผนผังล่าสุดไว้ในสถานะจางพร้อมป้าย กำลังพิมพ์... โดยไม่ล้างกราฟหรือกระพริบ error (Owner Mandate #2), ซ้อนข้อมูลรันจริงพร้อมตัวสลับ Call #1/#2 บนโครงภาพเดียวกัน และซ่อนกล่อง Stack-Heap อัตโนมัติเมื่อทั้งโปรแกรมไม่มีพอยน์เตอร์หรือ Heap; สร้างคลังความรู้ First-Run Knowledge Codex 98 รายการ 5 หมวด (codex.ts), CodexToast แบบสงบไม่แย่งโฟกัส, หน้า /codex พร้อมปุ่ม ลองใน Sandbox ที่สำรองโค้ดเดิมไว้ให้ และลิงก์ คลังความรู้ บน TopBar; ผ่าน Local (verify:all, typecheck 7/7, 1,410/1,410 Vitest x2, 42/42 routes + 7/7 bundle, 317/317 E2E), Clean Public /tmp Clone (428 files Exit 0) และ Live 3-Viewport Visual QA (0 errors, 0 overflow)

---

## [2.6.3] - 2026-12-24T16:01:32+07:00 (Wave 15B (PHASE-02.6): Multi-Tab Workbench, Persistent Free Sandbox, Real 4-Axis Depth Mode & Wave 15A Pre-Content Fixes)

- **Record ID:** `CR-20261224-1601`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 15B (Multi-Tab Workbench, Sandbox & 4-Axis Depth)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-1601-wave-15b-multitab-sandbox-depth.md`

ปิด Wave 15B (FR-P26-WB-001, DR-W15B-001) ของ PHASE-02.6 ครบทั้ง 4 Batch ด้วย Zero New npm Dependencies: ปิด 2 Pre-Content Blockers จาก Wave 15A (toClientLesson ตัด exercises[].solutionCode/solutionCodePath พร้อม resolve starterCodePath ฝั่งเซิร์ฟเวอร์ และ checks.ts/bff.ts รองรับ compatMode nu-303203 ข้ามเฉพาะ warning รหัส nu-compat-* โดยโหมด strict ยังเข้มเท่าเดิม); อัปเกรด Workbench เป็น Multi-Tab (โจทย์หลัก, แท็บตัวอย่าง/แบบฝึกแยก draft ใน Dexie v3, แท็บถาวร ทดลองอิสระ Sandbox สลับ Standard C และ ESP32/NodeMCU + NU 303203 Compat ได้, ปุ่ม TryCode จาก MDX และระบบกู้คืนโค้ดเดิมข้าม reload); เปิดใช้งาน Real 4-Axis Depth Mode (พื้นฐาน/ลงลึก/มืออาชีพ) เปลี่ยนจริงทันทีทั้ง 4 แกน (DeepDive เปิดอัตโนมัติผ่าน DepthContext + แถบโหมด 1 บรรทัด + สะพานข้ามภาษาในโหมดมืออาชีพ, กรอง checks ตาม minTier + ปุ่มเริ่มจากไฟล์ว่างพร้อมกู้คืน, ป้ายหลักฐาน E3 และ Clang WASM ในโหมดมืออาชีพ, และส่ง depthTier สู่เจ้ากบพร้อมคู่มือ Layer 2 ใน track-cpp-iot.ts และโหมดออฟไลน์); ผ่าน Local (verify:all, typecheck 7/7, 1,268/1,268 Vitest x2, 41/41 routes + 7/7 bundle, 280/280 E2E), Public /tmp Clone (410 files Exit 0) และ Live 3-Viewport Visual QA (0 errors, 0 overflow)

---

## [2.6.2] - 2026-12-24T15:27:45+07:00 (Wave 15A (PHASE-02.6): Hybrid Track Schema, Multi-Exercise Manifest, Dual-Board Compat, Dexie v3 & Tutor depthTier)

- **Record ID:** `CR-20261224-1527`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 15A (Schema, Dual-Board Compat & Dexie v3)
- **Category:** `added`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-1527-wave-15a-schema-compat-dexie-v3.md`

ปิด Wave 15A (FR-P26-SCH-001, DR-W15A-001) ของ PHASE-02.6 ด้วย Zero New npm Dependencies และ Zero Content Regression: ขยาย TrackManifestSchema รองรับ hybrid (คง ExecutionProfileSchema เป็น standard-c | arduino-esp32) และเพิ่ม optional exercises[] พร้อม minTier ต่อข้อและต่อ check ใน LessonManifestSchema พร้อมสร้าง JSON Schema Draft 2020-12 ใหม่และอัปเดต verify-schema.mjs กับ curriculum-solutions.test.mjs ให้ดึง profile จาก lesson.workbenchMode; ขยาย compatMode nu-303203 ใน @cp/code-runner รองรับ arduino-esp32 Dual-Board (D0-D8, A0=GPIO 34 แบบ 10-bit 0-1023, analogWrite 0-1023 สู่ LEDC พร้อมคำเตือนเชิงการศึกษาและคงการปฏิเสธ conio.h บนบอร์ด, worker 29,029 B gzipped < 200 KB); อัปเกรด apps/web/lib/db.ts เป็น backward-compatible Dexie v3 เพิ่ม tabDrafts, sandbox, codex พร้อม sessionStorage staging และ in-memory fallback; เพิ่ม strict-validated depthTier ใน @cp/ai-tutor และ /api/ai/tutor โดยคง SYSTEM_PREFIX และ server trust boundary เดิม; ผ่าน Local (verify:all, typecheck 7/7, 1,239/1,239 Vitest x2, 41/41 routes + 7/7 bundle, 259/259 Playwright E2E) และ Public /tmp Clone (405 files Exit 0); จัดหมวดและออก Ruling ครบทั้ง 6 caveat เพื่อปิดใน Wave 15B และ Wave 17-18

---

## [2.6.1] - 2026-12-24T14:05:35+07:00 (Wave 14 (PHASE-02.6): Design System v2 Expansion, Diagram/Table Ergonomics & Adaptive Surfaces)

- **Record ID:** `CR-20261224-1405`
- **Phase:** Hotfix & Deep Overhaul (PHASE-02.6) / Wave 14 (Design System v2 & Studio Ergonomics)
- **Category:** `changed`
- **Status:** `completed`
- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-24-1405-wave-14-design-system-v2-ergonomics.md`

ปิด Wave 14 (FR-P26-DS-001) ของ PHASE-02.6 ด้วย Zero New npm Dependencies และไม่รื้อ Design System เดิม: แก้ Tailwind v4 global cursor:pointer ใน globals.css พร้อม cursor:not-allowed สำหรับปุ่มที่ปิดใช้งาน; เพิ่ม ScrollTable ห่อตาราง MDX ให้คอลัมน์ยืดหยุ่นพร้อมแถบใบ้เลื่อนแนวนอนโดยไม่ตัดตาราง 9 คอลัมน์และตารางปีอธิกสุรทิน; กันปุ่ม Copy บรรทัดเดียวทับโค้ดด้วย margin-right 56px และระยะปลอดภัยบนมือถือ; ขยาย Frame.tsx เป็น max-w-[560px], แยกเส้นปะ TimingDiagram อ้อมชื่อสัญญาณไม่ผ่า GPIO 4, และย่อ PinoutWiringDiagram ไม่เกิน 520 px; เพิ่ม Studio Focus Mode (ปกติ/ขยายโต๊ะทดลอง/โหมดอ่านเต็มจอ) พร้อม scrollspy แถบชั้นเรียน, แก้ CodeMirror viewport sync ไม่กระโดดหน้า, ย้าย Call stack ขึ้นก่อนเส้นเวลาใน MemoryView, เพิ่ม requiredPins scoping บน Esp32Breadboard และล้างข้อความ ชิ้นส่วน cp-; ทำ Adaptive Home Hero แบบ pure CSS :has() ไร้การขยับเลย์เอาต์ และเพิ่มตัวกรองสายเรียนพร้อมลิงก์ไปด่านบนการ์ดล็อกใน /cards; ผ่าน Local (1,184/1,184 Vitest x2, 41/41 routes + 7/7 bundle, 259/259 E2E x2), Public /tmp Clone (405 files Exit 0) และ Live 3-Viewport Visual QA (0 errors, 0 overflow)

---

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
