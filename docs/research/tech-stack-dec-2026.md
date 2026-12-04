---
title: "การวิจัยและตัดสินใจเลือกสถาปัตยกรรมเทคโนโลยี (Tech Stack & ADRs — ธันวาคม 2026)"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T03:30:33+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "0.2.0"
status: "draft"
owner: "tech-researcher"
sources:
  - "https://nextjs.org/"
  - "https://react.dev/"
  - "https://tailwindcss.com/"
  - "https://pnpm.io/"
  - "https://turborepo.dev/"
  - "https://biomejs.dev/"
  - "https://nodejs.org/"
  - "https://drizzle.team/"
  - "https://turso.tech/"
  - "https://codemirror.net/"
  - "https://github.com/wokwi/wokwi-elements"
  - "https://github.com/wokwi/avr8js"
  - "https://github.com/espressif/esptool-js"
  - "https://wokwi.com/"
  - "https://aistudio.google.com/docs/interactions-overview.md"
  - "https://aistudio.google.com/docs/speech-generation.md"
  - "https://aistudio.google.com/docs/caching.md"
  - "https://aistudio.google.com/docs/structured-output.md"
  - "https://aistudio.google.com/docs/function-calling.md"
  - "https://aistudio.google.com/docs/decisions-api.md"
  - "https://aistudio.google.com/rate-limit"
  - "https://fumadocs.dev/"
  - "https://github.com/shikijs/shiki"
  - "https://github.com/expressive-code/expressive-code"
  - "https://github.com/zce/velite"
  - "https://tanstack.com/"
---

# การวิจัยและตัดสินใจเลือกสถาปัตยกรรมเทคโนโลยี (Tech Stack — ธันวาคม 2026)

เอกสารฉบับนี้รวบรวมผลการตรวจสอบเวอร์ชันเสถียรจริง ข้อจำกัดด้านลิขสิทธิ์ ราคา และแนวปฏิบัติทางวิศวกรรมซอฟต์แวร์ ณ เดือนธันวาคม 2026 สำหรับแพลตฟอร์มการเรียนรู้การเขียนโปรแกรม **Zero-to-Professor** ที่ผสานการสอนภาษา C/C++ เชิงลึก การจำลองวงจร IoT/ESP32 บนเบราว์เซอร์ มาสคอต AI "เจ้ากบ" (JaoKob) และระบบเอกสารแบบไดนามิกใน `computer-programming/`

เอกสารที่เชื่อมโยงร่วมกันในระบบ:
- โครงสร้าง Monorepo และสัญญาแพ็กเกจ: [REPO_ARCHITECTURE.md](../architecture/REPO_ARCHITECTURE.md)
- ระบบรับข้อมูล `raw/` และเอกสารไดนามิก: [RAW_INGESTION_AND_DYNAMIC_DOCS.md](../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md)
- ระบบออกแบบ UI และโทเค็น: [DESIGN_SYSTEM.md](../design-system/DESIGN_SYSTEM.md)
- มาสคอตเจ้ากบและสถาปัตยกรรม AI Tutor: [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md)
- แผนผังฮาร์ดแวร์จากวิชา Sensor Network: [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md)

---

## 1. Executive Tech Stack Matrix (ธันวาคม 2026)

