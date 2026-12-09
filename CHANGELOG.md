---
title: "CHANGELOG"
timestamp: "2026-12-10T01:43:48+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-10T01:43:48+07:00"
version: "0.4.0-wave1-foundation"
status: "active"
owner: "main-director"
assembly_source: "docs/changelog/YYYY-MM/"
generator: "tools/docs/assemble-changelog.mjs"
source_sha256: "0da17a23c68409b6ac48b2eb1253c2e1fcefe05cff9423ed38ee93a68fc04bae"
---

# Changelog

บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ประกอบอัตโนมัติด้วย `pnpm docs:sync` จาก Change Record ใน `docs/changelog/YYYY-MM/` (เรียงใหม่ → เก่าตาม `timestamp`, โซนเวลา `+07:00`) ห้ามแก้ไฟล์นี้ด้วยมือ ให้เพิ่ม Change Record ฉบับใหม่ตาม `docs/changelog/README.md` แทน (บันทึกฉบับเต็มเป็นเอกสารส่วนตัวใน `.gitignore` จึงแสดงเป็นพาธ ไม่ใช่ลิงก์)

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
