---
adr_id: "ADR-005"
title: "ADR-005: ระบบการออกแบบมาตรฐาน /unslop และพอร์ทัลเอกสารไดนามิก Fumadocs v16"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "accepted"
owner: "main-director"
sources:
  - "../design-system/DESIGN_SYSTEM.md"
  - "../research/tech-stack-dec-2026.md"
---

# ADR-005: ระบบการออกแบบมาตรฐาน `/unslop` และพอร์ทัลเอกสารไดนามิก Fumadocs v16

## 1. บริบท (Context)

เว็บฝึกเขียนโปรแกรมต้องดูน่าเชื่อถือ มีเอกลักษณ์ทางวิศวกรรม ใช้งานได้นานโดยไม่ล้าตา รองรับ Responsive 3 ขนาดจอ และมีระบบ Gamification ที่สนุกโดยไม่กลายเป็นหน้าตา AI-slop พร้อมพอร์ทัลเอกสาร `/docs` ที่ซิงก์ค่าโทเคนสีและสเปกตรงกับโค้ดตลอดเวลา

## 2. การตัดสินใจ (Decision)

1. **`/unslop` 5-Line Direction & Token SSOT (`packages/design-tokens/`):**
   - ยึดโลก *Electronics Lab Workbench & Engineering Field Notebook* (Light: `#F7F4EE`, Dark: `#121417`) พร้อม 2 Moments (ESP32/Memory Workbench และ JaoKob Stage) และ Signature (Logic Trace & Pin Tag)
   - `packages/design-tokens/tokens.json` เป็นแหล่งเดียวที่แปลงเป็น `dist/tokens.css` (Tailwind v4.3 `@theme` + Fumadocs semantic bridge) และ `dist/tokens-meta.json` พร้อมตรวจ WCAG AA/AAA (`≥ 4.5:1`) อัตโนมัติ
   - บังคับกริด `4 px`, Nested Radius `max(4px, outer - padding)`, ฟอนต์ `IBM Plex Sans Thai` + `Noto Sans Thai Looped` + `JetBrains Mono` (weights `400/500/600` เท่านั้น), ไอคอน `lucide-react` (`16/18 px`, stroke `1.5`), Motion curve `cubic-bezier(0.22, 1, 0.36, 1)`
   - **ข้อห้ามใน CI (`pnpm verify:design`):** ห้าม hue gradient, gradient text, neon glow, emoji ในป้าย UI, `animate-pulse`, `animate-ping`, `hover:scale`, `transition-all`, weight `700–900`, `italic`, และ Em Dash (U+2014) ในประโยคไทย
2. **Dynamic Docs Engine:** ใช้ **Fumadocs `v16` (`16.19.7`) + Built-in Shiki** อ่านไฟล์ตรงจาก `docs/` และ `content/languages/` เพื่อสร้าง `/docs`, `/docs/design-system` (ดึง `tokens-meta.json` แบบ Live), Search และ `/llms.txt`

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** เอกสารดีไซน์ไม่มีวันคลาดเคลื่อนจาก CSS จริง และตรวจกัน UI Slop ได้ด้วยเครื่องมืออัตโนมัติ (Biome GritQL + Playwright `1440/768/390 px`)
- **อ้างอิงหลักฐาน:** [DESIGN_SYSTEM.md](../design-system/DESIGN_SYSTEM.md) และ [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md)
