---
adr_id: "ADR-002"
title: "ADR-002: ระบบรันโค้ด C/C++ แบบ Hybrid ในเบราว์เซอร์และการเลือก CodeMirror 6"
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

# ADR-002: ระบบรันโค้ด C/C++ แบบ Hybrid ในเบราว์เซอร์และการเลือก CodeMirror 6

## 1. บริบท (Context)

การสอน C/C++ แบบ Zero-to-Professor ต้องให้ผู้เรียนเห็นการเปลี่ยนแปลงใน Stack, Heap, Pointer และ Bitwise ทีละบรรทัด ไม่ใช่แค่เห็นข้อความ `stdout` ขณะเดียวกันต้องคอมไพล์ C++ สมัยใหม่ได้โดยไม่เสียค่าเซิร์ฟเวอร์ และต้องพิมพ์คอมเมนต์ภาษาไทยที่มีสระซ้อนและวรรณยุกต์ได้แม่นยำทั้งบนคอมพิวเตอร์และมือถือ

## 2. การตัดสินใจ (Decision)

1. **Hybrid Client-First Execution (`packages/code-runner`):**
   - **พอร์ตกลาง `LanguageRunnerPort`:** รับ `{ sourceCode, stdin, hardwareInputs }` คืน `{ diagnostics, steps[], memorySnapshots[], stdout, pinTelemetry }` เพื่อรองรับการเพิ่มภาษาอื่นในอนาคตโดยไม่แก้ `apps/web/`
   - **Tier A (Phase 1 — Default `< 200 KB`):** Deterministic C/C++ Pedagogical AST/Bytecode Tracer รันใน Web Worker เริ่มทำงาน `0 ms`, มี timeout และตัดลูปอนันต์ด้วย `worker.terminate()`, สร้าง Memory/Bitwise/GPIO Snapshot ทีละขั้น
   - **Tier B (Phase 2 — Lazy-Loaded):** `@yowasp/clang` WASI (~`23 MB` compressed) โหลดเฉพาะเมื่อใช้โหมด Full C++17/20 และแคชลง Browser Cache Storage / IndexedDB
   - **Tier C (Deferred):** Remote Sandbox Interface เว้นไว้เป็นทางเลือกอนาคต (ต้นทุนเซิร์ฟเวอร์ใน Phase 1–3 = `0 USD`)
2. **Code Editor:** เลือก **CodeMirror `6.0.2`** (`@codemirror/*`) พร้อมตั้ง `font-variant-ligatures: none` เพื่อไม่ให้ `!=`, `<=`, `>>` หลอมรูป; **ปฏิเสธ Monaco Editor** (หนัก 1–5+ MB, ไม่รองรับมือถือ, มีปัญหาเคอร์เซอร์บนอักขระผสมไทย) และ **ปฏิเสธ `clangd` WASM** (หนัก 20–40 MB + บังคับ `COOP/COEP`)

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** ปลอดภัยต่อโค้ดอันตรายด้วย Web Worker, ทำงานออฟไลน์ได้, ใช้งานลื่นบนมือถือและภาษาไทย
- **ข้อควรระวัง:** ใน Phase 2 ต้องมี Vitest Parity Suite เทียบผลการทำงานของ Tier A Tracer กับ Clang จริง (Tier B) เพื่อไม่ให้ semantics ขัดแย้งกัน
- **อ้างอิงหลักฐาน:** [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md) และ [REPO_ARCHITECTURE.md](../architecture/REPO_ARCHITECTURE.md)
