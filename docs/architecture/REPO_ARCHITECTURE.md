---
title: "สถาปัตยกรรมโครงสร้าง Monorepo และโมเดลข้อมูลการเรียนรู้แบบ Zero-to-Professor"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T03:35:07+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "0.2.0"
status: "draft"
owner: "repo-architect"
sources:
  - "jao-kob/AGENTS.md"
  - "jao-kob/docs/README.md"
  - "jao-kob/specs/README.md"
  - "senior-subject/sensor-network/raw/SOURCES.md"
  - "senior-subject/sensor-network/raw/MANIFEST.sha256"
  - "docs/research/tech-stack-dec-2026.md"
  - "docs/design-system/DESIGN_SYSTEM.md"
  - "docs/integration/jaokob-mascot-and-ai.md"
  - "docs/integration/sensor-network-hardware-map.md"
---

# สถาปัตยกรรมโครงสร้าง Monorepo และโมเดลข้อมูลการเรียนรู้แบบ Zero-to-Professor

เอกสารนี้กำหนดโครงสร้างระดับรากของคลังข้อมูล `computer-programming/` เพื่อรวมการสอนเขียนโปรแกรมเชิงลึก (เริ่มจาก **C/C++ สำหรับระบบ IoT**) ตัวรันและแกะรอยหน่วยความจำในเบราว์เซอร์ ซิมูเลเตอร์วงจร ESP32 มาสคอต AI "เจ้ากบ" และระบบเอกสารอัตโนมัติให้อยู่ในสถาปัตยกรรมเดียวที่ขยายต่อได้เป็น 10+ ภาษา โดยไม่ต้องรื้อโค้ดแอปพลิเคชันหลัก

เอกสารคู่ขนานที่เชื่อมโยงกันในชุดสถาปัตยกรรมนี้:
- สแต็กเทคโนโลยีและข้อตัดสินใจ ADR: [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md)
- ระบบออกแบบ UI และโทเคน `/unslop`: [DESIGN_SYSTEM.md](../design-system/DESIGN_SYSTEM.md)
- มาสคอตเจ้ากบและติวเตอร์ Google AI Studio: [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md)
- แผนที่วงจรฮาร์ดแวร์จากคลัง `sensor-network`: [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md)
- ท่อส่งนำเข้าไฟล์ดิบ `raw/` และเอกสารไดนามิก: [RAW_INGESTION_AND_DYNAMIC_DOCS.md](./RAW_INGESTION_AND_DYNAMIC_DOCS.md)

---

## 1. หลักการออกแบบสถาปัตยกรรม (Core Architectural Principles)

1. **สืบทอดวินัยวิศวกรรมจาก `jao-kob` และ `sensor-network`:**
   - นำระบบลำดับชั้นเอกสาร 4 ระดับ (Tier 1–4), กฎเขตแดนของโมดูล (Dependency Boundaries), และ Traceability Matrix จาก `jao-kob/AGENTS.md` และ `jao-kob/docs/README.md` มาปรับใช้ร่วมกับ Node.js `26 LTS`, TypeScript `7.0+` และ Monorepo (`pnpm 12` + `Turborepo 2.11.13`)
   - นำระบบหลักฐาน `E1–E4` และลายนิ้วมือ `MANIFEST.sha256` จาก `senior-subject/sensor-network/` มาเป็นกฎตรวจสอบข้อเท็จจริงก่อนเผยแพร่บทเรียน
2. **แยกส่วนแกนประมวลผลออกจากส่วนแสดงผล (Core Purity & Package Isolation):**
   - แพ็กเกจแกนหลัก (`curriculum-schema`, `code-runner`, `circuit-sim`, `design-tokens`, `ai-tutor`) ต้องทำงานเป็น Pure TypeScript Modules ที่ทดสอบด้วย Vitest `5.1.2` ได้โดยไม่ต้องเปิดเบราว์เซอร์
   - ความลับฝั่งเซิร์ฟเวอร์ (`GEMINI_API_KEY`) ถูกกักเก็บไว้เฉพาะใน Server Route Handlers (`apps/web/app/api/ai/`) และ `packages/ai-tutor/src/server/` เท่านั้น ห้ามรั่วไหลสู่แพ็กเกจฝั่ง Client เด็ดขาด
3. **ขับเคลื่อนเนื้อหาด้วยข้อมูลและสคีมา (Content-Driven, Schema-Validated):**
   - บทเรียน ศัพท์เทคนิค IPA ประวัติศาสตร์ภาษา การ์ดสะสม และวงจร `diagram.json` ทั้งหมดอาศัยอยู่ใน `content/languages/` และผ่านการตรวจด้วย Zod `4.6.7` + JSON Schema Draft 2020-12 (`specs/schemas/`) ทำให้การเพิ่มภาษาใหม่ทำได้ผ่านการเพิ่มไฟล์ข้อมูล ไม่ใช่การแก้โค้ด React

---

