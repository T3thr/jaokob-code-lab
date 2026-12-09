---
title: "ดัชนีเอกสารสถาปัตยกรรม แผนงาน และธรรมาภิบาล (Documentation Hub)"
timestamp: "2026-12-04T23:50:33+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-04T23:50:33+07:00"
version: "0.3.0"
status: "active"
owner: "main-director"
---

# ดัชนีเอกสารกลาง (`docs/`)

ศูนย์รวมเอกสาร Single Source of Truth ของแพลตฟอร์ม `computer-programming/` ใช้ได้ทั้งสำหรับการอ่านใน Git/IDE โดยวิศวกรและ AI Agents (Claude Code, Codex CLI, Antigravity) และการเรนเดอร์สู่พอร์ทัล `/docs` บน Fumadocs v16

## 1. โครงสร้างโฟลเดอร์ `docs/`

| โฟลเดอร์ | ระดับ (Tier) | หน้าที่และกฎตั้งชื่อ | ทางเข้า |
| :--- | :---: | :--- | :--- |
| `docs/standards/` | Tier 1 | กฎและมาตรฐานบังคับระดับโครงการ (`YYYY-MM-DD-<slug>.md`) | [2026-12-04-document-timestamp-and-naming-rules.md](./standards/2026-12-04-document-timestamp-and-naming-rules.md) |
| `docs/sprints/` | Tier 1 | แผนงานและเช็กลิสต์ SSOT รายระยะ (`YYYY-MM-DD-phase-NN-ssot.md`) | [docs/sprints/README.md](./sprints/README.md) |
| `docs/adr/` | Tier 1 | บันทึกการตัดสินใจสถาปัตยกรรมแบบ Immutable (`YYYY-MM-DD-ADR-NNN-<slug>.md`) | [docs/adr/README.md](./adr/README.md) |
| `docs/architecture/` | Tier 1 | ผัง Monorepo, Data Model 5 ชั้น, `raw/` Ingestion และ Dynamic Docs | [REPO_ARCHITECTURE.md](./architecture/REPO_ARCHITECTURE.md) |
| `docs/curriculum/` | Tier 2 | ซิลลาบัสและขอบเขตเนื้อหาหลักสูตร (`YYYY-MM-DD-<lang>-<track>-syllabus-ssot.md`) | [docs/curriculum/README.md](./curriculum/README.md) |
| `docs/design-system/` | Tier 2 | ระบบออกแบบ `/unslop`, Token Architecture, Gamification & Responsive | [DESIGN_SYSTEM.md](./design-system/DESIGN_SYSTEM.md) |
| `docs/integration/` | Tier 2 | สเปกเชื่อมโยงมาสคอตเจ้ากบ (AI Routing & `gemini-decision-1`) และฮาร์ดแวร์ `sensor-network` | [jaokob-mascot-and-ai.md](./integration/jaokob-mascot-and-ai.md) · [2026-12-04-jaokob-ai-routing-and-decision-1-spec.md](./integration/2026-12-04-jaokob-ai-routing-and-decision-1-spec.md) · [sensor-network-hardware-map.md](./integration/sensor-network-hardware-map.md) |
| `docs/traceability/` | Tier 2 | เมทริกซ์ Requirement ↔ Module ↔ Verification Test (`YYYY-MM-DD-phase-NN-traceability-matrix.md`) | [docs/traceability/README.md](./traceability/README.md) |
| `docs/rfc/` | Tier 2 | คำร้องขอเปลี่ยนแปลงและข้อเสนอ (`YYYY-MM-DD-CR-NNNN-<slug>.md`) | [docs/rfc/README.md](./rfc/README.md) |
| `docs/research/` | Tier 3 | เอกสารวิจัยเทคโนโลยีและแหล่งอ้างอิงจริง | [tech-stack-dec-2026.md](./research/tech-stack-dec-2026.md) |
| `docs/changelog/` | Tier 4 | Audit Trail รายรอบแยกตามเดือน-ปี (`YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md`) | [docs/changelog/README.md](./changelog/README.md) |
| `docs/archive/` | Tier 4 | คลังเอกสารประวัติศาสตร์ที่ถูกแทนที่แล้ว (Read-Only) | [docs/archive/README.md](./archive/README.md) |

## 2. รายการเอกสารหลักพร้อมเวลาอัปเดตล่าสุด (`+07:00`)

