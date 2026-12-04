---
adr_id: "ADR-004"
title: "ADR-004: การแยกโมดูลมาสคอตเจ้ากบและสถาปัตยกรรมติวเตอร์ Google AI Studio BFF"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "accepted"
owner: "main-director"
sources:
  - "../integration/jaokob-mascot-and-ai.md"
  - "../research/tech-stack-dec-2026.md"
---

# ADR-004: การแยกโมดูลมาสคอตเจ้ากบและสถาปัตยกรรมติวเตอร์ Google AI Studio BFF

## 1. บริบท (Context)

ระบบต้องนำตัวละคร "เจ้ากบ (JaoKob)" จากคลังเกม `jao-kob` มาเป็นติวเตอร์ AI ที่เชื่อมต่อ Google AI Studio ตอบคำถามได้ทุกเรื่องโดยไม่คล้อยตามเมื่อผู้เรียนชวนคุยนอกเรื่อง รู้บริบทโค้ดและวงจรที่กำลังทำอยู่ และต้องไม่ทำลายคลังเกมต้นทางหรือรั่วไหล API Key

## 2. การตัดสินใจ (Decision)

1. **การแยกสินทรัพย์ (`packages/mascot-jaokob`):**
   - ซิงก์ชุด Non-spoiler v2 จาก `jao-kob` แบบ Read-Only ผ่าน `tools/verify/sync-jaokob-assets.mjs` พร้อมล็อก `provenance-lock.json` (SHA-256 + `poReviewStatus`) ห้ามแก้ไฟล์ใน `jao-kob`
   - บังคับ `mirrorAllowed: false` (ห้ามใช้ CSS `scaleX(-1)`, ใช้ไฟล์ `-left.webp` / `-right.webp` ที่เจนแยกไว้) และใช้ `--jaokob-eye-anchor` (`0.22–0.23`) ร่วมกับ Finite State Machine 8 สถานะ (`idle`, `listening`, `thinking`, `explaining`, `playful-scold`, `celebrating`, `circuit-alert`, `professor-mode`)
2. **Server-Side BFF & `@google/genai >= 3.5.0` (`packages/ai-tutor` + `apps/web/app/api/ai/`):**
   - เก็บ `GEMINI_API_KEY` ฝั่งเซิร์ฟเวอร์เท่านั้น (ห้ามใช้ `@google/generative-ai` หรือโมเดลเก่า `gemini-2.5-*`/`2.0-*`/`1.5-*`)
   - ใช้ Model Routing: `gemini-4-hydrogen` (Default Socratic Tutor, `v1` Interactions API), `gemini-3.5-flash-lite` (Pre-routing/Utility), `gemini-4-argon` (Professor Defense), `gemini-decision-1` (`v1beta` Calibrated Rubric Grader), และ `gemini-3.8-flash-tts` / `gemini-3.8-live` (Phase 3 Audio/Voice)
   - ตรึง Prefix Layer 1 + Layer 2 `≥ 4,096 tokens` เพื่อรับ **Implicit Context Caching (`90–95%` cost reduction)** และเปิด **5 Function Calling Tools** (`read_active_code`, `get_compiler_diagnostics`, `read_circuit_pin_state`, `get_lesson_lexicon_entry`, `record_hint_tier`)
3. **Socratic, Anti-Tangent & Offline Fallback:**
   - บันไดคำใบ้ 3 ระดับ (Analogical Nudge → Pinpoint Clue → Minimal Pattern ≤ 4 บรรทัด), กฎ Hardware Safety Override (`circuit-alert`), กฎหยอกสั้นแล้วดึงกลับเข้าบทเรียน, และ `LocalDeterministicHintEngine` สำหรับกรณี Offline / HTTP `429` / ไม่มี API Key

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** แพลตฟอร์มทำงานและทดสอบ E2E ได้ 100% แม้ไม่มี API Key, ต้นทุน API ต่ำมาก และคุมบุคลิกได้สม่ำเสมอ
- **อ้างอิงหลักฐาน:** [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md) และ [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md)