## 2. โครงสร้างโฟลเดอร์ Monorepo ฉบับสมบูรณ์ (`computer-programming/`)

ผังด้านล่างแสดงโครงสร้างทั้งหมดของ `computer-programming/` พร้อมบทบาท ขอบเขตการแก้ไข และทิศทางการพึ่งพาของแต่ละไดเรกทอรี:

```text
computer-programming/
├── AGENTS.md                           # กติกาสูงสุดของคลังสำหรับมนุษย์และ AI Agent ทุกตัว (Tier 1 Entry)
├── CLAUDE.md                           # ทางเข้าสำหรับ Claude Code ชี้กลับมาที่ AGENTS.md (ไม่สร้างกติกาซ้ำซ้อน)
├── CHANGELOG.md                        # สรุปรายการเปลี่ยนแปลงระดับ Release (สร้างอัตโนมัติจาก docs/changelog/YYYY-MM/)
├── package.json                        # Root scripts (build, dev, verify:all, tokens:build, docs:sync, ingest)
├── pnpm-workspace.yaml                 # ประกาศ workspace: apps/*, packages/*, tools/*
├── turbo.json                          # Task graph และ cache pipeline ของ Turborepo 2.11.13
├── biome.json                          # กฎ Linter/Formatter และ GritQL rules สำหรับ Biome 2.6.10 (/unslop + zero-LaTeX)
├── tsconfig.base.json                  # TypeScript 7.0+ strict compiler config ร่วมกันทั้ง Monorepo
├── .nvmrc                              # ล็อกเวอร์ชัน Node.js 26 LTS (26)
│
├── .agents/                            # คู่มือปฏิบัติการเฉพาะคลังสำหรับ Coding & Ingestion Agents
│   ├── skills/                         # Skill เฉพาะทาง (เช่น ingest-raw-source, add-language-track, verify-circuit)
│   ├── workflows/                      # ลำดับขั้นตอนมาตรฐาน (เช่น spec-driven-loop.md, hardware-lab-sync.md)
│   └── standards/                      # เช็กลิสต์วิศวกรรม (engineering-standards.md, anti-slop-rules.md)
│
├── apps/
│   └── web/                            # แอปหลัก Next.js 16.5.0 (App Router, Turbopack) + React 19.3.1
│       ├── proxy.ts                    # Request/Locale/Security header guard ตามมาตรฐาน Next.js 16 (แทน middleware.ts)
│       ├── next.config.ts              # ตั้งค่า MDX, Fumadocs v16 และ Asset headers
│       ├── source.config.ts            # นิยาม Fumadocs MDX collections สำหรับ /docs และ /learn
│       ├── app/
│       │   ├── (studio)/               # หน้า Learning Studio 3-Pane (Desktop/Tablet/Mobile ตาม DESIGN_SYSTEM.md)
│       │   │   ├── learn/[lang]/[track]/[lesson]/page.tsx
│       │   │   └── cards/page.tsx      # คลังการ์ดสะสม IC-Datasheet Spec Cards + Spaced Repetition
│       │   ├── docs/[[...slug]]/page.tsx   # พอร์ทัลเอกสารไดนามิกบน Fumadocs v16 (Design System, ADRs, Changelog)
│       │   ├── llms.txt/route.ts       # ดัชนีเอกสารสำหรับ AI Agent ภายนอก (Fumadocs built-in)
│       │   └── api/
│       │       └── ai/                 # Server-side BFF Routes (ซ่อน GEMINI_API_KEY, Rate Limit, SSE)
│       │           ├── tutor/route.ts      # Socratic Chat + Tool Calling (gemini-4-hydrogen / 3.5-flash-lite)
│       │           ├── defense/route.ts    # Professor Defense & Rubric Grading (gemini-4-argon + gemini-decision-1)
│       │           ├── tts/route.ts        # Pre-generated cache lookup + gemini-3.8-flash-tts fallback
│       │           └── live-token/route.ts # ออก Ephemeral Token ชั่วคราวสำหรับ gemini-3.8-live (v1beta)
│       ├── components/                 # UI Components เฉพาะแอป (CodeMirror 6 wrapper, Layout panes, Navigation)
│       └── lib/                        # Dexie.js 4.4.7 client store + optional Drizzle/Turso sync adapter
│
├── packages/                           # แพ็กเกจโมดูลอิสระที่แชร์ข้ามแอปและเครื่องมือ CLI
│   ├── curriculum-schema/              # สคีมา Zod 4.6.7 (Language, Track, Module, Lesson, Lexicon, Card, Rubric)
│   │   └── src/                        # รวมตัวแปลง .toJSONSchema() เพื่อซิงก์เข้า specs/schemas/
│   ├── code-runner/                    # ระบบรันและแกะรอยโค้ดฝั่ง Client ใน Web Worker
│   │   ├── src/core/                   # Interface กลาง LanguageRunnerPort (รองรับหลายภาษาในอนาคต)
│   │   ├── src/cpp-tracer/             # Tier A: TS AST/Bytecode Tracer (< 200 KB) เก็บ Stack/Heap/Registers ทีละขั้น
│   │   ├── src/cpp-wasi/               # Tier B: @yowasp/clang WASI Worker (Lazy-loaded + Cache Storage)
│   │   └── src/remote-adapter/         # Tier C: Interface สำรองสำหรับ Remote Sandbox (ปิดไว้ใน MVP)
│   ├── circuit-sim/                    # ระบบจำลองวงจร ESP32 และเชื่อมบอร์ดจริง
│   │   ├── src/hal/                    # Virtual Arduino-ESP32 HAL (GPIO, INPUT_PULLUP, ADC1/ADC2 guard, ledcWrite, millis)
│   │   ├── src/solver/                 # DC Nodal Solver คำนวณแรงดัน/กระแส (I = V ÷ R) และตรวจวงจรอันตราย
│   │   ├── src/elements/               # ตัวครอบ @wokwi/elements 1.9.2 (MIT) + Interactive SVG Breadboard Canvas
│   │   ├── src/export/                 # ตัวสร้าง Wokwi diagram.json 1 คลิก + แพ็กเกจ ZIP (.ino + secrets.example.h)
│   │   └── src/serial-bridge/          # Web Serial API (navigator.serial) + esptool-js 0.7.0 สำหรับ NodeMCU-32S จริง
│   ├── mascot-jaokob/                  # โมดูลมาสคอตเจ้ากบ (แยกอิสระจากคลังเกม jao-kob)
│   │   ├── assets/                     # สินทรัพย์ภาพ WebP 256×256/512×512, SVG, MP3 ที่ซิงก์แบบ Read-only + provenance-lock.json
│   │   ├── src/state-machine.ts        # Deterministic 8-state FSM (idle..professor-mode)
│   │   └── src/JaoKobTutorDock.tsx     # คอมโพเนนต์ Responsive (Side Panel / Drawer / Bottom Sheet) + --jaokob-eye-anchor
│   ├── design-tokens/                  # แหล่งความจริงเดียวของระบบสี ระยะห่าง ตัวอักษร และความเปรียบต่าง WCAG
│   │   ├── tokens.json                 # ไฟล์ต้นฉบับเพียงไฟล์เดียว (Light: Lab Notebook Paper / Dark: Oscilloscope)
│   │   └── dist/                       # ผลลัพธ์จาก tools/docs/generate-tokens.mjs (tokens.css + tokens-meta.json)
│   └── ai-tutor/                       # SDK Wrapper และตรรกะติวเตอร์ AI (@google/genai >= 3.5.0)
│       ├── src/server/                 # Interactions API client, Model Router, Ephemeral Token issuer, Rate Limiter
│       ├── src/prompts/                # Layer 1 (Core JaoKob Soul) + Layer 2 (Track Persona Loader) >= 4,096 tokens
│       ├── src/tools/                  # นิยาม 5 Tool Schemas (read_active_code, read_circuit_pin_state ฯลฯ)
│       └── src/offline/                # LocalDeterministicHintEngine + กฎความปลอดภัยวงจรกรณีไม่มีเน็ตหรือ HTTP 429
│
├── content/                            # คลังเนื้อหาหลักสูตรที่ขับเคลื่อนแพลตฟอร์ม (Pure Content + Provenance)
│   └── languages/
│       ├── _template/                  # แม่แบบมาตรฐานสำหรับเปิดภาษาหรือ Track ใหม่โดยไม่ต้องเขียนโครงสร้างเอง
│       └── c-cpp/                      # ภาษาเรือธงแรก: C และ C++
│           ├── language.yaml           # เมทาดาทาภาษา ประวัติศาสตร์ยุค 1972 และ Runner config
│           ├── history/                # บทความรากฐาน Silicon → Binary → C/C++ → ESP32 (00-origins.mdx ฯลฯ)
│           ├── lexicon/                # คลังศัพท์สองภาษา + IPA + คำอ่านไทย + รากศัพท์ + Audio Hash
│           │   ├── core-cpp.yaml
│           │   └── embedded-iot.yaml
│           ├── cards/                  # นิยามการ์ดสะสม IC-Datasheet Spec Cards (เช่น CARD-OP-BITSHIFT.yaml)
│           ├── foundations/            # แกนกลาง C/C++ (Stage 0–5: Binary, Types/Memory, Operators, Flow, Pointers)
│           └── tracks/
│               └── iot/                # สายงาน IoT อิงชุดทดลอง 3-Tier Bench และ sensor-network (LAB 1–7)
│                   ├── track.yaml      # สัญญา Track + Layer 2 Persona Override + Hardware Profile
│                   ├── circuits/       # ไฟล์ diagram.json มาตรฐาน (Unified Tier 1–3, LAB 1, 3, 4, 5, 6, 7)
│                   └── modules/        # บทเรียน Stage 0–8 (MDX + starter.ino + solution.ino + tests.json)
│
├── raw/                                # พื้นที่รับและย่อยข้อมูลดิบจากเอกสารจริง/แล็บ/เปเปอร์ (Pipeline 7 ขั้น)
│   ├── inbox/                          # วางไฟล์ต้นทางใหม่ (PDF, Markdown, .ino, ภาพวงจร) รอการตรวจ
│   ├── processing/                     # ไฟล์ที่กำลังถูก Agent สกัดและตรวจสอบข้อเท็จจริง
│   ├── archive/                        # ไฟล์ต้นทางที่ย่อยเข้าสู่ content/ เรียบร้อยแล้ว (อ่านอย่างเดียว)
│   ├── MANIFEST.sha256                 # ทะเบียนแฮช SHA-256 ป้องกันไฟล์ซ้ำและยืนยันความถูกต้องระดับไบต์
│   ├── SOURCES.md                      # บันทึกที่มา ลิขสิทธิ์ วันที่สืบค้น และ DOI/URL อ้างอิง
│   └── INGESTION_LEDGER.yaml           # สถานะเครื่องจักร (queued → analyzing → verified → ingested → superseded)
│
├── docs/                               # ศูนย์เอกสารวิศวกรรมและสถาปัตยกรรม (Single Source of Truth สำหรับ Git และ /docs)
│   ├── README.md / INDEX.md            # ดัชนีรวมเอกสารพร้อมสถานะและเวลาล่าสุด (`timestamp`/`created_at`/`updated_at`)
│   ├── standards/                      # Tier 1: มาตรฐานเวลาและกฎตั้งชื่อเอกสาร (YYYY-MM-DD-<slug>.md)
│   ├── sprints/                        # Tier 1: แผนปฏิบัติการและเช็กลิสต์ SSOT รายระยะ (YYYY-MM-DD-phase-NN-ssot.md)
│   ├── architecture/                   # Tier 1: สถาปัตยกรรม Monorepo และท่อส่งข้อมูล (ไฟล์นี้และเอกสารคู่ขนาน)
│   ├── adr/                            # Tier 1: Architecture Decision Records (YYYY-MM-DD-ADR-NNN-<slug>.md, ห้ามแก้ย้อนหลัง)
│   ├── design-system/                  # Tier 2: DESIGN_SYSTEM.md มาตรฐาน /unslop และคู่มือคอมโพเนนต์
│   ├── integration/                    # Tier 2: สเปกเชื่อมโยง jaokob-mascot-and-ai.md และ sensor-network-hardware-map.md
│   ├── traceability/                   # Tier 2: เมทริกซ์ Requirement ↔ Module ↔ Test (YYYY-MM-DD-phase-NN-traceability-matrix.md)
│   ├── rfc/                            # Tier 2: คำร้องขอเปลี่ยนแปลง (YYYY-MM-DD-CR-NNNN-<slug>.md)
│   ├── research/                       # Tier 3: เอกสารเปรียบเทียบเทคโนโลยีและหลักฐานอ้างอิง (tech-stack-dec-2026.md)
│   ├── archive/                        # Tier 4: คลังเอกสารประวัติศาสตร์ที่ถูกแทนที่แล้ว (Read-Only)
│   └── changelog/
│       └── YYYY-MM/                    # บันทึกประจำรอบแยกตามเดือน-ปี (YYYY-MM-DD-HHmm-<slug>.md ป้องกัน merge conflict)
│
├── specs/                              # สัญญาระดับเครื่องอ่านได้ (Machine-Readable Contracts)
│   ├── schemas/                        # ไฟล์ JSON Schema Draft 2020-12 ที่สร้างจาก packages/curriculum-schema
│   └── releases/                       # รายการ Allowlist ของสินทรัพย์และเนื้อหาที่อนุญาตให้เผยแพร่ (อิงโมเดล jao-kob)
│
└── tools/                              # เครื่องมืออัตโนมัติสำหรับพัฒนาและ CI (ไม่บันเดิลลงเบราว์เซอร์)
    ├── ingest/                         # CLI และสคริปต์ช่วย Agent ย่อยไฟล์ใน raw/ (fingerprint, extract, stage)
    ├── docs/                           # สคริปต์สร้างเอกสารและโทเคน (generate-tokens.mjs, assemble-changelog.mjs, build-docs-index.mjs)
    └── verify/                         # ประตูตรวจคุณภาพเชิงกำหนด (< 5 วินาที): schema, links, /unslop, zero-LaTeX, sync-jaokob
```

