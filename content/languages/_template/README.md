---
title: "แม่แบบเปิดภาษาใหม่ใน content/languages (Language Pack Template)"
timestamp: "2026-12-22T23:25:45+07:00"
created_at: "2026-12-10T17:27:20+07:00"
updated_at: "2026-12-22T23:25:45+07:00"
status: "active"
owner: "main-director"
---

# แม่แบบเปิดภาษาใหม่ (`content/languages/_template/`)

โฟลเดอร์นี้คือจุดเริ่มเมื่อจะเพิ่มภาษาใหม่ เช่น `python`, `java` หรือ `rust` เข้าแพลตฟอร์ม โดยไม่ต้องแก้โค้ดใน `apps/web/` เลยสักบรรทัด สัญญาทั้งหมดอยู่ในสคีมา Zod ของ [packages/curriculum-schema/src/](../../../packages/curriculum-schema/src/index.ts) และถูกตรวจทุกครั้งด้วย `pnpm verify:schema` ภาษาตัวอย่างที่ทำครบแล้วคือ [c-cpp](../c-cpp/language.yaml)

## 1. ขั้นตอนเปิดภาษาใหม่

1. คัดลอก `_template/` ไปเป็น `content/languages/<language-id>/` โดย `<language-id>` เป็น kebab-case (`a-z`, `0-9`, `-`)
2. แก้ `language.yaml` ให้ `id` ตรงกับชื่อโฟลเดอร์ภาษา และ `runnerAdapterId` ตรงกับ `LanguageRunnerPort.id` ของ Adapter ใน `packages/code-runner/`
3. เปลี่ยนชื่อโฟลเดอร์ `tracks/_track-template/` เป็น `tracks/<track-id>/` ให้ตรงกับ `id` ใน `track.yaml` แล้วใส่ `<track-id>` ลงใน `trackIds` ของ `language.yaml`
4. สร้างบทเรียนใน `tracks/<track-id>/modules/<module-id>/` ให้ชื่อโฟลเดอร์ตรงกับ `moduleIds` ใน `track.yaml` ทุกตัว
5. รัน `pnpm verify:schema && pnpm verify:docs` จนผ่าน แล้วจึงรันชุดทดสอบเฉลยใน `tools/test/curriculum-solutions.test.mjs`

ค่าในแม่แบบ (`template-lang`, `template-track`, `stage-00-template`) เป็น kebab-case ที่สคีมายอมรับ จึงผ่านการตรวจรูปทรงได้ทันที ส่วนการตรวจข้ามไฟล์ (Cross-File Integrity) จะข้ามโฟลเดอร์ `_template` เพราะยังไม่มีบทเรียนจริงให้ชี้ถึง

## 2. โครงสร้างโฟลเดอร์ของภาษาจริง

| พาธ | สคีมา | หน้าที่ |
| :--- | :--- | :--- |
| `language.yaml` | `LanguageManifestSchema` | ชื่อภาษา, Runner Adapter และรายการ Track |
| `history/*.mdx` | (MDX + Frontmatter 3 เวลา) | เรื่องเล่าประวัติศาสตร์ร่วมของภาษา |
| `lexicon/*.yaml` | `LexiconFileSchema` | คลังศัพท์ + IPA + คำอ่านไทย + รากศัพท์ (`id` ห้ามซ้ำข้ามไฟล์) |
| `cards/<CARD-ID>.yaml` | `CardSchema` | การ์ด IC-Datasheet ชื่อไฟล์ต้องตรงกับ `id` ของการ์ด |
| `tracks/<track-id>/track.yaml` | `TrackManifestSchema` | คู่ `workbenchMode` + `executionProfile` และรายการ Module |
| `tracks/<track-id>/circuits/*.json` | `CircuitDiagramSchema` | ผังวงจร Wokwi `diagram.json` (เฉพาะ `code-and-circuit`) |
| `tracks/<track-id>/modules/<module-id>/lesson.yaml` | `LessonManifestSchema` | 5 ชั้นความลึก + 3 Mastery Tiers + ชุดตรวจเชิงกำหนด |
| `tracks/<track-id>/modules/<module-id>/lesson.mdx` | (MDX + Frontmatter 3 เวลา) | เนื้อหาบทเรียนฉบับเต็ม |
| `tracks/<track-id>/modules/<module-id>/starter.*` | ไฟล์โค้ด | โค้ดตั้งต้นที่รันได้แต่ยังไม่ผ่านการตรวจ |
| `tracks/<track-id>/modules/<module-id>/solution.*` | ไฟล์โค้ด | เฉลยที่ต้องผ่านทุกเคสด้วย Diagnostics เป็น 0 |

