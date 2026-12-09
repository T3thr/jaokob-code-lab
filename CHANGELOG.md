---
title: "CHANGELOG"
timestamp: "2026-12-07T22:10:07+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-07T22:10:07+07:00"
version: "0.3.1-lean-sdlc"
status: "active"
owner: "main-director"
assembly_source: "docs/changelog/YYYY-MM/"
---

# Changelog

บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ยึดรูปแบบ Keep a Changelog พร้อมเวลาจริงโซน `+07:00` โดยรวบรวมและลิงก์กลับไปยังบันทึก Audit Trail รายรอบใน `docs/changelog/YYYY-MM/` ตามมาตรฐาน [docs/changelog/README.md](./docs/changelog/README.md)

## [0.3.1-lean-sdlc] - 2026-12-07T22:10:07+07:00 (Lean AI-Native SDLC, 3 Gears & Session Board)

- **Change Record ฉบับเต็ม:** [2026-12-07-2210-lean-ai-sdlc-and-session-board.md](./docs/changelog/2026-12/2026-12-07-2210-lean-ai-sdlc-and-session-board.md)

### Changed

- สร้าง `.agents/SESSION_BOARD.md` (ใน `.gitignore`) เป็นกระดานกลางข้าม 3 Providers (`Antigravity ↔ Claude Code ↔ Codex CLI`)
- ปรับ [AGENTS.md](./AGENTS.md) (`v0.4.0`), [2026-12-04-phase-01-ssot.md](./docs/sprints/2026-12-04-phase-01-ssot.md) (`v1.2.0`), และ `.agents/workflows/lesson-production-loop.md` เป็น 3 เกียร์ตามความเสี่ยง (`Fast`, `Standard`, `Parallel`), ยุบ Change Record เหลือระดับ Wave (4 ฉบับ) ให้ `pnpm docs:sync` ประกอบอัตโนมัติ, และฝังกฎ `/ponytail` + `shortcut:`

---

## [0.3.0-wave0-locked] - 2026-12-07T21:35:43+07:00 (Wave 0 Dual-Track Syllabus v1.0-ready & Standard C Console Spec)

- **Change Record ฉบับเต็ม:** [2026-12-07-2135-wave-0-dual-track-syllabus-and-console-spec.md](./docs/changelog/2026-12/2026-12-07-2135-wave-0-dual-track-syllabus-and-console-spec.md)

### Changed

- ยกระดับ [2026-12-04-cpp-iot-syllabus-ssot.md](./docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md) เป็น `v1.0-ready` ด้วยโครงสร้าง **1 Core Standard C + Multi-Track (`university-c` & `iot`) + 3 Mastery Tiers** พร้อม PRIMM/Parsons, Misconception Bank 13 เคส, Cross-Language Bridges (`C ↔ Python ↔ Java ↔ Rust`), 30 คำศัพท์ IPA, และ Phase 2–3 IoT Actuator Roadmap (LDR, Relay/DC Motor Driver + Flyback Diode safety, I2C LCD)
- อัปเดต [2026-12-04-phase-01-ssot.md](./docs/sprints/2026-12-04-phase-01-ssot.md) (`v1.1.0`) และ [2026-12-04-phase-01-traceability-matrix.md](./docs/traceability/2026-12-04-phase-01-traceability-matrix.md) เพิ่มการรองรับ Standard C Console I/O (`stdio.h`, `printf`/`scanf` + `stdin` buffer queue, `#define`, ASCII, `main()`) ใน Batch 1.2, 1.3, 1.6 และ 1.7

---

## [0.2.2-syllabus-and-ai-routing] - 2026-12-04T23:50:33+07:00 (Syllabus Draft v0.1 & Dual-Brain AI Spec)

- **Change Record ฉบับเต็ม:** [2026-12-04-2350-curriculum-syllabus-draft-and-ai-routing-spec.md](./docs/changelog/2026-12/2026-12-04-2350-curriculum-syllabus-draft-and-ai-routing-spec.md)

### Added

- บันทึกร่างแรกซิลลาบัสหลักสูตร C/C++ IoT (Stage 0–8, 36 ชม.) พร้อม 4 เสาอ้างอิงและคำศัพท์ IPA 24 คำใน [2026-12-04-cpp-iot-syllabus-ssot.md](./docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md)
- จัดทำสเปก Dual-Brain AI ของเจ้ากบ (`gemini-4-hydrogen` + `gemini-decision-1`) พร้อม 8 ภารกิจของ `gemini-decision-1` และบทบาท 4 หมวกใน `docs/integration/2026-12-04-jaokob-ai-routing-and-decision-1-spec.md`

---

## [0.2.1-repo-linked] - 2026-12-04T23:02:14+07:00 (GitHub Repo Link & Owner Rules)

- **Change Record ฉบับเต็ม:** [2026-12-04-2302-git-repo-setup-and-owner-rules.md](./docs/changelog/2026-12/2026-12-04-2302-git-repo-setup-and-owner-rules.md)

### Added