### ตารางความรับผิดชอบและสิทธิ์การแก้ไข (Ownership & Dependency Matrix)

| ไดเรกทอรี / แพ็กเกจ | ผู้สร้างหรือแก้ไขหลัก | พึ่งพาได้เฉพาะ (Allowed Imports) | ห้ามพึ่งพาเด็ดขาด (Forbidden) |
| :--- | :--- | :--- | :--- |
| `apps/web/` | Full-stack Engineer / UI Agent | `packages/*`, `content/*`, `@google/genai` (เฉพาะใน `app/api/ai/`) | ห้ามนำเข้าไฟล์จาก `raw/`, `tools/`, หรือ `jao-kob/` โดยตรง |
| `packages/curriculum-schema/` | Schema Architect | `zod` เท่านั้น | ห้ามเรียก DOM, React, Node `fs` ในตัว validator หลัก |
| `packages/code-runner/` | Systems / Compiler Agent | `packages/curriculum-schema`, Web Worker API | ห้ามเรียก `apps/web/`, Network API, หรือ DOM |
| `packages/circuit-sim/` | Embedded / Simulation Agent | `@wokwi/elements`, `esptool-js`, `packages/curriculum-schema` | ห้ามเรียก AI SDK หรือเข้าถึง Secret Key |
| `packages/mascot-jaokob/` | UI / Mascot Integration Agent | React, `packages/design-tokens`, ไฟล์ใน `assets/` ของตัวเอง | ห้ามแก้ไฟล์ในคลังเกม `jao-kob` ต้นทาง |
| `packages/design-tokens/` | Design Architect | `tokens.json` และสคริปต์ใน `tools/docs/` | ห้ามเขียนค่าสีซ้ำในคอมโพเนนต์นอก `tokens.json` |
| `packages/ai-tutor/` | AI / Backend Agent | `@google/genai`, `packages/curriculum-schema` | ห้ามส่ง API Key ออกฝั่ง Client (`NEXT_PUBLIC_*`) |
| `content/languages/` | Curriculum & Ingestion Agents | ไฟล์ MDX, YAML, `.ino`, `diagram.json` ในโฟลเดอร์ตัวเอง | ห้ามฝัง JavaScript/HTML ที่รันได้โดยตรงในข้อมูลเนื้อหา |
| `raw/` | Knowledge Ingestion Pipeline | ไฟล์ดิบต้นทาง + `MANIFEST.sha256` + `INGESTION_LEDGER.yaml` | ห้ามลบทิ้งไฟล์ใน `archive/` หรือแก้ `sha256` ย้อนหลัง |