| Tier | หมวด | เอกสาร | เจ้าของ | เวอร์ชัน | อัปเดตล่าสุด (`updated_at`) | สถานะ |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: |
| Tier 1 | Governance | [AGENTS.md](../AGENTS.md) | main-director | `0.2.0` | `2026-12-04T19:21:21+07:00` | Active |
| Tier 1 | Standards | [2026-12-04-document-timestamp-and-naming-rules.md](./standards/2026-12-04-document-timestamp-and-naming-rules.md) | main-director | `1.0.0` | `2026-12-04T19:21:21+07:00` | Active |
| Tier 1 | Sprint SSOT | [2026-12-04-phase-01-ssot.md](./sprints/2026-12-04-phase-01-ssot.md) | main-director | `1.0.0` | `2026-12-04T19:21:21+07:00` | Ready for Execution |
| Tier 1 | ADRs | [docs/adr/README.md](./adr/README.md) (`ADR-001` ถึง `ADR-006`) | main-director | `1.0.0` | `2026-12-04T19:21:21+07:00` | Accepted |
| Tier 1 | Architecture | [REPO_ARCHITECTURE.md](./architecture/REPO_ARCHITECTURE.md) | repo-architect | `0.2.0` | `2026-12-04T19:21:21+07:00` | Verified |
| Tier 1 | Ingestion & Docs | [RAW_INGESTION_AND_DYNAMIC_DOCS.md](./architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md) | repo-architect | `0.2.0` | `2026-12-04T19:21:21+07:00` | Verified |
| Tier 2 | Curriculum | [2026-12-04-cpp-iot-syllabus-ssot.md](./curriculum/2026-12-04-cpp-iot-syllabus-ssot.md) | main-director | `0.1.0-draft` | `2026-12-04T23:50:33+07:00` | Draft v0.1 |
| Tier 2 | Design System | [DESIGN_SYSTEM.md](./design-system/DESIGN_SYSTEM.md) | design-architect | `0.2.0` | `2026-12-04T19:21:21+07:00` | Verified |
| Tier 2 | Mascot & AI | [jaokob-mascot-and-ai.md](./integration/jaokob-mascot-and-ai.md) | jaokob-auditor | `0.1.0-draft` | `2026-12-04T03:39:30+07:00` | Verified |
| Tier 2 | AI Routing | [2026-12-04-jaokob-ai-routing-and-decision-1-spec.md](./integration/2026-12-04-jaokob-ai-routing-and-decision-1-spec.md) | main-director | `1.0.0` | `2026-12-04T23:50:33+07:00` | Active |
| Tier 2 | Hardware & Labs | [sensor-network-hardware-map.md](./integration/sensor-network-hardware-map.md) | hardware-auditor | `0.1.0-draft` | `2026-12-04T03:29:57+07:00` | Verified |
| Tier 2 | Traceability | [2026-12-04-phase-01-traceability-matrix.md](./traceability/2026-12-04-phase-01-traceability-matrix.md) | main-director | `1.0.0` | `2026-12-04T19:21:21+07:00` | Active |
| Tier 3 | Tech Research | [tech-stack-dec-2026.md](./research/tech-stack-dec-2026.md) | tech-researcher | `0.2.0` | `2026-12-04T19:21:21+07:00` | Verified |
| Tier 4 | Changelog | [2026-12-04-1921-phase-1-ssot-and-docs-governance.md](./changelog/2026-12/2026-12-04-1921-phase-1-ssot-and-docs-governance.md) | main-director | `1.0.0` | `2026-12-04T19:21:21+07:00` | Recorded |
| Tier 4 | Changelog | [2026-12-04-0340-phase-0-architecture-blueprint.md](./changelog/2026-12/2026-12-04-0340-phase-0-architecture-blueprint.md) | main-director | `1.0.0` | `2026-12-04T03:40:27+07:00` | Recorded |

## 3. แนวทางบำรุงรักษาเอกสาร

1. เอกสาร `.md`/`.mdx` ทุกไฟล์ต้องมี `timestamp`, `created_at`, และ `updated_at` ครบทั้ง 3 ฟิลด์ (ISO-8601 `+07:00`) ตาม [2026-12-04-document-timestamp-and-naming-rules.md](./standards/2026-12-04-document-timestamp-and-naming-rules.md)
2. บันทึกสรุปการเปลี่ยนแปลงรายรอบเป็นไฟล์ใหม่ใน `docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md` ตามแม่แบบใน [docs/changelog/README.md](./changelog/README.md)
3. ตรวจสอบให้มั่นใจว่าลิงก์ภายในเป็น Relative Path และปลอดเครื่องหมายดอลลาร์ (U+0024) / คำสั่ง LaTeX 100%