## 3. กฎความสอดคล้องข้ามไฟล์ที่ `pnpm verify:schema` บังคับ

- `id` ของภาษา, Track และ `moduleId` ของบทเรียนต้องตรงกับชื่อโฟลเดอร์ของตัวเอง
- ทุกค่าใน `trackIds` และ `moduleIds` ต้องมีไฟล์จริงบนดิสก์ และห้ามมีโฟลเดอร์ Track หรือ Module ที่ไม่ได้ลงทะเบียน
- `languageId`, `trackId` และ `workbenchMode` ใน `lesson.yaml` ต้องตรงกับภาษาและ Track ที่บทเรียนนั้นอยู่
- ทุกค่าใน `layers.lexicon` ต้องมีใน `lexicon/*.yaml` และ `id` ของศัพท์ห้ามซ้ำกันข้ามไฟล์
- ทุกค่าใน `unlockCardIds` ต้องมีไฟล์ `cards/<id>.yaml` และการ์ดนั้นต้องระบุ Track ของบทเรียนไว้ใน `trackIds`
- `starterCodePath` และ `diagramPath` (คิดพาธจากโฟลเดอร์ของ `lesson.yaml`) ต้องชี้ไฟล์ที่มีจริงภายในโฟลเดอร์ภาษา และต้องมี `solution.<นามสกุลเดียวกับ starter>` อยู่ข้างกัน
- `requiredPins` ทุกขาต้องมีสายต่อจริงใน `diagramPath` และ `expectedPinStates` ต้องอ้างเฉพาะขาใน `requiredPins`
- เลข Stage ใน `id` ของ Misconception (`MC-S<n>-..`) ต้องตรงกับ `stageNumber` ของบทเรียน
- `mdxSectionId` ของ `history` และ `mentalModel` ต้องมีหัวข้อ `[#<id>]` อยู่ใน `lesson.mdx` ข้างกัน

## 4. สัญญาชุดตรวจเชิงกำหนด (`layers.guidedLab.deterministicChecks`)

ชุดตรวจทั้งหมดอยู่ใน `lesson.yaml` เป็นแหล่งความจริงเดียว ไม่มีไฟล์ `tests.json` แยก และทุกเคสจากเครื่องจำลองต้องระบุ `allowedEvidenceTiers: [E3]` อย่างซื่อตรง

- **`code-and-memory`:** ป้อน `stdin` ทั้งก้อน แล้วเทียบ `stdout` แบบตรงทุกไบต์กับ `expectedStdout` ข้อความ Prompt ของ `printf` จึงต่อกันเป็นแถว เพราะ `stdin` ไม่ถูกพิมพ์ซ้ำลง `stdout`
- **`code-and-circuit`:** ข้อความ Serial ถูกตัดเป็นบรรทัดด้วย `\r\n` (แบบเดียวกับ `Serial.println`) แล้วเทียบกับ `expectedSerialLines` ทั้งรายการ ส่วน `expectedPinStates` เทียบกับสถานะสุดท้ายของขาหลังรันจบ

### 4.1 ไวยากรณ์ฉากทดลองใน `id` ของเคสวงจร (Bench Scenario Grammar)

สคีมา `CircuitCheckSchema` ยังไม่มีช่องเก็บอินพุตฮาร์ดแวร์ เคส `code-and-circuit` ทุกเคสจึงต้องบอกฉากทดลองไว้ในตัว `id` ด้วยคำสงวนต่อไปนี้ (คำอื่นใน `id` เป็นคำอธิบายอิสระ)