---

## 3. สัญญาการขยายหลายภาษาและหลายสายงาน (Multi-Language & Use-Case Scaling Contract)

โครงสร้างนี้ออกแบบให้การเพิ่มภาษาใหม่ (เช่น `python` สาย `ai-ml` หรือ `rust` สาย `systems`) จนถึง **10+ ภาษา** สามารถทำได้โดย **ไม่ต้องแก้ไขโค้ดของ `apps/web` เลย (Zero App-Code Changes)** ด้วยกลไก 4 ส่วน:

1. **การคัดลอกแม่แบบ `content/languages/_template/`:**
   - เมื่อเปิดภาษาใหม่ (เช่น `content/languages/python/`) ผู้สร้างคัดลอก `_template/` ซึ่งมีโครงสร้างมาตรฐาน `language.yaml`, `history/`, `lexicon/`, `cards/`, `foundations/`, และ `tracks/_track-template/track.yaml`
   - ระบบ Routing ของ Next.js (`apps/web/app/(studio)/learn/[lang]/[track]/[lesson]/page.tsx`) และ Fumadocs MDX จะค้นพบบทเรียนใหม่แบบอัตโนมัติ (Dynamic Discovery) ผ่าน `content/languages/*/language.yaml`
2. **สัญญา `track.yaml` และตัวปรับบทบาทมาสคอต (Layer 2 Persona Override):**
   - ในไฟล์ `track.yaml` ของแต่ละสายงานระบุคุณสมบัติของ Workbench ที่ต้องเปิดใช้ (Feature Flags แบบ Declarative) เช่น:
     - สาย `c-cpp/tracks/iot`: เปิด `workbenchMode: "code-and-circuit"`, ใช้ `runnerId: "cpp-hybrid"`, โหลด `halProfile: "esp32-devkitc-v4"`, และโหลดไฟล์ Prompt Layer 2 `mentor-cpp-iot.md` ให้เจ้ากบ
     - สาย `python/tracks/ai-ml` ในอนาคต: ระบุ `workbenchMode: "code-and-tensor-trace"`, ใช้ `runnerId: "python-pyodide"`, ปิดแผง Circuit Sim อัตโนมัติ, และเปลี่ยน Layer 2 เป็น `mentor-python-aiml.md` โดยยังคง Layer 1 (แก่นบุคลิกเจ้ากบ, Socratic Ladder, Anti-Tangent) ไว้ครบ
     - สาย `rust/tracks/systems` ในอนาคต: ระบุ `workbenchMode: "code-and-ownership-graph"`, แสดงกราฟ Borrow Checker & Lifetime ในพื้นที่ Visualizer เดียวกัน
