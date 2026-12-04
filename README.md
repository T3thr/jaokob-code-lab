---
title: "Computer Programming IoT Learning Platform — Zero-to-Professor"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T03:40:27+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "0.2.0-phase1-ready"
status: "phase-1-ssot-ready"
owner: "main-director"
---

# Computer Programming Learning Platform (Zero-to-Professor)

แพลตฟอร์มการเรียนรู้การเขียนโปรแกรมแบบโต้ตอบเชิงลึก (เริ่มจาก **ภาษา C/C++ สำหรับระบบ IoT และไมโครคอนโทรลเลอร์ ESP32**) ที่ออกแบบมาเพื่อให้ผู้เริ่มต้นจากศูนย์เข้าใจรากฐานประวัติศาสตร์ คำศัพท์และเสียงอ่าน IPA/ภาษาไทย กลไกหน่วยความจำ และต่อวงจรจริงคู่กับการเขียนโค้ดได้จนถึงระดับสอนต่อได้จริง โดยมีมาสคอต AI **"เจ้ากบ (JaoKob)"** เชื่อมต่อผ่าน Google AI Studio (`@google/genai`) เป็นผู้ช่วยติวเตอร์แบบ Socratic

> **สถานะปัจจุบัน (Phase 1 Ready for Execution):** เอกสารสถาปัตยกรรม Phase 0, ระบบ ADR 6 ฉบับ, มาตรฐานเวลา/Changelog รายเดือน, เมทริกซ์ Traceability, และแผนปฏิบัติการ **Phase 1 SSOT** พร้อมครบถ้วนแล้วสำหรับส่งต่อให้ Claude Code (Opus 5.5) ดำเนินการ

## แผนที่เอกสารหลัก (Quick Navigation)

| หมวดหมู่ | เอกสาร | รายละเอียดหลัก | สถานะ |
| :--- | :--- | :--- | :---: |
| **Active Phase 1 Plan** | [2026-12-04-phase-01-ssot.md](./docs/sprints/2026-12-04-phase-01-ssot.md) | แผนปฏิบัติการและเช็กลิสต์ 8 Batches สำหรับ Claude Code (Opus 5.5) | Ready |
| **Traceability Matrix** | [2026-12-04-phase-01-traceability-matrix.md](./docs/traceability/2026-12-04-phase-01-traceability-matrix.md) | ตารางจับคู่ Requirement ID ↔ Module ↔ ADR ↔ Verification Test | Active |
| **Timestamp & Naming Rules** | [2026-12-04-document-timestamp-and-naming-rules.md](./docs/standards/2026-12-04-document-timestamp-and-naming-rules.md) | กติกาบังคับ 3 ฟิลด์เวลา (`timestamp`/`created_at`/`updated_at`), Monthly Changelog, ชื่อไฟล์ระบุวันที่ | Active |
| **ADR Registry** | [docs/adr/README.md](./docs/adr/README.md) | ทะเบียนข้อตัดสินใจสถาปัตยกรรม `ADR-001` ถึง `ADR-006` | Active |
| **Repo & Data Model** | [REPO_ARCHITECTURE.md](./docs/architecture/REPO_ARCHITECTURE.md) | ผัง Monorepo ที่ขยายได้ 10+ ภาษา, สัญญา Scaling, โมเดลบทเรียน 5 ชั้น และ Harness Engineering | Verified |
| **Ingestion & Docs** | [RAW_INGESTION_AND_DYNAMIC_DOCS.md](./docs/architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md) | ท่อส่งนำเข้าข้อมูล `raw/` 7 ขั้นตอน และระบบเอกสาร Fumadocs v16 รับรองเวลาจริง | Verified |
| **Tech Stack (Dec 2026)** | [tech-stack-dec-2026.md](./docs/research/tech-stack-dec-2026.md) | Next.js 16.5, React 19.3, TS 7.0+, Tailwind v4.3, Hybrid C++ WASM, `@wokwi/elements`, Gemini 4 / 3.8 TTS | Verified |
| **Design System (`/unslop`)** | [DESIGN_SYSTEM.md](./docs/design-system/DESIGN_SYSTEM.md) | ทิศทาง 5 บรรทัด, Token Architecture, ฟอนต์ไทย/IPA/โค้ด, การ์ดสะสม IC-Datasheet, Layout 3-Pane Responsive | Verified |
| **Mascot & AI Tutor** | [jaokob-mascot-and-ai.md](./docs/integration/jaokob-mascot-and-ai.md) | คลังภาพ/เสียงเจ้ากบ 42 รายการ, State Machine 8 สถานะ, รั้วกั้นนอกเรื่อง, Google AI Studio BFF + Offline Fallback | Verified |
| **Hardware & Circuits** | [sensor-network-hardware-map.md](./docs/integration/sensor-network-hardware-map.md) | ถอดสเปกจาก `sensor-network` LAB 1–7 สู่ Bench Tier 1–3 (`ESP32-DevKitC V4` / `NodeMCU-32S`) และ Dual-Reality Contract | Verified |
| **Documentation Hub** | [docs/README.md](./docs/README.md) | ดัชนีรวมเอกสารทุกหมวดพร้อมเวลาอัปเดตล่าสุด (`+07:00`) | Active |
| **Changelog** | [CHANGELOG.md](./CHANGELOG.md) · [docs/changelog/README.md](./docs/changelog/README.md) | บันทึกการเปลี่ยนแปลงระดับ Release และ Audit Trail แยกโฟลเดอร์ `YYYY-MM/` | Active |
| **Raw Inbox** | [raw/README.md](./raw/README.md) | คู่มือวาง PDF/เอกสาร/โน้ตใหม่ลง `raw/inbox/` เพื่อให้ AI Agent ย่อยเข้าสู่บทเรียน | Active |

## กติกาการทำงานร่วมกับ AI Agents

โปรดอ่าน [AGENTS.md](./AGENTS.md) ก่อนแก้ไขไฟล์หรือดำเนินการใด ๆ ในคลังนี้
