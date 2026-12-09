---
title: "มาตรฐานเวลาอ้างอิง การตั้งชื่อเอกสาร และการจัดเก็บ Changelog รายเดือน (Document Timestamp & Naming Rules)"
timestamp: "2026-12-04T23:50:33+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T23:50:33+07:00"
version: "1.0.1"
status: "active"
owner: "main-director"
standard_ref: "ISO/IEC/IEEE 12207:2017 & ISO 9001:2015"
---

# มาตรฐานเวลาอ้างอิง การตั้งชื่อเอกสาร และการจัดเก็บ Changelog รายเดือน

เอกสารนี้เป็น **กติกาบังคับระดับโครงการ (Tier 1 Project Standard)** สำหรับมนุษย์และ AI Agent ทุกตัว (รวมถึง Claude Code, Codex CLI, และ Antigravity) ที่สร้างหรือแก้ไขเอกสารในคลัง `computer-programming/` เพื่อให้ประวัติการทำงานทุกชิ้นตรวจสอบย้อนกลับตามเวลาจริงได้ 100%

---

## 1. กฎเหล็กเรื่องเวลาใน YAML Frontmatter (Mandatory 3-Timestamp Policy)

**เอกสาร Markdown (`.md` / `.mdx`) ทุกไฟล์ในคลังนี้ต้องมี YAML Frontmatter ครบทั้ง 3 ฟิลด์เวลาเสมอ** โดยอ่านจากนาฬิกาจริงของระบบด้วยคำสั่ง `date +"%Y-%m-%dT%H:%M:%S+07:00"` (รูปแบบ ISO-8601 พร้อมโซนเวลา `+07:00`, ห้ามเดาหรือพิมพ์เวลาปลอม):

```yaml
---
title: "ชื่อเอกสาร"
timestamp: "2026-12-04T23:50:33+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T23:50:33+07:00"
version: "1.0.1"
status: "active"
owner: "main-director"
---
```

| ฟิลด์บังคับ | นิยามและกฎการอัปเดต | รูปแบบที่ตรวจผ่าน |
| :--- | :--- | :--- |
| `timestamp` | วัน-เวลาอ้างอิงของเหตุการณ์หรือรอบการบันทึกเอกสารล่าสุด (ตรงกับ `updated_at` สำหรับเอกสารที่มีการแก้ หรือวัน-เวลารอบงานสำหรับ Change Record) | `YYYY-MM-DDTHH:mm:ss+07:00` |
| `created_at` | วัน-เวลาที่สร้างไฟล์ครั้งแรก (**ห้ามแก้ไขย้อนหลัง** เมื่อมีการแก้เอกสารในอนาคต) | `YYYY-MM-DDTHH:mm:ss+07:00` |
| `updated_at` | วัน-เวลาล่าสุดที่แก้ไขเนื้อหาไฟล์ (ต้องอัปเดตทุกครั้งที่แก้ไขไฟล์นั้นจริง) | `YYYY-MM-DDTHH:mm:ss+07:00` |

---

## 2. กฎการจัดเก็บ Changelog แยกตามเดือน-ปี และตั้งชื่อระบุวันที่-เวลา

ยึดมาตรฐาน **ISO/IEC/IEEE 12207:2017** (Audit Trail) เพื่อกันไฟล์บวมและป้องกัน Merge Conflict เมื่อทำงานหลายรอบหรือหลาย Agent:

1. **โฟลเดอร์แยกตามปี-เดือน (`YYYY-MM/`):**
   - เก็บไว้ที่ `docs/changelog/YYYY-MM/` เสมอ (เช่น `docs/changelog/2026-12/`, `docs/changelog/2027-01/`)
   - **ห้าม** เก็บไว้ในโฟลเดอร์รวมแบบไม่แยกเดือน (เช่น ห้ามใช้ `docs/changelog/entries/`)
2. **รูปแบบชื่อไฟล์บันทึกประจำรอบ:**
   - `YYYY-MM-DD-HHmm-<short-slug>.md`
   - ตัวอย่าง: `docs/changelog/2026-12/2026-12-04-1921-phase-1-ssot-and-docs-governance.md`
   - `YYYY-MM-DD`: วันที่ตามปี ค.ศ. สากล | `HHmm`: เวลาท้องถิ่น 24 ชั่วโมง (`+07:00`) | `<short-slug>`: คำอธิบายงานสั้น ๆ แบบ `kebab-case` (ตัวพิมพ์เล็ก `a-z`, `0-9`, `-`)
3. **ความสัมพันธ์กับ Root `CHANGELOG.md`:**
   - Root [CHANGELOG.md](../../CHANGELOG.md) เป็นสรุประดับ Release / Milestone ที่รวบรวมและลิงก์กลับมายังไฟล์บันทึกฉบับเต็มใน `docs/changelog/YYYY-MM/` ดูรายละเอียดแม่แบบที่ [docs/changelog/README.md](../changelog/README.md)

---

## 3. ตารางกฎการตั้งชื่อเอกสารระบุวันที่แยกตามประเภท (Dated Naming Matrix)

เอกสารประเภทแผนงาน การตัดสินใจเชิงสถาปัตยกรรม คำร้องขอเปลี่ยนแปลง มาตรฐาน และตารางตรวจสอบย้อนกลับ **ต้องขึ้นต้นชื่อไฟล์ด้วยวันที่ `YYYY-MM-DD-`** ทุกฉบับเพื่อให้เรียงลำดับตามเวลาได้ทันที:

| ประเภทเอกสาร | โฟลเดอร์จัดเก็บ | รูปแบบชื่อไฟล์บังคับ | ตัวอย่างจริงในคลัง |
| :--- | :--- | :--- | :--- |
| **Change Record รายรอบ** | `docs/changelog/YYYY-MM/` | `YYYY-MM-DD-HHmm-<short-slug>.md` | `docs/changelog/2026-12/2026-12-04-1921-phase-1-ssot-and-docs-governance.md` |
| **Phase / Sprint SSOT Plan** | `docs/sprints/` | `YYYY-MM-DD-phase-NN-ssot.md` | `docs/sprints/2026-12-04-phase-01-ssot.md` |
| **Architecture Decision Record** | `docs/adr/` | `YYYY-MM-DD-ADR-NNN-<short-slug>.md` | `docs/adr/2026-12-04-ADR-001-web-monorepo-and-local-first-stack.md` |
| **Traceability Matrix** | `docs/traceability/` | `YYYY-MM-DD-phase-NN-traceability-matrix.md` | `docs/traceability/2026-12-04-phase-01-traceability-matrix.md` |
| **Curriculum Syllabus SSOT** | `docs/curriculum/` | `YYYY-MM-DD-<lang>-<track>-syllabus-ssot.md` | `docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md` |
| **Project Standard / Rule** | `docs/standards/` | `YYYY-MM-DD-<short-slug>.md` | `docs/standards/2026-12-04-document-timestamp-and-naming-rules.md` |
| **Change Request / RFC** | `docs/rfc/` | `YYYY-MM-DD-CR-NNNN-<short-slug>.md` | `docs/rfc/2026-12-05-CR-0001-example-change.md` |
| **Historical Archive** | `docs/archive/` | `YYYY-MM-DD-<short-slug>.md` | `docs/archive/2026-12-31-phase-0-snapshot.md` |
| **Entry & Living Specs (ข้อยกเว้นชื่อคงที่)** | รากโปรเจกต์ / `docs/*/` | ชื่อคงที่ (`README.md`, `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md`, `DESIGN_SYSTEM.md`, `REPO_ARCHITECTURE.md`) | ต้องมี `timestamp`, `created_at`, `updated_at` ครบทั้ง 3 ฟิลด์ใน Frontmatter เสมอ |

---

## 4. กฎความสะอาดของเนื้อหาและลิงก์ (Hygiene & Link Rules)

1. **Zero-Dollar-Sign & Zero-LaTeX Policy:** ห้ามใช้เครื่องหมายดอลลาร์ (`U+0024`) และคำสั่ง LaTeX (ขึ้นต้นด้วย backslash สำหรับลูกศร เศษส่วน หรือจัดรูปสมการ) ให้ใช้คำว่า `USD` และสัญลักษณ์ Unicode (`→`, `⇒`, `←`, `↔`, `×`, `÷`, `±`, `≤`, `≥`, `≠`, `≈`, `Ω`, `⁰¹²³`, `₀₁₂₃`)
2. **Relative Links Only:** ลิงก์ระหว่างไฟล์ในคลัง `computer-programming/` ต้องใช้ Relative Path เท่านั้น ห้ามใช้ Absolute URI ที่ผูกกับเครื่องเดียว
3. **ADR Immutability:** ไฟล์ ADR ที่มี `status: "accepted"` ห้ามแก้ไขเนื้อหาการตัดสินใจย้อนหลัง หากเปลี่ยนทิศทางให้สร้าง ADR ฉบับใหม่ที่ระบุวันที่ใหม่มา Supersede แล้วอัปเดตสถานะใน [docs/adr/README.md](../adr/README.md)

---

## 5. เกณฑ์การตรวจอัตโนมัติ (`pnpm verify:docs`)

สคริปต์ `tools/verify/verify-docs.mjs` ที่สร้างใน Phase 1 (Batch 1.1) ต้องบังคับตรวจ 5 ข้อต่อไปนี้และคืนค่า Exit Code ไม่เท่ากับ `0` ทันทีเมื่อพบความผิดพลาด:

1. ไฟล์ `.md` / `.mdx` ทุกไฟล์มี `timestamp`, `created_at`, และ `updated_at` ครบทั้ง 3 ฟิลด์ในรูปแบบ `YYYY-MM-DDTHH:mm:ss+07:00`
2. ไฟล์บันทึกใน `docs/changelog/` ทุกไฟล์ (ยกเว้น `README.md`) อยู่ในโฟลเดอร์ `YYYY-MM/` และตรงตามรูปแบบ `YYYY-MM-DD-HHmm-<slug>.md`
3. ไฟล์ใหม่ใน `docs/sprints/`, `docs/adr/`, `docs/curriculum/`, `docs/traceability/`, `docs/standards/`, `docs/rfc/` (ยกเว้น `README.md`) ขึ้นต้นด้วย `YYYY-MM-DD-`
4. พบ `0` เครื่องหมายดอลลาร์ (`U+0024`) และ `0` คำสั่ง LaTeX
5. พบ `0` ลิงก์ Relative ที่ชี้ไปยังไฟล์ไม่มีอยู่จริง