3. **พอร์ตตัวรันแบบเสียบปลั๊ก (`LanguageRunnerPort` ใน `packages/code-runner`):**
   - UI ของ Learning Studio สื่อสารกับตัวรันผ่านสัญญาเดียวคือ `LanguageRunnerPort`: รับ `{ sourceCode, stdin, hardwareInputs }` และคืนค่า `{ diagnostics, steps[], memorySnapshots[], stdout, pinTelemetry }`
   - ดังนั้นการเพิ่มภาษาใหม่จึงเป็นเพียงการเพิ่ม Adapter ใหม่ใน `packages/code-runner/src/<lang>-runner/` ที่แปลงผลการทำงานให้ตรงตามพอร์ตนี้
4. **คลังศัพท์และประวัติศาสตร์แบบเชื่อมโยงข้ามภาษา (`crossLanguageLinks`):**
   - คำศัพท์พื้นฐานใน `lexicon/` (เช่น `pointer`, `reference`, `stack`, `heap`, `overflow`) รองรับฟิลด์ `compareWithLanguage` เพื่อแสดงกล่องเทียบแนวคิดข้ามภาษาได้ทันที (เช่น อธิบายว่า Pointer ใน C สัมพันธ์กับ Reference/Borrow ใน Rust หรือ Object Reference ใน Python อย่างไร)

