---
title: "ทะเบียนสถานะบันทึกการตัดสินใจเชิงสถาปัตยกรรม (ADR Status Registry)"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "active"
owner: "main-director"
---

# ทะเบียนสถานะ ADR (`docs/adr/`)

เอกสารนี้เป็นดัชนีควบคุมระดับ **Tier 1** ของโฟลเดอร์ `docs/adr/` เพื่อให้มนุษย์และ AI Agent ทุกตัว (เช่น Claude Code, Codex CLI, Antigravity) ทราบชัดเจนว่าข้อตัดสินใจสถาปัตยกรรมฉบับใดมีผลบังคับใช้ (`ACCEPTED`) และฉบับใดถูกแทนที่แล้ว (`SUPERSEDED`)

**กติกาบังคับของ ADR:**
1. รูปแบบชื่อไฟล์: `YYYY-MM-DD-ADR-NNN-<short-slug>.md` พร้อม YAML frontmatter ครบ 3 ฟิลด์เวลา (`timestamp`, `created_at`, `updated_at`) ตาม [2026-12-04-document-timestamp-and-naming-rules.md](../standards/2026-12-04-document-timestamp-and-naming-rules.md)
2. **ADR Immutability:** ADR ที่สถานะ `accepted` ห้ามแก้ไขเนื้อหาการตัดสินใจย้อนหลัง หากต้องเปลี่ยนทิศทาง ให้สร้าง ADR ฉบับใหม่มา Supersede แล้วปรับสถานะในตารางนี้

## 1. รายการ ADR ที่มีผลบังคับใช้ (ACTIVE / ACCEPTED)

| รหัส ADR | วันที่ | ชื่อเอกสาร | ขอบเขตที่บังคับใช้ | สถานะ |
| :--- | :---: | :--- | :--- | :---: |
| [ADR-001](./2026-12-04-ADR-001-web-monorepo-and-local-first-stack.md) | 2026-12-04 | Web Monorepo, Tooling & Local-First Persistence | Next.js `16.5.0` (`proxy.ts`), React `19.3.1`, TS `7.0+`, Node `26 LTS`, pnpm `12` + Turborepo `2.11.13`, Biome `2.6.10`, Zod `4.6.7`, Vitest `5.1.2`, Playwright `1.65.x`, Dexie `4.4.7` + optional Drizzle/Turso | ACCEPTED |
| [ADR-002](./2026-12-04-ADR-002-hybrid-cpp-execution-and-codemirror6.md) | 2026-12-04 | Hybrid In-Browser C/C++ Execution & CodeMirror 6 | Tier A TS AST Tracer (`< 200 KB` Web Worker) สำหรับ Phase 1 + Tier B `@yowasp/clang` WASI (Phase 2), CodeMirror `6.0.2` (ปิด ligatures, รองรับไทย+มือถือ), ตัด Monaco และ `clangd` WASM | ACCEPTED |
| [ADR-003](./2026-12-04-ADR-003-hybrid-esp32-circuit-sim-and-wokwi-elements.md) | 2026-12-04 | Hybrid Virtual ESP32 Circuit Sim & Physical Bridge | `@wokwi/elements 1.9.2` (MIT) + Virtual ESP32 HAL + DC Nodal Solver + Safety Guards + 1-click `diagram.json` Export + `esptool-js 0.7.0` (Phase 2), ห้ามใช้ Wokwi Embed iframe เป็นแกนหลัก | ACCEPTED |
| [ADR-004](./2026-12-04-ADR-004-jaokob-mascot-and-gemini-bff-tutor.md) | 2026-12-04 | JaoKob Mascot Isolation & Google AI Studio BFF Tutor | `packages/mascot-jaokob` Read-Only SHA-256 sync (`mirrorAllowed: false`), `@google/genai >= 3.5.0` server-only `/api/ai/*`, 3-Layer Prompt `≥ 4,096 tokens`, 5 Tools, Anti-Tangent + Offline Fallback | ACCEPTED |
| [ADR-005](./2026-12-04-ADR-005-unslop-design-system-and-fumadocs-v16.md) | 2026-12-04 | `/unslop` Design System & Fumadocs v16 Dynamic Docs | `tokens.json` → `tokens.css` + `tokens-meta.json`, WCAG `≥ 4.5:1`, 4px grid, IBM Plex Sans Thai + JetBrains Mono, Lucide `16/18 px`, Fumadocs `v16` (`16.19.7`) `/docs` + `/llms.txt` | ACCEPTED |
| [ADR-006](./2026-12-04-ADR-006-harness-governance-timestamps-and-raw-ingestion.md) | 2026-12-04 | Harness Governance, 3-Timestamp Rules & `raw/` Pipeline | 4-Tier Authority, บังคับ `timestamp`/`created_at`/`updated_at`, Monthly `docs/changelog/YYYY-MM/`, Dated Filenames, `raw/` 7-Stage SHA-256 Ingestion, Deterministic `< 5s` Sensors | ACCEPTED |

## 2. รายการ ADR ที่ถูกแทนที่หรือยกเลิก (SUPERSEDED / DEPRECATED)

ยังไม่มีในขณะนี้
