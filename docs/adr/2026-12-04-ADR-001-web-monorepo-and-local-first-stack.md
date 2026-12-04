---
adr_id: "ADR-001"
title: "ADR-001: สถาปัตยกรรม Web Monorepo, Tooling และ Local-First Persistence (ธันวาคม 2026)"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "accepted"
owner: "main-director"
sources:
  - "../research/tech-stack-dec-2026.md"
  - "../architecture/REPO_ARCHITECTURE.md"
---

# ADR-001: สถาปัตยกรรม Web Monorepo, Tooling และ Local-First Persistence

## 1. บริบท (Context)

แพลตฟอร์มต้องรวมสองบทบาทไว้ในคลังเดียว: (1) หน้าบทเรียนและพอร์ทัล `/docs` ที่โหลดเร็ว ค้นหาได้ และเป็นมิตรต่อ AI Agent และ (2) หน้า Learning Studio 3-Pane (Code Editor + Memory/Circuit Workbench + มาสคอต AI เจ้ากบ) ที่ผู้เรียนเปิดแล้วเริ่มฝึกได้ทันทีโดยไม่ต้องสมัครสมาชิกก่อน ขณะเดียวกันต้องซ่อน `GEMINI_API_KEY` ไว้ฝั่งเซิร์ฟเวอร์อย่างปลอดภัย

## 2. การตัดสินใจ (Decision)

1. **Web Framework & Runtime:** ใช้ **Next.js `16.5.0`** (App Router, Turbopack, `'use cache'`, `proxy.ts` แทน `middleware.ts`) + **React `19.3.1`** + **TypeScript `7.0+`** บน **Node.js `26 LTS`** (ล็อกใน `.nvmrc`) ใน `apps/web/`
2. **Monorepo & Toolchain:** ใช้ **pnpm `12`** + **Turborepo `2.11.13`** แยกแพ็กเกจแกนกลาง (`curriculum-schema`, `code-runner`, `circuit-sim`, `mascot-jaokob`, `design-tokens`, `ai-tutor`) ออกจาก `apps/web/`, ใช้ **Tailwind CSS `v4.3.x`** (`@theme`), **Biome `2.6.10`**, **Zod `4.6.7`**, **Vitest `5.1.2`**, และ **Playwright `1.65.x`**
3. **Local-First Persistence:** Phase 1–3 บันทึกโค้ด ความก้าวหน้า คิว Spaced Repetition ของการ์ดสะสม และ Audio Cache ลง IndexedDB ผ่าน **Dexie.js `4.4.7`** เพื่อการเริ่มเรียนแบบไร้แรงเสียดทาน ส่วน **Drizzle ORM `1.0.0-rc.x` + Turso (`@libsql/client`)** เป็นทางเลือกเสริมใน Phase 4 สำหรับการซิงก์ข้ามอุปกรณ์

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** TypeScript 7 Native Go Compiler และ pnpm 12 ลดเวลาตรวจสอบทั้ง Monorepo, ไม่บังคับ Auth ใน Phase 1, และ API Key อยู่ใน `apps/web/app/api/ai/` เท่านั้น
- **ข้อควรระวัง:** ต้องบังคับ ESM และ Node `26 LTS` ทุกสภาพแวดล้อม และใช้ `proxy.ts` แทน `middleware.ts` ตาม Next.js 16
- **อ้างอิงหลักฐาน:** ดูรายละเอียดเปรียบเทียบและ Source URLs ใน [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md)