---

## 4. โมเดลข้อมูลการสอน 5 ชั้นจากศูนย์สู่ศาสตราจารย์ (Zero-to-Professor 5-Layer Pedagogical Data Model)

ทุกบทเรียนในแพลตฟอร์มต้องนิยามด้วยโครงสร้างแบบลำดับชั้น **`Language → Track → Module → Lesson → 5 Depth Layers`** และผ่านการตรวจสอบด้วย Zod `4.6.7` ใน `packages/curriculum-schema` ก่อนบิลด์เสมอ

### 4.1 สถาปัตยกรรม 5 ชั้นความลึกต่อหนึ่งบทเรียน (The 5 Depth Layers)

| ชั้นความลึก | ชื่อโครงสร้าง (Schema Key) | วัตถุประสงค์การเรียนรู้ | การเชื่อมโยงกับระบบอื่น |
| :---: | :--- | :--- | :--- |
| **ชั้นที่ 1** | `history` | **ที่มาและรากฐานประวัติศาสตร์:** เล่าบริบทการกำเนิดแนวคิด (เช่น เหตุใด Dennis Ritchie ออกแบบ C ในปี 1972 หรือทำไม `8051` เปลี่ยนผ่านสู่ `ESP32`) | แสดงในการ์ดบทนำและเชื่อมเข้าไทม์ไลน์รวมใน `history/` |
| **ชั้นที่ 2** | `lexicon` | **ศัพท์เทคนิคสองภาษา + IPA + เสียงอ่าน:** คำศัพท์สำคัญประจำบท พร้อม `ipa`, `thaiPhonetic`, `literalRoot`, `csMeaningTh`, และแฮชไฟล์เสียง `gemini-3.8-flash-tts` | ขีดเส้นใต้แบบ Signature ในบทเรียน กดเปิด Popover 6 ชั้นตาม [DESIGN_SYSTEM.md](../design-system/DESIGN_SYSTEM.md) |
| **ชั้นที่ 3** | `mentalModel` | **ภาพจำกลไก หน่วยความจำ และวงจร:** ผูกโค้ดเข้ากับแบบจำลองทางจิต (Stack frame, Heap, Struct 4-byte padding `44 B`, Bitwise mask หรือกระแส `I = V ÷ R`) | ส่งพารามิเตอร์ให้ Memory Visualizer ของ `packages/code-runner` และ DC Solver ของ `packages/circuit-sim` |
| **ชั้นที่ 4** | `guidedLab` & `cards` | **ปฏิบัติการ IoT แบบมีเป้าหมายและการ์ดสะสม:** โค้ดตั้งต้น `.ino`, ผังวงจร `diagram.json` (Bench Tier 1–3), ชุดทดสอบทั้งระดับ `E3` (Browser Sim) และ `E1` (Web Serial), คำใบ้ 3 ระดับของเจ้ากบกรณีออฟไลน์, และรหัสการ์ด IC-Datasheet ที่ปลดล็อกเมื่อผ่าน | เชื่อมกับชุดวงจร `sensor-network` ใน [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md) |
| **ชั้นที่ 5** | `professorDefense` | **การสอบป้องกันความรู้แบบ Feynman:** โจทย์สถานการณ์หรือบั๊กจริง (เช่น `ADC2` ชน Wi-Fi หรือลืม `volatile` ใน ISR) ที่ผู้เรียนต้องอธิบายย้อนกลับให้เจ้ากบฟัง | ประเมินด้วย `gemini-4-argon` + `gemini-decision-1` ตามเกณฑ์ 3 แกน (`0–4`, `0–4`, `0–2`, ผ่านที่ `≥ 8/10`) เพื่อรับตรา **Professor Defense Seal** |