- เชื่อมคลังกับ Public Repository `https://github.com/T3thr/jaokob-code-lab.git` พร้อมตั้ง Local Identity เป็น `T3thr`
- เพิ่ม `.gitignore` คัดแยกเอกสารภายในและไฟล์ดิบใน `raw/` ออกจาก Public Repo โดยยังคงอ่านใช้งานระหว่างพัฒนาได้ครบถ้วน
- ล็อกกฎ Exclusive Commit/Push Authority ของ `T3thr` ผู้เดียว และห้ามแทรก `Co-Authored-By:` หรือชื่อ AI ใน Commit/PR

---

## [0.2.0-phase1-ready] - 2026-12-04T19:21:21+07:00 (Phase 1 SSOT & Docs Governance)

- **Change Record ฉบับเต็ม:** [2026-12-04-1921-phase-1-ssot-and-docs-governance.md](./docs/changelog/2026-12/2026-12-04-1921-phase-1-ssot-and-docs-governance.md)

### Added

- ประกาศมาตรฐานบังคับระดับโครงการใน [2026-12-04-document-timestamp-and-naming-rules.md](./docs/standards/2026-12-04-document-timestamp-and-naming-rules.md): บังคับ 3 ฟิลด์เวลา (`timestamp`, `created_at`, `updated_at`), โฟลเดอร์ Changelog รายเดือน `docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md`, และชื่อไฟล์ระบุวันที่ `YYYY-MM-DD-...`
- จัดตั้งโครงสร้างโฟลเดอร์เอกสารครบชุด: `docs/standards/`, `docs/sprints/`, `docs/adr/`, `docs/changelog/2026-12/`, `docs/traceability/`, `docs/rfc/`, และ `docs/archive/`
- แตกเอกสาร ADR ระดับ Tier 1 เป็นรายฉบับครบ 6 เรื่อง (`ADR-001` ถึง `ADR-006`) พร้อมทะเบียน [docs/adr/README.md](./docs/adr/README.md)
- จัดทำแผนปฏิบัติการและเช็กลิสต์ SSOT 8 Batches สำหรับ Claude Code (Opus 5.5) ใน [2026-12-04-phase-01-ssot.md](./docs/sprints/2026-12-04-phase-01-ssot.md) คู่กับ [2026-12-04-phase-01-traceability-matrix.md](./docs/traceability/2026-12-04-phase-01-traceability-matrix.md)

### Changed

- ย้ายบันทึก Phase 0 จาก `docs/changelog/entries/` ไปยังโครงสร้างรายเดือนถาวร [2026-12-04-0340-phase-0-architecture-blueprint.md](./docs/changelog/2026-12/2026-12-04-0340-phase-0-architecture-blueprint.md) และลบ `docs/changelog/entries/`
- ซิงก์ฟิลด์ `timestamp`, `created_at`, `updated_at` และอัปเดตลิงก์ในเอกสารทุกฉบับให้สอดคล้อง 100%

---

## [0.1.0-architecture] - 2026-12-04T03:40:27+07:00 (Phase 0 Blueprint)

- **Change Record ฉบับเต็ม:** [2026-12-04-0340-phase-0-architecture-blueprint.md](./docs/changelog/2026-12/2026-12-04-0340-phase-0-architecture-blueprint.md)

### Added

- วางโครงสร้าง Monorepo ที่รองรับหลายภาษาและหลายสายงานใน [REPO_ARCHITECTURE.md](./docs/architecture/REPO_ARCHITECTURE.md) พร้อมสัญญา Zero App-Code Changes และโมเดลบทเรียน 5 ชั้น Zero-to-Professor
- ออกแบบท่อส่งนำเข้าข้อมูล `raw/` แบบ 7 ขั้นตอนและระบบเอกสารไดนามิกบน Fumadocs v16 ใน [RAW_INGESTION_AND_DYNAMIC_DOCS.md](./docs/architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md)
- สรุปผลการวิจัย Tech Stack ประจำเดือนธันวาคม 2026 ใน [tech-stack-dec-2026.md](./docs/research/tech-stack-dec-2026.md)
- จัดทำระบบออกแบบมาตรฐาน `/unslop` พร้อม Token System และการวางผัง Responsive 3 หน้าจอใน [DESIGN_SYSTEM.md](./docs/design-system/DESIGN_SYSTEM.md)
- ถอดคลังสินทรัพย์มาสคอตเจ้ากบ 42 รายการและออกแบบสถาปัตยกรรมติวเตอร์ Google AI Studio (`@google/genai >= 3.5.0`) ใน [jaokob-mascot-and-ai.md](./docs/integration/jaokob-mascot-and-ai.md)
- ถอดสเปกวงจรทั้ง 7 ปฏิบัติการจาก `sensor-network` สู่ชุดอุปกรณ์มาตรฐาน 3 ระดับ (`ESP32-DevKitC V4` / `NodeMCU-32S`) และสัญญา Dual-Reality Fidelity ใน [sensor-network-hardware-map.md](./docs/integration/sensor-network-hardware-map.md)
- จัดตั้งโครงสร้างกำกับดูแลตั้งต้น (`README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/README.md`, `raw/` ledger และ manifest)