| คำสงวนใน `id` | ความหมาย | ค่าที่ส่งให้ `HardwareInputs` |
| :--- | :--- | :--- |
| `loops-<n>` (บังคับ) | เรียก `loop()` ทั้งหมด `n` รอบ (`1` ถึง `5000`) | `maxLoopIterations: n` |
| `tick-<ms>` | เวลาเสมือนที่ `loop()` หนึ่งรอบกินไป (`1` ถึง `1000`) | `loopTickMs: ms` |
| `btn1-held` | กดปุ่ม BTN1 (`GPIO 4`) ค้างไว้ตั้งแต่รีเซ็ต | `pinLevels: { 4: "LOW" }` |
| `btn1-tap-<press>-<release>` | กด BTN1 ที่เวลา `press` ms แล้วปล่อยที่ `release` ms | `pinEvents` 2 เหตุการณ์ |
| `wrap-<ms>` | เริ่มรันก่อน `millis()` วนรอบที่ 2³² ms อยู่ `ms` มิลลิวินาที | `startMillis: 2³² - ms` |
| `adc34-<raw>` | ค่าดิบ 12 บิตที่ `analogRead(34)` อ่านได้จาก POT-1 (`0` ถึง `4095`) | `analogLevels: { 34: raw }` |
| `adc35-<raw>` | ค่าดิบ 12 บิตที่ `analogRead(35)` อ่านได้จาก LDR (`0` ถึง `4095`) | `analogLevels: { 35: raw }` |

ตัวอย่าง `sos-letter-s-with-button-tick-10-loops-150-btn1-tap-1000-1300` แปลว่า เรียก `loop()` 150 รอบ รอบละ 10 ms เสมือน แล้วกดปุ่มที่ 1000 ms ปล่อยที่ 1300 ms

คำสงวน `adc34` และ `adc35` ใช้ร่วมกันในเคสเดียวได้ เช่น `dark-room-loops-1-adc34-2048-adc35-3723` ค่าจะคงที่ตลอดการรัน ถ้าสเก็ตช์อ่านขาที่ไม่ได้กำหนดค่าไว้ ตัวจำลองจะคืน 0 พร้อมคำเตือน `floating-adc` ทำให้เคสนั้นไม่ผ่าน จึงต้องกำหนดให้ครบทุกขา ADC ที่โค้ดอ่าน

## 5. กฎเอกสาร `.md` / `.mdx` ในโฟลเดอร์ภาษา

- Frontmatter ต้องมี `timestamp`, `created_at`, `updated_at` รูปแบบ `+07:00` จากนาฬิกาจริง (`date +"%Y-%m-%dT%H:%M:%S+07:00"`)
- ห้ามมีเครื่องหมายดอลลาร์และคำสั่ง LaTeX ให้ใช้ Unicode (`→`, `≤`, `≥`, `≠`, `≈`, `×`, `÷`, `Ω`, `²`) แทน
- ห้ามใช้ Em Dash ในประโยคภาษาไทย และลิงก์ภายในคลังต้องเป็น Relative Path เท่านั้น
- ใน MDX วงเล็บปีกกาและเครื่องหมายน้อยกว่าที่ตามด้วยตัวอักษรถูกตีความเป็น JSX จึงต้องอยู่ใน Inline Code หรือ Code Block เสมอ
- หัวข้อที่ `lesson.yaml` อ้างถึงให้ใส่ id กำกับท้ายหัวข้อ เช่น `## ประวัติศาสตร์ของ printf [#history-printf]`

## 6. ข้อห้ามด้านเนื้อหา

เนื้อหาการสอนอยู่ภายใต้คำวินิจฉัย `DR-W1-002` (Zero-Ponytail) จึงต้องสอนจากหลักการแรกครบทุกขั้น: อุปมาจากชีวิตจริง → กลไกทางกายภาพหรือหน่วยความจำ → ศัพท์ที่ต้องรู้ก่อน → การไล่โค้ดทีละบรรทัด → กรณีขอบและ Undefined Behavior ตัวเลขทางไฟฟ้า ขนาดหน่วยความจำ และขาพินต้องมาจาก [หลักสูตร SSOT](../../../docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md) เท่านั้น ห้ามแต่งขึ้นเอง