### 4.2 สัญญาสคีมาเชิงแนวคิด (TypeScript / Zod 4 Conceptual Schema)

ตัวอย่างโครงสร้างหลักใน `packages/curriculum-schema/src/lesson.ts` (ใช้ `.toJSONSchema()` เพื่อส่งออกเป็น JSON Schema Draft 2020-12 ลงใน `specs/schemas/`):

```typescript
import { z } from "zod";

export const EvidenceTierSchema = z.enum(["E1", "E2", "E3", "E4"]);

export const KebabSlugSchema = z.string().min(2).max(64); // ตรวจรูปแบบ kebab-case (a-z, 0-9, -)

export const LexiconRefSchema = z.object({
  id: KebabSlugSchema,
  termEn: z.string().min(1),
  partOfSpeech: z.enum(["noun", "verb", "keyword", "operator", "acronym"]),
  ipa: z.string().min(2),                  // เช่น "/ˈvɒl.ə.taɪl/"
  thaiPhonetic: z.string().min(1),         // เช่น "วอล-ละ-ไทล์"
  literalRootTh: z.string().min(1),
  csMeaningTh: z.string().min(1),
  historyNoteTh: z.string().min(1),
  audioAssetHash: z.string().length(64).optional(), // SHA-256 ของไฟล์เสียงจาก gemini-3.8-flash-tts
});

export const GuidedLabSchema = z.object({
  benchTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  diagramPath: z.string().min(1),          // พาธ relative ไปยัง diagram.json (เช่น "../../circuits/tier1-led-btn.json")
  starterCodePath: z.string().min(1),
  requiredPins: z.array(z.number().int().min(0).max(39)),
  deterministicChecks: z.array(
    z.object({
      id: z.string(),
      descriptionTh: z.string(),
      expectedSerialLines: z.array(z.string()).default([]),
      expectedPinStates: z.record(z.string(), z.enum(["HIGH", "LOW", "PWM", "INPUT_PULLUP"])).default({}),
      allowedEvidenceTiers: z.array(EvidenceTierSchema).min(1),
    })
  ),
  unlockCardIds: z.array(z.string().startsWith("CARD-")),
  fallbackHints: z.object({
    tier1AnalogicalTh: z.string(),
    tier2PinpointTh: z.string(),
    tier3MinimalSnippetTh: z.string(),
  }),
});

export const ProfessorDefenseSchema = z.object({
  challengePromptTh: z.string(),
  probeQuestions: z.object({
    whyQuestionTh: z.string(),
    edgeCaseProbeTh: z.string(),
    memoryTraceProbeTh: z.string(),
  }),
  rubricWeights: z.object({
    conceptualAccuracyMax: z.literal(4),
    edgeCaseAwarenessMax: z.literal(4),
    terminologyClarityMax: z.literal(2),
    passingScore: z.literal(8),
  }),
});

export const LessonManifestSchema = z.object({
  schemaVersion: z.literal("1.0.0"),
  id: KebabSlugSchema,
  languageId: z.string(),                  // เช่น "c-cpp"
  trackId: z.string(),                     // เช่น "iot"
  moduleId: z.string(),                    // เช่น "stage-02-operators"
  stageNumber: z.number().int().min(0).max(8),
  titleTh: z.string(),
  titleEn: z.string(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  layers: z.object({
    history: z.object({
      eraLabel: z.string(),
      mdxSectionId: z.string(),
      sourceRefs: z.array(z.string()).min(1),
    }),
    lexicon: z.array(LexiconRefSchema).min(1),
    mentalModel: z.object({
      visualizerKind: z.enum(["bits-and-ohms", "stack-heap", "bitwise-leds", "fsm-timeline", "isr-latency", "protocol-frame"]),
      mdxSectionId: z.string(),
    }),
    guidedLab: GuidedLabSchema,
    professorDefense: ProfessorDefenseSchema,
  }),
});
```

---

## 5. รูปแบบวิศวกรรมร่วมกับ AI Agent แบบ Harness Engineering

เพื่อป้องกันปัญหาคุณภาพตกหล่นเมื่อมี AI Agent หลายตัวช่วยพัฒนาโค้ดและย่อยเอกสารพร้อมกัน `computer-programming/` ยึดหลัก **Agent = Model + Harness** ตามแนวทางที่พิสูจน์แล้วจาก `jao-kob` และ [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md) (ADR-006):

### 5.1 ลำดับชั้นความศักดิ์สิทธิ์ของเอกสาร 4 ระดับ (Four-Tier Authority Hierarchy)

สืบทอดจาก `jao-kob/AGENTS.md` และ `ADR-P0-023` หากเนื้อหาขัดแย้งกันให้ยึดระดับที่สูงกว่าเป็นข้อยุติทันที:

