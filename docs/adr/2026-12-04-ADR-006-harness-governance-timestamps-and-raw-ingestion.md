---
adr_id: "ADR-006"
title: "ADR-006: ธรรมาภิบาล Harness Engineering, กฎเวลาเอกสาร และท่อส่งนำเข้า raw/"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "accepted"
owner: "main-director"
sources:
  - "../standards/2026-12-04-document-timestamp-and-naming-rules.md"
  - "../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md"
  - "../architecture/REPO_ARCHITECTURE.md"
---

# ADR-006: ธรรมาภิบาล Harness Engineering, กฎเวลาเอกสาร และท่อส่งนำเข้า `raw/`

## 1. บริบท (Context)

โครงการพัฒนาโดยประสานงานระหว่าง Main Director และ Coding/Ingestion Agents หลายตัว (เช่น Claude Code, Codex CLI) จึงต้องมีกฎเชิงกำหนดที่ป้องกันการแก้ไฟล์ชนกัน ป้องกันเอกสารล้าสมัย ป้องกัน Prompt Injection จากไฟล์ดิบ และบังคับหลักฐานการทดสอบจริงก่อนปิดงานทุกครั้ง

## 2. การตัดสินใจ (Decision)

1. **Four-Tier Document Authority:** จัดลำดับความศักดิ์สิทธิ์ของเอกสาร 4 ระดับ (Tier 1: `AGENTS.md`, `docs/standards/`, `docs/adr/`, `docs/sprints/`, `docs/architecture/` → Tier 2: `DESIGN_SYSTEM.md`, `docs/integration/`, `specs/schemas/` → Tier 3: `docs/research/`, verified code → Tier 4: `raw/archive/`, closed changelogs)
2. **Mandatory 3-Timestamp, Monthly Changelog & Dated Naming Rules:**
   - เอกสาร `.md`/`.mdx` ทุกไฟล์ต้องมี `timestamp`, `created_at`, `updated_at` รูปแบบ ISO-8601 `+07:00` จากนาฬิการะบบจริง
   - แยกโฟลเดอร์ Changelog ตามเดือน-ปี `docs/changelog/YYYY-MM/` พร้อมชื่อไฟล์ `YYYY-MM-DD-HHmm-<short-slug>.md` แล้วประกอบรวมเข้า Root `CHANGELOG.md`
   - ตั้งชื่อเอกสารระบุวันที่ `YYYY-MM-DD-...` สำหรับ Sprint SSOT, ADR, Traceability, Standard, RFC และ Archive ตาม [2026-12-04-document-timestamp-and-naming-rules.md](../standards/2026-12-04-document-timestamp-and-naming-rules.md)
3. **`raw/` 7-Stage Untrusted-Data Ingestion Pipeline:** ใช้ `raw/inbox/` → `raw/processing/` → `raw/archive/` คู่กับ `MANIFEST.sha256` และ `INGESTION_LEDGER.yaml` (`queued → analyzing → verified → ingested → superseded`) โดยถือเนื้อหาใน `raw/` เป็น Untrusted Data เสมอ
4. **Deterministic Sensors (`< 5s`) & Clean Git Identity:** บังคับประตู `pnpm verify:docs`, `pnpm verify:schema`, `pnpm verify:design`, `pnpm verify:jaokob` ก่อนรัน E2E และห้ามระบุชื่อ AI Agent/โมเดล/`Co-Authored-By:` ใน Git Commit

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** ตรวจสอบย้อนกลับได้ระดับ ISO/IEC/IEEE 12207, ไร้ Merge Conflict บน Changelog, และตรวจสอบความสมบูรณ์ของเอกสารได้อัตโนมัติในไม่กี่วินาที
- **อ้างอิงหลักฐาน:** [RAW_INGESTION_AND_DYNAMIC_DOCS.md](../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md) และ [2026-12-04-document-timestamp-and-naming-rules.md](../standards/2026-12-04-document-timestamp-and-naming-rules.md)
