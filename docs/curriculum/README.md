---
title: "ศูนย์หลักสูตรและซิลลาบัสกลาง (Curriculum Syllabus SSOT)"
timestamp: "2026-12-04T23:50:33+07:00"
created_at: "2026-12-04T23:50:33+07:00"
updated_at: "2026-12-04T23:50:33+07:00"
version: "0.1.0"
status: "active"
owner: "main-director"
---

# ศูนย์หลักสูตรและซิลลาบัสกลาง (`docs/curriculum/`)

โฟลเดอร์นี้เก็บเอกสาร **Curriculum Syllabus SSOT** สำหรับแต่ละภาษาและสายงาน เพื่อเป็นกรอบเนื้อหาที่ตรวจสอบอ้างอิงได้ก่อนส่งให้ Coding/Content Agent นำไปสร้างไฟล์บทเรียนใน `content/languages/` ป้องกันการแต่งเนื้อหาคลาดเคลื่อนจากมาตรฐานวิชาการและวิศวกรรม

## รายการหลักสูตร (Curriculum Registry)

| เอกสาร | ภาษา / สายงาน | ระดับเอกสาร | สถานะ |
| :--- | :--- | :---: | :---: |
| [2026-12-04-cpp-iot-syllabus-ssot.md](./2026-12-04-cpp-iot-syllabus-ssot.md) | `c-cpp` / `iot` (ESP32) | Tier 2 (Content Canon) | Draft v0.1 (รอรีวิวร่วมกับ Agent นักออกแบบบทเรียน) |

## กติกาการปรับปรุงหลักสูตร

1. ชื่อไฟล์ระบุวันที่ `YYYY-MM-DD-<lang>-<track>-syllabus-ssot.md` และมีครบ 3 ฟิลด์เวลา (`timestamp`, `created_at`, `updated_at`) ตาม [2026-12-04-document-timestamp-and-naming-rules.md](../standards/2026-12-04-document-timestamp-and-naming-rules.md)
2. ทุกบทเรียนต้องระบุแหล่งอ้างอิงจริง (ตำรา / มาตรฐาน ISO / Datasheet / แล็บจริง), คำศัพท์และสัทอักษร IPA บังคับ, สื่อแผนภาพ, เวลาเรียน, และผลสัมฤทธิ์ที่วัดได้
3. เมื่อมีเอกสารหรือสไลด์รายวิชาใหม่ให้วางลง `raw/inbox/` แล้วดำเนินการผ่านท่อส่ง 7 ขั้นตอนใน [RAW_INGESTION_AND_DYNAMIC_DOCS.md](../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md)