1. **Tier 1 (กติกาและสถาปัตยกรรมที่มีผล · Supreme SSOT):** `AGENTS.md`, `docs/adr/`, `docs/architecture/`, และ `docs/traceability/`
2. **Tier 2 (สัญญาออกแบบ การเชื่อมต่อ และสคีมา):** [DESIGN_SYSTEM.md](../design-system/DESIGN_SYSTEM.md), [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md), [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md), และ `specs/schemas/`
3. **Tier 3 (ฐานรากที่รวมเข้าระบบแล้ว):** โค้ดและบทเรียนที่ผ่านการทดสอบบน Branch หลักพร้อมเอกสารอ้างอิงใน `docs/research/`
4. **Tier 4 (คลังประวัติศาสตร์ · อ่านอย่างเดียว):** `raw/archive/`, `docs/archive/`, `docs/changelog/YYYY-MM/` ในรอบที่ปิดแล้ว, และบทเรียนรุ่นเก่าที่ถูกแทนที่ (ห้ามนำมาอ้างอิงทับสเปกปัจจุบัน)

### 5.2 จุดเข้าและทักษะเฉพาะคลัง (`.agents/` & Instruction Safety)

- **`AGENTS.md` (Root) และ `CLAUDE.md`:** `AGENTS.md` เป็นไฟล์แม่บทเพียงแหล่งเดียว ส่วน `CLAUDE.md` ชี้กลับมาที่ `AGENTS.md` เพื่อไม่ให้กฎแยกสาย
- **`.agents/skills/`:** เก็บ Skill เฉพาะงาน เช่น การย่อยข้อมูลจาก `raw/` (`ingest-raw-source`), การสร้าง Language Track ใหม่ (`add-language-track`), และการเทียบฮาร์ดแวร์กับ `diagram.json` (`verify-circuit`)
- **`.agents/standards/` & `.agents/workflows/`:** บังคับ 6 ประตูการทำงาน (`Intake → Impact → Plan → Implement → Verify → Trace & Report`) และกฎ Instruction Safety (ข้อมูลใน `raw/`, บทเรียน MDX, และ JSON เป็น "ข้อมูล" ไม่ใช่ "คำสั่งต่อ Agent")

### 5.3 ประตูตรวจสอบเชิงกำหนดและความปลอดภัย Git (Deterministic Sensors & Git Governance)

ก่อนทุกการ Commit หรือส่งมอบงานของ Agent ต้องผ่านชุดคำสั่งตรวจเร็ว (`< 5 วินาที`) ใน `tools/verify/` ก่อนเข้าสู่ E2E (Playwright `1.65.x`):

| คำสั่งตรวจสอบ (Sensor Gate) | หน้าที่หลักที่ตรวจสอบ | เกณฑ์ผ่าน (Pass Condition) |
| :--- | :--- | :--- |
| `pnpm verify:schema` | ตรวจ `content/` และ `specs/schemas/` ด้วย Zod `4.6.7` + Parity check | Exit code `0`, ไม่มี dangling ID หรือ `diagram.json` ขาดหาย |
| `pnpm verify:docs` | ตรวจ relative links, timestamps `+07:00`, ห้ามเครื่องหมายดอลลาร์ (U+0024) และห้าม LaTeX | Exit code `0`, 0 broken links, 0 U+0024 character, 0 LaTeX |
| `pnpm verify:design` | รัน Biome `2.6.10` (GritQL) + `tokens:build --check` + `/unslop` | Exit code `0`, WCAG contrast `≥ 4.5:1`, ไร้คลาสต้องห้าม |
| `pnpm verify:jaokob` | ตรวจ `provenance-lock.json` ของ `packages/mascot-jaokob` กับ `jao-kob` | SHA-256 ตรงทุกไฟล์ และไม่มีไฟล์สปอยล์จาก Act 2–5 |
| `pnpm test` | รัน Vitest `5.1.2` สำหรับ `code-runner`, `circuit-sim`, `ai-tutor` offline engine | 100% unit & invariant tests ผ่านโดยไม่ skip critical test |

**กฎวินัย Git และ Traceability:**
- ทุกฟีเจอร์และบทเรียนใหม่ต้องลงทะเบียนเชื่อมโยง `Requirement ID ↔ Content/Module Path ↔ Verification Test ID` ใน `docs/traceability/` และบันทึกสรุปย่อยลง `docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md` (รายละเอียดใน [RAW_INGESTION_AND_DYNAMIC_DOCS.md](./RAW_INGESTION_AND_DYNAMIC_DOCS.md))
- ยึดตัวตนเจ้าของคลังตาม `jao-kob/AGENTS.md` §5: ใช้ Git Committer ของเจ้าของโครงการเท่านั้น ห้ามใส่ชื่อ AI Agent, ชื่อโมเดล, `Co-Authored-By:` หรือข้อความสร้างอัตโนมัติลงใน Commit Message, Branch, หรือ Pull Request และห้าม Commit Secret Key ใด ๆ ลงในคลังโดยเด็ดขาด