| Layer | Recommended Choice | Verified Dec 2026 Version | Why Best | Rejected Alternatives & Trade-offs | Source URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Web Meta-Framework** | **Next.js (App Router)** | `16.5.0` (ออกต้น ธ.ค. 2026) | ใช้ Turbopack เป็นค่าเริ่มต้น, มี `'use cache'` Cache Components และ `proxy.ts`, รองรับ RSC + BFF Route Handlers สำหรับซ่อน Gemini API Key, ผสาน Fumadocs v16 ได้แนบสนิท | **TanStack Start v1**: type-safe สูงและอิสระจากโฮสต์ แต่ขาดตัวเชื่อม native กับ Fumadocs v16 / **Astro + React 19**: เหมาะกับเว็บคอนเทนต์นิ่ง แต่ Island boundary เพิ่มแรงเสียดทานเมื่อต้องแชร์ state ระหว่าง Editor + Circuit Sim + AI Tutor | [nextjs.org](https://nextjs.org/) |
| **UI Runtime** | **React** | `19.3.1` (`19.3.x`) | React Compiler ช่วยลด manual memoization, รองรับ Actions (`useActionState`), `use()` และ ref-as-prop ทำงานร่วมกับ Next.js 16 และ Fumadocs v16 ได้เต็มรูปแบบ | ไม่มีคู่แข่งอื่นใน ecosystem ที่เชื่อมต่อ Next.js 16 + Fumadocs v16 + CodeMirror 6 ได้ครบเท่า | [react.dev](https://react.dev/) |
| **Language & Runtime** | **TypeScript + Node.js LTS** | TypeScript `7.0+` (GA ก.ค. 2026, `7.1` beta ต.ค. 2026) + Node.js `26 LTS` ("Lithium", Active LTS ต.ค. 2026) | TypeScript 7.0+ เขียนใหม่เป็น Native Go Compiler เร็วขึ้นหลายเท่าใน Monorepo; Node.js 26 LTS รองรับ `@google/genai` (≥ 22) และ `pnpm` ยุคใหม่ระยะยาวถึง เม.ย. 2029 | **TypeScript 5.x/6.0**: 6.0 เป็นเพียงรุ่นสะพานเพื่อย้ายสู่ native compiler; **Node.js 24 LTS**: เข้าช่วง Maintenance แล้ว (ต.ค. 2026) | [nodejs.org](https://nodejs.org/) |
| **Styling System** | **Tailwind CSS** | `v4.3.x` | เครื่องยนต์ Rust ความเร็วสูง, ตั้งค่าแบบ CSS-first ผ่าน `@theme` จาก `packages/design-tokens`, รองรับ Container Queries สำหรับ Layout 3-pane ที่ปรับระดับหน้าจอได้ | **Tailwind v3**: พึ่งพา `tailwind.config.js` แบบเดิมและช้ากว่า; **CSS Modules ล้วน**: ขาดความคล่องตัวในการแมป design tokens ข้ามแพ็กเกจ | [tailwindcss.com](https://tailwindcss.com/) |
| **Monorepo & Package Manager** | **pnpm + Turborepo** | `pnpm 12` (ส.ค. 2026) + `Turborepo 2.11.13` | `pnpm 12` เขียนแกนหลักด้วย Rust เร็วขึ้นสูงสุด 90% พร้อมค่าความปลอดภัย `minimumReleaseAge` 24 ชม. จาก v11; Turborepo 2.11 จัดการ affected task graph และ cache ข้ามแพ็กเกจได้แม่นยำ | **npm / yarn**: จัดการ workspace symlink และความเร็วแพ็กเกจขนาดใหญ่ได้ด้อยกว่า; **Nx**: ตั้งค่าหนักเกินความจำเป็นของโปรเจกต์การศึกษา | [pnpm.io](https://pnpm.io/) / [turborepo.dev](https://turborepo.dev/) |
| **Linter & Formatter** | **Biome** | `2.6.10` (`2.x` line) | รวม Linter + Formatter ในตัวเดียวด้วย Rust, รุ่น 2.x รองรับ type-aware linting, multi-file analysis และ GritQL plugins สำหรับตรวจกฎ `/unslop` และห้าม LaTeX | **ESLint + Prettier**: ช้ากว่ามากใน Monorepo และต้องดูแลปลั๊กอินซ้ำซ้อนหลายตัว | [biomejs.dev](https://biomejs.dev/) |
| **Schema Validation** | **Zod** | `4.6.7` (`v4.x`) | parse string เร็วขึ้นสูงสุด 14×, ลด TS type instantiation ราว 100×, มี `zod/mini` และ `.toJSONSchema()` สำหรับส่ง schema ให้ Gemini Structured Outputs และ Fumadocs | **Valibot**: bundle client เล็กมาก แต่ขาดความเข้ากันได้ทันทีกับ Fumadocs/Content Collections และไม่มี ecosystem `.toJSONSchema()` ที่สมบูรณ์เท่า Zod v4 | [fumadocs.dev](https://fumadocs.dev/) |
| **Testing & QA** | **Vitest + Playwright** | Vitest `5.1.2` + Playwright `1.65.x` | Vitest 5 รัน unit/schema/HAL simulation tests เร็วมาก; Playwright 1.65 รองรับ E2E หลายเบราว์เซอร์, responsive checks และ WebMCP testing | **Jest**: ช้าและมีปัญหา ESM/TS7 interoperability; **Cypress**: หนักกว่าและจำกัดการทดสอบ multi-tab / Web Serial mock | [turborepo.dev](https://turborepo.dev/) |
| **Persistence (Local-first + Sync)** | **Dexie.js + (Optional) Drizzle ORM + Turso** | Dexie `4.4.7` + Drizzle ORM `1.0.0-rc.x` + `@libsql/client` | ผู้เรียนเริ่มใช้งานได้ทันทีโดยไม่ต้องล็อกอินผ่าน IndexedDB (Dexie 4) เก็บโค้ด, ความคืบหน้า, การ์ดสะสม และ Audio Cache; หากต้องการซิงก์หลายอุปกรณ์จึงเปิดใช้ Turso (libSQL) แบบ database-per-user ผ่าน Drizzle v1 | **Supabase Postgres เป็นค่าเริ่มต้น**: บังคับตั้งค่า Auth/RLS หนักเกินไปสำหรับโหมดเรียนทันทีแบบไร้รอยต่อ (แต่ Drizzle ทำให้ย้ายไป Postgres ภายหลังได้ง่าย) | [drizzle.team](https://drizzle.team/) / [turso.tech](https://turso.tech/) |
| **Code Editor** | **CodeMirror 6** | `codemirror 6.0.2` + `@codemirror/*` | ขนาดเล็กมาก (50–150 KB gzipped), รองรับทัชสกรีนและคีย์บอร์ดมือถือเต็มรูปแบบ, ใช้ DOM text shaping ของเบราว์เซอร์จึงพิมพ์คอมเมนต์/สตริงภาษาไทยที่มีสระซ้อนและวรรณยุกต์ได้แม่นยำ | **Monaco Editor**: หนัก 1–5+ MB, ไม่รองรับมือถืออย่างเป็นทางการ, และมักเกิดบั๊กตำแหน่งเคอร์เซอร์บนอักขระผสมภาษาไทย | [codemirror.net](https://codemirror.net/) |
| **C/C++ Execution & Visualizer** | **Hybrid: Custom TS AST Tracer (Tier A) + `@yowasp/clang` WASI Worker (Tier B)** | Custom Tracer + Clang/LLVM WASI (~23 MB compressed) | Tier A เปิดทำงานทันที 0 ms ขนาด < 200 KB ให้ภาพจำลอง Stack/Heap/Pointer ทีละบรรทัด; Tier B โหลดแบบ lazy + cache สำหรับ C++17/20 เต็มรูปแบบ ปลอดภัยใน Web Worker (`worker.terminate()`) ต้นทุนเซิร์ฟเวอร์ 0 USD | **Judge0 / Piston บนเซิร์ฟเวอร์**: เสียค่าเซิร์ฟเวอร์และ latency เครือข่าย; **`clangd` WASM**: หนัก 20–40 MB raw + 128 MB heap และบังคับ COOP/COEP headers; **JSCPP**: ช้าและไม่รองรับ C++ สมัยใหม่ | [github.com/wokwi/avr8js](https://github.com/wokwi/avr8js) |
| **ESP32 / Arduino Circuit Sim** | **Hybrid: `@wokwi/elements` + Virtual ESP32 HAL (WASM/Worker) + `diagram.json` Export + `esptool-js`** | `@wokwi/elements 1.9.2` (MIT) + `esptool-js 0.7.0` | ภาพบอร์ด/อุปกรณ์ MIT ฟรีและทำงาน offline; จำลอง Arduino-ESP32 HAL + DC Nodal Solver ใน Worker วัดกระแส/พิน/ข้อผิดพลาดได้จริง พร้อมส่งออก `diagram.json` ไป Wokwi ได้ในคลิกเดียว และแฟลชบอร์ดจริงผ่าน Web Serial | **Wokwi Embed iframe เป็นแกนหลัก**: Free tier ห้ามใช้เชิงพาณิชย์และบังคับโปรเจกต์สาธารณะ (เชิงพาณิชย์ต้องจ่าย Wokwi Pro ราว 20 EUR/ที่นั่ง/เดือน); **`avr8js 0.21.1`**: จำลองได้เฉพาะ AVR 8-bit ไม่ใช่ ESP32; **QEMU ESP32 WASM**: คอมไพล์ช้าและหนักเกินไปสำหรับฝึกหัดทีละขั้น | [github.com/wokwi/wokwi-elements](https://github.com/wokwi/wokwi-elements) / [github.com/espressif/esptool-js](https://github.com/espressif/esptool-js) |
| **AI Tutor & TTS Audio** | **`@google/genai` + Gemini 4 / 3.8 TTS + Pre-generated Audio Cache** | `@google/genai ≥ 3.5.0` (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`, `gemini-4-argon`, `gemini-decision-1`, `gemini-3.8-flash-tts`) | ใช้ SDK ล่าสุดบน `v1` Interactions API (และ `v1beta` สำหรับ Decisions API), ควบคุมต้นทุนด้วย model routing + Implicit Context Caching (≥ 4,096 tokens ลดค่า input 90–95%, เช่น `0.075 USD` เทียบ `1.50 USD`) + เสียงคำศัพท์ pre-generated ที่มี IPA override | **SDK เก่า `@google/generative-ai` และโมเดล `gemini-2.5-*`/`2.0-*`/`1.5-*`**: ถูกเลิกใช้แล้ว (deprecated); **Web Speech API อย่างเดียว**: เสียงไทยสลับอังกฤษและ IPA เพี้ยนตาม OS | [aistudio.google.com](https://aistudio.google.com/docs/interactions-overview.md) |
| **Dynamic Docs & Content Engine** | **Fumadocs v16 + Shiki** | `fumadocs-core / ui / mdx 16.19.7` | ออกแบบมาเพื่อ Next.js 16 + React 19.2+ โดยเฉพาะ สร้าง navigation tree จากไฟล์, มี Search API, Built-in Shiki, และรองรับ `llms.txt` + MCP ในตัวสำหรับ AI Agents | **Velite / Content Collections ล้วน**: ดีสำหรับการแปลงข้อมูล แต่ต้องเขียน UI Sidebar/TOC/Search เองทั้งหมด; **Expressive Code**: ซ้ำซ้อนเมื่อ Shiki transformers ใน Fumadocs ครอบคลุมแล้ว | [fumadocs.dev](https://fumadocs.dev/) |

---

## 2. แพ็กเกจหลักใน Monorepo ที่ล็อกร่วมกัน (Locked Package Topology)

เพื่อให้ทุกทีมออกแบบสถาปัตยกรรมและ Design System สอดคล้องกัน 100% โครงสร้างแพ็กเกจหลักใน `computer-programming/` ถูกกำหนดดังนี้ (รายละเอียดผังโฟลเดอร์ฉบับเต็มดูที่ [REPO_ARCHITECTURE.md](../architecture/REPO_ARCHITECTURE.md)):

- `apps/web`: แอปหลัก Next.js `16.5.0` + React `19.3.1` + Tailwind CSS `v4.3.x` + Fumadocs `v16` (รวม Learning Studio, `/docs` Portal และ Server BFF Routes `/api/ai/*`)
- `packages/curriculum-schema`: โครงสร้างข้อมูลและตัวตรวจความถูกต้องกลางด้วย Zod `4.6.7` + TypeScript `7.0+`
- `packages/code-runner`: เครื่องมือรันและแกะรอยโค้ด C/C++ ใน Web Worker (Tier A AST Tracer + Tier B `@yowasp/clang` WASI)
- `packages/circuit-sim`: ส่วนจำลองวงจร IoT (`@wokwi/elements 1.9.2` + Virtual Arduino-ESP32 HAL + DC Nodal Solver + Wokwi `diagram.json` Exporter + `esptool-js 0.7.0` Web Serial Bridge)
- `packages/mascot-jaokob`: คลังแอนิเมชัน สถานะอารมณ์ และคอมโพเนนต์ UI ของมาสคอตเจ้ากบ (แยกส่วนจากตัวเกม `jao-kob` อย่างสมบูรณ์)
- `packages/design-tokens`: แหล่งความจริงเดียว (`tokens.json`) สำหรับส่งออก CSS custom properties และ Tailwind v4 `@theme`
- `packages/ai-tutor`: ตัวจัดการ `@google/genai ≥ 3.5.0` (BFF client, prompt layering, context caching, tool definitions, decision rubric grading, audio cache + Dexie/Drizzle adapters)

---

## 3. Architectural Decision Records (ADR-001 ถึง ADR-006)

### ADR-001: Web Framework, Monorepo, Tooling & Persistence (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** แพลตฟอร์มต้องรองรับสองบุคลิกในแอปเดียว: (1) หน้าบทเรียนและ `/docs` ที่โหลดเร็วและค้นหาได้แบบ Static/RSC และ (2) พื้นที่ฝึกปฏิบัติแบบ 3-pane (CodeMirror 6 + Memory/Circuit Visualizer + มาสคอต AI เจ้ากบ) ที่ต้องทำงานลื่นไหลบนเดสก์ท็อป แท็บเล็ต และมือถือ โดยผู้เรียนต้องเริ่มเรียนได้ทันทีโดยไม่ต้องสมัครสมาชิกก่อน
- **Decision:**
  1. เลือก **Next.js `16.5.0`** + **React `19.3.1`** + **TypeScript `7.0+`** (รันบน **Node.js `26 LTS`**) เป็นแกนหลักของ `apps/web` ใช้ Turbopack, `'use cache'` และ Route Handlers สำหรับซ่อน API Key ของ Google AI Studio
  2. ใช้ **pnpm `12`** + **Turborepo `2.11.13`** + **Biome `2.6.10`** + **Tailwind CSS `v4.3.x`** + **Zod `4.6.7`** + **Vitest `5.1.2`** + **Playwright `1.65.x`**
  3. ใช้สถาปัตยกรรม **Local-First Progressive Persistence**: เริ่มต้นด้วย **Dexie.js `4.4.7`** (IndexedDB) + `localStorage` เพื่อบันทึกโค้ด, ความก้าวหน้า, การ์ดสะสม และไฟล์เสียงคำศัพท์แบบออฟไลน์โดยไม่ต้องล็อกอิน และเสริมด้วย **Drizzle ORM `1.0.0-rc.x` + Turso (libSQL)** เป็นทางเลือกเสริมสำหรับการซิงก์ข้อมูลข้ามอุปกรณ์แบบ database-per-user ที่เบาและรันบน Edge ได้
- **Consequences & Trade-offs:**
  - *ข้อดี:* ปลอดภัยต่อ API Key, TypeScript 7 Native Go Compiler ทำให้ type-check ทั้ง Monorepo รวดเร็ว, นักศึกษาเปิดเว็บแล้วเขียนโค้ดได้ทันที (zero-friction), และ Biome 2.x ตรวจทั้งโค้ดและกฎคุณภาพเอกสารได้ในคำสั่งเดียว
  - *ข้อควรระวัง:* Next.js 16 เปลี่ยน `middleware.ts` เป็น `proxy.ts` และบังคับ ESM ชัดเจน รวมถึง `@google/genai ≥ 3.0.0` และ `pnpm ≥ 11` ต้องการ Node.js ≥ 22 จึงต้องล็อก `.nvmrc` / `engines` ที่ Node `26 LTS`

---

### ADR-002: In-Browser C/C++ Compiler, Execution & Code Editor (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** ผู้เรียนระดับ Zero-to-Professor ต้องเข้าใจสิ่งที่เกิดขึ้นจริงในหน่วยความจำ (Stack frames, Heap, Pointer addresses, Bitwise, Register) ไม่ใช่แค่เห็นข้อความ `stdout` ในขณะเดียวกันต้องสามารถรัน C++17/20 มาตรฐานได้โดยไม่พึ่งเซิร์ฟเวอร์ที่มีค่าใช้จ่ายสูง และต้องพิมพ์คอมเมนต์ภาษาไทยใน Editor ได้ลื่นทั้งบนคอมพิวเตอร์และมือถือ
- **Decision:**
  1. **Execution Engine แบบ 3 ระดับ (Hybrid Client-First):**
     - **Tier A — Deterministic C/C++ Pedagogical Tracer (ค่าเริ่มต้น, < 200 KB):** ตัวแปลภาษา/รันไทม์แบบ AST/Bytecode ใน TypeScript ภายใน Web Worker (`packages/code-runner`) สำหรับสอนแนวคิดหลัก C/C++ และ Virtual GPIO ให้ข้อมูล Snapshot ทุกขั้นตอน (`step`, `line`, `stack`, `heap`, `registers`, `stdout`) ที่ความเร็ว 0 ms startup พร้อมตัดลูปอนันต์ได้ทันทีด้วย `worker.terminate()`
     - **Tier B — Full Clang/LLVM WASI (`@yowasp/clang`, Lazy-loaded ~23 MB compressed / ~100 MB raw assets):** โหลดเฉพาะเมื่อผู้เรียนกดเข้าโหมด Full C++17/20 / STL หรือคอมไพล์เชื่อมกับ Virtual ESP32 HAL เต็มรูปแบบ แล้วแคชไฟล์ `.wasm` และ sysroot ไว้ใน Browser Cache Storage / IndexedDB เพื่อใช้ซ้ำแบบออฟไลน์
     - **Tier C — Optional Remote Sandbox (Judge0 / Docker+nsjail):** ไม่เปิดใช้ใน MVP เพื่อคงต้นทุนเซิร์ฟเวอร์เป็น `0 USD` แต่แยก interface ไว้เผื่อในอนาคตสำหรับอุปกรณ์ที่ RAM ต่ำมากหรือการทดสอบเฉพาะทาง
  2. **Code Editor — เลือก CodeMirror `6.0.2` (`@codemirror/*`):**
     - แทนที่ **Monaco Editor** ด้วยเหตุผล 4 ประการ: (1) ขนาดเล็กกว่า 10–30 เท่า (~50–150 KB เทียบกับ 1–5+ MB), (2) รองรับมือถือและ Virtual Keyboard เต็มรูปแบบ (Monaco ไม่รองรับมือถืออย่างเป็นทางการ), (3) ใช้ DOM text measurement ของเบราว์เซอร์ ทำให้การลบ/เลื่อนเคอร์เซอร์บนอักขระผสมภาษาไทย (สระบน-ล่าง, วรรณยุกต์) ไม่เพี้ยนเหมือน UTF-16 column mapping ใน Monaco, และ (4) มี `@codemirror/lint` + gutter decorations สำหรับแสดงตัวชี้ step-by-step และ diagnostic ได้ตรงจุด
  3. **ปฏิเสธ `clangd` WASM ในเบราว์เซอร์:** แม้ `clangd` WASM ให้ LSP เต็มรูปแบบ แต่มีขนาด 20–40 MB (raw) / 8–15 MB (Brotli), กิน heap 128 MB+ และต้องเปิด HTTP headers `COOP: same-origin` + `COEP: require-corp` สำหรับ `SharedArrayBuffer` ซึ่งอาจชนกับการโหลดทรัพยากรภายนอกและทำให้มือถือค้าง จึงใช้ Lezer C++ parser ใน CodeMirror 6 ร่วมกับผลลัพธ์ diagnostic จาก Tier A/B แทน
- **Consequences & Trade-offs:**
  - *ข้อดี:* ต้นทุนประมวลผลโค้ดฝั่งเซิร์ฟเวอร์ `0 USD`, ป้องกันโค้ดอันตรายได้สมบูรณ์ด้วย Web Worker sandbox, ได้ทั้งภาพจำลองหน่วยความจำระดับละเอียดและมาตรฐาน C++ จริง
  - *ข้อควรระวัง:* Tier A ต้องเขียน test suite (Vitest) ตรวจสอบความตรงกันของ semantics กับผลลัพธ์จาก Clang (Tier B) อย่างเข้มงวดเพื่อไม่ให้เกิดพฤติกรรมต่างกันในบทเรียนพื้นฐาน

---

### ADR-003: In-Browser ESP32 / Arduino Circuit Simulation & Physical Bridge (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** แทร็กหลัก C/C++ IoT ต้องรองรับวงจรจริงจากวิชา `sensor-network` (บอร์ด `ESP32-DevKitC V4` / `NodeMCU-32S`, LED + 220 Ω/330 Ω, Button `INPUT_PULLUP`, Potentiometer 10 kΩ, MQTT/HTTP/ESP-NOW) ทั้งในเบราว์เซอร์และบนบอร์ดจริง โดยต้องปลอดความเสี่ยงด้านลิขสิทธิ์เชิงพาณิชย์และแสดงผลตอบสนองทางไฟฟ้าได้แม่นยำ
- **Decision:** ใช้สถาปัตยกรรม **Hybrid Virtual Arduino-ESP32 HAL + `@wokwi/elements` + `diagram.json` Export + Web Serial Bridge**:
  1. **Visual Components:** ใช้ **`@wokwi/elements` (`v1.9.2`, MIT License)** สำหรับ Web Components แสดง LED, ปุ่มกด, ตัวต้านทาน, บอร์ด ฯลฯ ร่วมกับ Interactive SVG Breadboard Canvas ของเราเอง (ทำงานได้ 100% offline และใช้งานเชิงพาณิชย์/การศึกษาได้ฟรีตามสัญญาอนุญาต MIT)
  2. **ปฏิเสธการฝัง Wokwi Embed iframe เป็นแกนหลักของระบบ:** จากการตรวจสอบ Terms of Service และแพ็กเกจ Wokwi ณ ธ.ค. 2026 พบว่า Free/Community tier ใช้ได้เฉพาะงานส่วนบุคคล/ไม่แสวงหาผลกำไรและโปรเจกต์สาธารณะเท่านั้น การฝังหรือใช้ในระบบเชิงพาณิชย์/ปิดซอร์สต้องใช้ **Wokwi Pro (~20 EUR/ที่นั่ง/เดือน)** หรือขอสิทธิ์ Enterprise เฉพาะ อีกทั้ง iframe ไม่เปิดให้โค้ดของเราดึงสัญญาณพิน/หน่วยความจำทีละขั้นมาเชื่อมกับมาสคอตเจ้ากบได้โดยตรง
  3. **ปฏิเสธ `avr8js` และ QEMU ESP32 WASM เป็นตัวหลัก:** `avr8js` (`0.21.1`) จำลองได้เฉพาะชิป 8-bit AVR (Arduino Uno) ไม่รองรับสถาปัตยกรรม Xtensa/RISC-V ของ ESP32; ส่วน QEMU ESP32 WASM มีความซับซ้อนในการคอมไพล์เฟิร์มแวร์เต็มรูปแบบและต้องการ `SharedArrayBuffer` ทำให้รอบแก้ไข-ทดสอบช้าเกินไปสำหรับผู้เริ่มต้น
  4. **Virtual Arduino-ESP32 HAL + DC Nodal Solver (`packages/circuit-sim`):** พัฒนา HAL จำลองฟังก์ชันหลักของ ESP32 (`pinMode` รวม `INPUT_PULLUP`, `digitalWrite`, `digitalRead`, `analogRead` 12-bit 0–4095, `ledcSetup`/`ledcWrite` PWM, `millis`, `Serial`, Mock Wi-Fi/MQTT Broker) ร่วมกับตัวคำนวณวงจร DC (กฎของโอห์ม `I = V / R`) เพื่อเตือนจริงเมื่อต่อ LED โดยไม่ใส่ตัวต้านทาน (กระแสเกิน), ใช้พินต้องห้ามขณะบูต (Strapping pins: GPIO 0, 2, 12, 15) หรือใช้ ADC2 ร่วมกับ Wi-Fi
  5. **1-Click Wokwi `diagram.json` Export & Web Serial Physical Bridge:** รองรับการส่งออกวงจรเป็น `diagram.json` มาตรฐาน Wokwi ใน 1 คลิก และรองรับการเชื่อมต่อบอร์ด ESP32 จริงผ่าน **Web Serial API + `esptool-js` (`0.7.0`)** บนเบราว์เซอร์ที่รองรับ
- **Consequences & Trade-offs:**
  - *ข้อดี:* ไร้ค่าลิขสิทธิ์, ทำงานออฟไลน์ได้, เชื่อม Telemetry จากขาสัญญาณเข้ากับเจ้ากบได้ทันที, และนักศึกษาที่ซื้อบอร์ดจริงสามารถสลับจากโหมดจำลองไปแฟลชบอร์ดจริงผ่าน USB ได้เลย
  - *ข้อควรระวัง:* Web Serial API (`navigator.serial`) รองรับเฉพาะ **Chrome / Edge / Opera บนเดสก์ท็อป และ Chrome บน Android** เท่านั้น ไม่รองรับ **Safari (macOS/iOS) และ Firefox** จึงต้องตรวจจับความสามารถ (`'serial' in navigator`) และแสดงข้อความแนะนำเบราว์เซอร์อย่างสุภาพ

---

### ADR-004: Google AI Studio / Gemini API & Pronunciation Audio Architecture (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** ระบบต้องการ AI Tutor "เจ้ากบ" ที่สนทนาโต้ตอบไว ป้องกันการออกนอกเรื่อง (Anti-tangent) อ่านโค้ด+สถานะวงจรของผู้เรียนได้ ให้คะแนนโหมด Professor Defense อย่างเที่ยงตรง และออกเสียงคำศัพท์เทคนิคไทย-อังกฤษพร้อม IPA ได้ถูกต้อง ภายใต้การควบคุมงบประมาณ API อย่างรัดกุม
- **Decision:**
  1. **SDK & API Contract:** ใช้ **`@google/genai` ≥ 3.5.0** บนฝั่งเซิร์ฟเวอร์เท่านั้น (Next.js BFF Route Handlers; ห้ามส่ง API Key ไปยังเบราว์เซอร์เด็ดขาด) โดยอิง `v1` Interactions API เป็นหลัก และระบุ `apiVersion: "v1beta"` เฉพาะจุดที่เรียกใช้ `gemini-decision-1`
  2. **Model Routing ตามภารกิจ (ห้ามใช้โมเดล `gemini-2.5-*`, `2.0-*`, `1.5-*` และ SDK `@google/generative-ai` ที่ถูกยกเลิกแล้ว):**
     - *Fast Utility / Hint Classifier / Anti-Tangent Gate:* **`gemini-3.5-flash-lite`** (Input ~0.10–0.30 USD / 1M tokens, Output ~0.40–2.50 USD / 1M tokens)
     - *Primary JaoKob Socratic Tutor (Streaming + Function Calling):* **`gemini-4-hydrogen`** (1M context; Input 1.50 USD / 1M tokens, Output 7.50 USD / 1M tokens)
     - *Deep Debugging & Complex C++ Architecture:* **`gemini-4-argon`** (Input 4.00 USD / 1M tokens, Output 20.00 USD / 1M tokens — จำกัด thinking budget เพราะ thinking tokens คิดราคาเท่า output rate)
     - *Professor Defense / Feynman Rubric Grader:* **`gemini-decision-1`** (`v1beta` `ai.decisions.create`, 0 output tokens, คืนค่าความน่าจะเป็นแบบ calibrated สำหรับ `noul` / `choice` / `score`)
  3. **Context Caching & Structured Outputs:** ออกแบบ Prompt ส่วนกลาง (Core Persona + C++ Track Rules + Lexicon Summary) ให้มี prefix คงที่เกิน **4,096 tokens** เพื่อรับประโยชน์จาก **Implicit Context Caching** อัตโนมัติบน Gemini 4 (ประหยัดค่า Input ได้สูงสุด **90–95%** เช่น Cached Input `0.075 USD` เทียบ Input ปกติ `1.50 USD` ต่อ 1M tokens บน `gemini-4-hydrogen` โดยไม่เสียค่า storage รายชั่วโมง) และใช้ `zod/v4` `.toJSONSchema()` ร่วมกับ Function Calling (`read_active_code`, `get_compiler_diagnostics`, `read_circuit_pin_state`, `get_lesson_lexicon_entry`, `record_hint_tier`)
  4. **Pronunciation & IPA Audio 3-Tier Hybrid:**
     - *Tier 1 (Default — ต้นทุนรันไทม์ 0 USD, 0 ms latency):* สร้างไฟล์เสียงล่วงหน้า (Pre-generated Static Audio) ตอน build/ingest ด้วย **`gemini-3.8-flash-tts`** ที่รองรับ 130+ ภาษา (รวมภาษาไทย) และ **Inline IPA Overrides** (เช่น `/ˈpɔɪn.tər/`, `/ˌmʌl.tiˈmiː.di.ə/`) เก็บใน CDN/Static Assets และแคชใน IndexedDB
     - *Tier 2 (Dynamic Offline Fallback):* **Web Speech API (`window.speechSynthesis`)** เมื่อผู้เรียนพิมพ์ประโยคใหม่ขณะออฟไลน์
     - *Tier 3 (Live Voice Coaching):* เรียก **`gemini-3.8-flash-lite-tts`** ผ่าน BFF (audio output **`6.00 USD` / 1M audio tokens ถึง 31 ธ.ค. 2026 และ `12.00 USD` ตั้งแต่ 1 ม.ค. 2027**, สตรีม 24 kHz `audio/l16` หรือ `audio/wav`) เฉพาะเมื่อผู้ใช้กดฟังคำอธิบายแบบกำหนดเอง พร้อมโควตาจำกัดต่อผู้ใช้ต่อวัน
- **Consequences & Trade-offs:**
  - *ข้อดี:* ต้นทุนต่อผู้เรียนต่ำมาก, เสียงคำศัพท์เทคนิคอ่านถูกต้องตาม IPA ไม่เพี้ยนตามระบบปฏิบัติการ, และใช้ `gemini-decision-1` ประเมินคำตอบ Feynman ได้แม่นยำกว่า prompt ธรรมดา
  - *ข้อควรระวัง:* Free Tier ของ Google AI Studio ไม่เปิดเผยตาราง RPM/RPD คงที่ (ขึ้นอยู่กับแต่ละโปรเจกต์ใน AI Studio Dashboard, รีเซ็ตเที่ยงคืนเวลา Pacific Time, เกินแล้วคืน HTTP `429`) และ **Google อาจนำข้อมูล Free Tier ไปพัฒนาผลิตภัณฑ์** ดังนั้นระบบจริงสำหรับนักศึกษาหมู่มากต้องใช้ **Paid Tier** พร้อม BFF rate-limiter และ circuit-breaker ไปยังคลังคำใบ้แบบ deterministic

---

### ADR-005: Dynamic Docs & Bilingual Content Engine (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** โปรเจกต์ต้องการแหล่งความรู้เดียว (Single Source of Truth) ที่ใช้ได้ทั้ง 2 ทางพร้อมกัน: (1) มนุษย์และ AI Agents อ่าน/แก้ไฟล์ Markdown ได้ตรงๆ ใน Git และ (2) หน้าเว็บ `/docs` และบทเรียนสองภาษา (ไทย+อังกฤษ+MDX Interactive Components) แสดงผลได้ทันทีพร้อม Timeline, ADRs, Design System และ Changelog ที่มี Timestamp จริง
- **Decision:** เลือก **Fumadocs v16 (`fumadocs-core`, `fumadocs-ui`, `fumadocs-mdx` `16.19.7`) + Shiki (Built-in) + Zod v4 Frontmatter Schema** (พร้อมตัวเลือกเชื่อมต่อ `@fumadocs/content-collections` หากคอลเล็กชันบทเรียนซับซ้อนขึ้น)
- **Consequences & Trade-offs:**
  - *ข้อดี:* รองรับ Next.js 16 และ React 19.2+ เต็มตัว, สร้าง Sidebar/PageTree และระบบค้นหาให้อัตโนมัติ, มีตัวประมวลผล Shiki ความเร็วสูงแบบ zero-client-JS, และ Fumadocs 16.17+ รองรับการสร้าง `llms.txt` และเอกสารสำหรับ MCP Server ให้ AI Agents ภายนอกอ่านได้ทันที
  - *ข้อควรระวัง:* Fumadocs v16 ถอด API เก่าจาก v15.2 ออกและใช้ subpath imports (เช่น `fumadocs-core/content/github`) รวมถึงบังคับใช้งาน ESM อย่างเคร่งครัด

---

### ADR-006: AI-Agent & Harness Engineering Standards (ธันวาคม 2026)

- **Status:** Accepted
- **Context:** การใช้ AI Agents หลายตัวช่วยพัฒนาโค้ดและย่อยเอกสาร `raw/` เข้าสู่คลังความรู้มีจุดเสี่ยงหลัก 3 ข้อ: (1) Agent ประกาศว่าเสร็จก่อนทดสอบจริง, (2) Agent แก้ไฟล์ `CHANGELOG.md` ชนกันเมื่อทำงานขนาน, และ (3) ข้อมูลที่ย่อยจากเอกสารวิชาการอาจมี LaTeX หรือลิงก์เสียปะปน
- **Decision:** นำหลัก **Agent = Model + Harness** มาใช้เป็นมาตรฐานกลางของคลัง:
  1. **Guides (Pre-action Steering):** ใช้ `AGENTS.md` (และ `CLAUDE.md`) ที่รากโปรเจกต์เป็นกฎที่เครื่องอ่านได้ กำหนดขอบเขตการนำเข้า (import boundaries), คำสั่ง build/test ที่ต้องได้ exit code `0`, และตรวจสแกน `AGENTS.md` ใน CI เพื่อกัน prompt injection หรืออักขระซ่อนเร้น
  2. **Sensors (Deterministic Verification First):** สร้างสคริปต์ตรวจอัตโนมัติใน `tools/verify/` (รัน < 5 วินาทีก่อน E2E) ตรวจ: Zod schema, relative links, กฎ `/unslop`, ห้ามมีสัญลักษณ์สกุลเงินผิดบริบทหรือ LaTeX, และตรวจความสอดคล้องของ frontmatter `updated_at` กับ `git diff`
  3. **Structured Knowledge Ingestion (`raw/` → Typed KB):** ใช้ `raw/MANIFEST.sha256` + `raw/INGESTION_LEDGER.yaml` เป็นแหล่งความจริงเชิงประจักษ์ให้ Agent ทำงานบนข้อมูลที่ถูกสกัดและตรวจสอบแล้วแทนการคาดเดา
  4. **Monthly Conflict-Free Change Records:** กำหนดให้ Agent เขียนบันทึกประจำรอบลงโฟลเดอร์ปี-เดือน `docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md` พร้อมครบ 3 ฟิลด์เวลา (`timestamp`, `created_at`, `updated_at`) แล้วให้สคริปต์รวมเป็น `CHANGELOG.md` อัตโนมัติ (รายละเอียดใน [RAW_INGESTION_AND_DYNAMIC_DOCS.md](../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md))
- **Consequences & Trade-offs:**
  - *ข้อดี:* ลด hallucination และการส่งงานที่ไม่ผ่านเกณฑ์ได้อย่างเป็นระบบ, Agent หลายตัวทำงานขนานได้โดยไม่เกิด merge conflict บนไฟล์รวม

---

## 4. Concrete Dependency, Quota & Licensing Risk Table

| Component / Dependency | Concrete Constraint / Quota / License (Dec 2026) | Impact & Risk Level | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Wokwi Embed / Club / CLI** | Free Tier จำกัดเฉพาะงานส่วนบุคคล/ไม่แสวงหาผลกำไรและโปรเจกต์สาธารณะ; เชิงพาณิชย์/ส่วนตัวต้องใช้ **Wokwi Pro (~20 EUR/ที่นั่ง/เดือน)** หรือ Enterprise iframe license; CLI ใช้ CI minutes จำกัด | **HIGH** (เสี่ยงผิด ToS หากนำไปใช้งานเชิงพาณิชย์หรือจำกัดสิทธิ์) | ใช้ **`@wokwi/elements` (MIT License)** + **Virtual Arduino-ESP32 HAL** ของเราเองเป็นแกนหลัก และให้เพียงปุ่มส่งออก `diagram.json` เพื่อให้ผู้ใช้เปิดบน Wokwi เอง |
| **`@yowasp/clang` (Clang/LLVM WASI)** | ขนาดไฟล์บีบอัด ~**23 MB** (raw payload/sysroot ~**100 MB**) | **MEDIUM** (ทำให้หน้าเว็บโหลดช้าหากโหลดทันทีตั้งแต่เปิดหน้าแรก และกินเน็ตมือถือ) | แยกเป็น **Tier B Lazy-loaded**; ใช้ Tier A TS Tracer (< 200 KB) เป็นค่าเริ่มต้น และแคช Tier B ลง Browser Cache Storage / IndexedDB หลังผู้ใช้กดโหลดครั้งเดียว |
| **`clangd` WASM** | ขนาด **20–40 MB** raw (**8–15 MB** Brotli), ต้องการ heap **128 MB+** และบังคับ HTTP `COOP/COEP` headers (`SharedArrayBuffer`) | **HIGH** (ทำลายประสบการณ์มือถือและชนกับการฝัง iframe/OAuth ภายนอก) | **ไม่นำมาใช้** ในเบราว์เซอร์; ใช้ CodeMirror 6 + Lezer parser + diagnostics จาก Tier A/B แทน |
| **Web Serial API (`esptool-js 0.7.0`)** | ใช้งานได้เฉพาะ **Chrome / Edge / Opera (Desktop) และ Chrome (Android)**; **ไม่รองรับ Safari (macOS/iOS) และ Firefox** | **MEDIUM** (ผู้เรียนที่ใช้ Mac Safari / iPad / Firefox จะแฟลชบอร์ดจริงผ่านเว็บไม่ได้) | ใช้ `'serial' in navigator` ตรวจจับเบราว์เซอร์ แสดงป้ายสถานะชัดเจน และให้ Virtual ESP32 Simulator ทำงานครบทุกฟีเจอร์แทนได้ 100% |
| **Google AI Studio Free Tier & Quotas** | ไม่มีตาราง RPM/RPD คงที่ (บังคับต่อโปรเจกต์ใน Dashboard, รีเซ็ต 00:00 PT, เกินคืน HTTP `429`) และ **Free Tier อาจถูกใช้เทรน/ปรับปรุงผลิตภัณฑ์**; Thinking tokens คิดราคาเต็มเท่า Output | **HIGH** (ข้อมูลผู้เรียนไม่เป็นส่วนตัวบน Free Tier และเสี่ยงโควตาหมดกลางคาบเรียน) | ใช้ **Paid Tier** ผ่าน BFF (`/api/ai/*`), เปิด **Implicit Caching** (≥ 4,096 tokens), จำกัด Thinking budget, กำหนด Rate Limit ต่อ session และเตรียม Deterministic Hint Fallback เมื่อ `429` |
| **Gemini 3.8 Flash TTS / Flash-Lite TTS** | `gemini-3.8-flash-tts` คิดค่า audio output **9.00–18.00 USD / 1M audio tokens**; ส่วน `gemini-3.8-flash-lite-tts` คิดค่า audio output **6.00 USD / 1M audio tokens** (ถึง 31 ธ.ค. 2026; **12.00 USD** ตั้งแต่ 1 ม.ค. 2027); Streaming ส่งกลับเป็น `audio/l16` 24 kHz mono (~48 KB/วินาที) ต้องทำ jitter buffer 100–200 ms | **MEDIUM** (ค่าใช้จ่ายพุ่งหากสร้างเสียงคำเดิมซ้ำๆ ทุกครั้งที่ผู้ใช้กดฟัง) | สร้างไฟล์เสียงคำศัพท์ทั้งหมด **ล่วงหน้าตอน build/ingest (Pre-generated Static Cache)** ด้วย `gemini-3.8-flash-tts` + แคชใน IndexedDB และใช้ `gemini-3.8-flash-lite-tts` เฉพาะจุดที่ต้องสร้างเสียงสด โดยมี Web Speech API เป็นตัวสำรอง |
| **Deprecated Gemini Models & SDK** | `@google/generative-ai` และโมเดล `gemini-2.5-*`, `2.0-*`, `1.5-*` ถูกยกเลิก/auto-route แล้ว; `@google/genai ≥ 3.0.0` บังคับ **Node.js ≥ 22** | **HIGH** (โค้ดพังหรือเรียกใช้งานคุณสมบัติใหม่ไม่ได้) | ล็อก `@google/genai ≥ 3.5.0` และ Node `26 LTS` ใน `package.json`, `turbo.json` และกฎของ CI |
| **`pnpm 11/12` Supply Chain & ESM** | ค่าเริ่มต้น `minimumReleaseAge` 24 ชั่วโมง (ตั้งแต่ v11) และเลิกใช้โหมด CJS เก่า | **LOW** (แพ็กเกจที่เพิ่งออกไม่ถึง 24 ชม. จะติดตั้งไม่ผ่านชั่วคราว) | คงค่า `minimumReleaseAge` ไว้เพื่อความปลอดภัยจาก supply-chain attack และระบุข้อยกเว้นเฉพาะแพ็กเกจภายในเมื่อจำเป็น |
