---
title: "ระบบการออกแบบและมาตรฐาน UI/UX มาตรฐาน /unslop (Design System)"
timestamp: "2026-12-28T03:37:04+07:00"
created_at: "2026-12-04T03:31:58+07:00"
updated_at: "2026-12-28T03:37:04+07:00"
version: "3.0.0-ratified"
status: "active"
owner: "design-architect"
sources:
  - "skill:unslop/SKILL.md"
  - "skill:unslop/references/tokens.md"
  - "skill:unslop/references/signs.md"
  - "skill:unslop/references/visuals.md"
  - "skill:unslop/references/refs.md"
  - "skill:unslop/references/effects.md"
  - "senior-subject/sensor-network/WEB_DESIGN_SYSTEM.md"
  - "senior-subject/sensor-network/DESIGN_SYSTEM.md"
  - "jao-kob/assets/images/README.md"
  - "docs/research/tech-stack-dec-2026.md"
  - "docs/integration/jaokob-mascot-and-ai.md"
  - "docs/integration/sensor-network-hardware-map.md"
---

# ระบบการออกแบบและมาตรฐาน UI/UX มาตรฐาน `/unslop` (Design System)

เอกสารนี้เป็นแหล่งความจริงเดียว (Single Source of Truth) ด้านภาพลักษณ์ โทเคนสี ตัวอักษร ระยะห่าง สถาปัตยกรรมคอมโพเนนต์ เลย์เอาต์หลายหน้าจอ และกฎควบคุมคุณภาพ `/unslop` สำหรับแพลตฟอร์มการเรียนรู้การเขียนโปรแกรม **Zero-to-Professor (`computer-programming/`)** โดยต่อยอดจากรากฐานสมุดวิชาการในรายวิชา `305432 เครือข่ายเซนเซอร์` (`senior-subject/sensor-network/WEB_DESIGN_SYSTEM.md`) แล้วยกระดับให้สอดคล้อง 100% กับสแต็ก [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md), สเปกมาสคอต [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md) และแผนที่วงจร [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md)

*(หมายเหตุ: แนวทาง `/unslop` ดัดแปลงตามสัญญาอนุญาต CC BY 4.0 โดยให้เครดิตผู้สร้างต้นฉบับ Damir Sokolovsky @heydamir)*

---

## 1. ทิศทางการออกแบบ 5 บรรทัด (The 5-Line `/unslop` Direction)

1. **Product (ผลิตภัณฑ์):** แพลตฟอร์มฝึกเขียนโปรแกรม C/C++ และสถาปัตยกรรม IoT จากศูนย์สู่ระดับศาสตราจารย์ สำหรับนิสิตวิศวกรรมและผู้เริ่มต้น ที่รวมบทเรียนสองภาษาไทย-อังกฤษ ตัวแกะรอยหน่วยความจำ ซิมูเลเตอร์วงจร ESP32 และมาสคอตติวเตอร์ "เจ้ากบ" ไว้ในโต๊ะทดลองเดียว
2. **Character (บุคลิก):** `จับต้องได้, แม่นยำ, เป็นมิตรแบบเพื่อนร่วมแล็บ` (`tactile, exact, approachable`) หลีกเลี่ยงคำจำกัดความแบบเทมเพลตทั่วไปที่อธิบายหน้าจอไหนก็ได้บนเว็บ
3. **World (โลกของผลิตภัณฑ์):** *โต๊ะทดลองอิเล็กทรอนิกส์และสมุดบันทึกภาคสนามวิศวกรรม (Electronics Lab Workbench & Engineering Field Notebook)* โหมดสว่างใช้โทนกระดาษสมุดจดแล็บอุ่นตา ส่วนโหมดมืดใช้โทนหน้าปัดออสซิลโลสโคปยามค่ำคืน เพื่อให้สายตาอยู่กับโค้ดและวงจรได้นานหลายชั่วโมงโดยไม่ล้า
4. **Moments (2 จุดโฟกัสที่มีสีสันและวัสดุจริง):**
   - **Moment 1: โต๊ะทดลอง ESP32, Breadboard และตัวแกะรอยหน่วยความจำ (Tactile ESP32 Workbench & Memory Visualizer):** พื้นที่รวม `@wokwi/elements` (`ESP32-DevKitC V4`, LED + `220 Ω` / `330 Ω`, ปุ่มกด `GPIO 4`, Potentiometer `GPIO 34`) คู่กับแผนภาพ Stack/Heap/Register แบบทีละบรรทัด สีสันทั้งหมดในจุดนี้เกิดจากสถานะทางไฟฟ้าจริง (แสง LED, แถบสีตัวต้านทาน, ระดับแรงดัน `HIGH`/`LOW`)
   - **Moment 2: เวทีติวเตอร์มาสคอตเจ้ากบ (JaoKob Mascot Tutor Stage):** กรอบบทสนทนาของเจ้ากบสวมเสื้อสีฟ้าดาวสามแฉก (`512×512 WebP` จาก `jao-kob`) ที่วางจมขอบล่างในสไตล์กระดาษสาพร้อมลายเส้นบึงบัว (`lotus-mark.svg`) และบันไดคำใบ้ Socratic 3 ระดับ
5. **Signature (เอกลักษณ์จำเพาะ 1 อย่าง):** **เส้นสัญญาณ Logic Trace & Pin Tag ประจำจุด** (เส้น Hairline แบบปากกาบันทึกภาคสนามและป้ายรหัสพิน/หลักฐาน `GPIO 23` · `E1–E3` ที่ปรากฏเฉพาะบนบรรทัดโค้ด, ขาพินที่กำลังทำงาน, และคำศัพท์ที่ผู้เรียนกำลังกดฟังเสียง IPA เท่านั้น ไม่หว่านทั่วหน้าจอ)

---

## 2. สถาปัตยกรรมโทเคนการออกแบบ (Complete Token Architecture)

โทเคนทั้งหมดถูกเก็บในไฟล์ต้นทาง **`packages/design-tokens/tokens.json`** เพียงไฟล์เดียว แล้วแปลงอัตโนมัติเป็น CSS Custom Properties (`--color-...`, `--space-...`, `--radius-...`) และบล็อก `@theme` ของ **Tailwind CSS `v4.3.x`** รวมถึงแมปเข้ากับตัวแปรธีมของ **Fumadocs `v16` (`fumadocs-ui`)** เพื่อไม่ให้เกิดการเขียนค่าสีหรือระยะแบบ hardcoded ซ้ำซ้อน

### 2.1 ระบบสี (Tinted Neutral Ramp, 3 Text Roles, 1 Chrome Accent, Semantic Colors)

กฎเหล็กด้านสีของ `/unslop`:
- **Chrome เงียบสงบ:** แถบนำทาง ปุ่มรอง พื้นหลัง และกรอบการ์ดใช้ Neutral Ramp ที่มีโทนอุ่นของกระดาษแล็บ (Light) หรือโทนกราไฟต์เย็นของหน้าปัดเครื่องมือวัด (Dark) ห้ามใช้สีพื้นหลังที่ฉูดฉาดหรือสีเรืองแสง
- **ห้ามใช้ Gradient ไล่เฉดสี (Zero Hue Gradients):** ห้ามไล่สีม่วง-น้ำเงิน ฟ้า-ชมพู ห้ามทำ Gradient Text บนหัวข้อหรือโลโก้ และห้ามทำ Blur Blob หรือ Radial Color Wash ด้านหลังเนื้อหา
- **ห้ามใช้ Neon Glow และ Colored Shadow:** ความลึกเกิดจากขั้นของพื้นผิว (Surface Steps) และเส้นขอบ Hairline ความทึบ 6–10% เท่านั้น
- **3 บทบาทข้อความ + 1 สีเน้นหลัก (Accent):** ทุกค่าสีผ่านการคำนวณ WCAG 2.1 Contrast Ratio บนพื้นหลังครบทั้ง 3 ระดับ (`canvas`, `surface`, `raised`) ที่ระดับ AA (`≥ 4.5:1`) และ AAA สำหรับข้อความหลัก (`≥ 7.0:1`)

| Token CSS Variable | Light Mode (Lab Notebook Paper) | Contrast บน Surface (Light) | Dark Mode (Oscilloscope Night Shift) | Contrast บน Surface (Dark) | บทบาทการใช้งาน (Strict Role) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `--color-bg-deepest` | `#EFEAE0` | - | `#0D0F12` | - | แถบ Sidebar ลึกสุด, ราง Editor Gutter, พื้นหลัง Workbench Rail |
| `--color-bg-canvas` | `#F7F4EE` | - | `#121417` | - | พื้นหลังหลักของหน้าเว็บ (`body`) |
| `--color-bg-surface` | `#FDFBF7` | - | `#181B20` | - | การ์ดบทเรียน, แผง CodeMirror 6, กล่อง Dock เจ้ากบ |
| `--color-bg-raised` | `#EFE9DF` | - | `#22262D` | - | แถวที่ถูกเลือก (Active Row), ช่องกรอกข้อมูล, ปุ่มรอง, Tooltip |
| `--color-text-primary` | `#1C1915` | `16.94:1` | `#ECEFF4` | `14.98:1` | หัวข้อ, เนื้อหาหลัก, โค้ดสำคัญ, ข้อความบนพื้นผิว |
| `--color-text-secondary` | `#575046` | `7.69:1` | `#A5ADB8` | `7.62:1` | คำอธิบายย่อย, เนื้อความรอง, ไอคอนหลัก |
| `--color-text-muted` | `#6B6256` | `5.79:1` | `#88919E` | `5.42:1` | Meta, จำนวนนับ, Label ประกอบ, ไอคอนรอง, Timestamp |
| `--color-border-subtle` | `color-mix(in srgb, #1C1915 6%, transparent)` | - | `color-mix(in srgb, #ECEFF4 6%, transparent)` | - | เส้นคั่นภายในตารางหรือรายการย่อย |
| `--color-border-hairline` | `color-mix(in srgb, #1C1915 8%, transparent)` | - | `color-mix(in srgb, #ECEFF4 8%, transparent)` | - | เส้นขอบมาตรฐานของการ์ด แผงควบคุม และ Input |
| `--color-border-strong` | `color-mix(in srgb, #1C1915 10%, transparent)` | - | `color-mix(in srgb, #ECEFF4 10%, transparent)` | - | เส้นขอบเมื่อ Hover หรือการ์ดที่กำลัง Focus |
| `--color-accent-primary` | `#1B4B72` | `8.85:1` (และ `9.15:1` กับตัวอักษร `#FFFFFF`) | `#5AA9E6` | `7.23:1` กับตัวอักษร `#0D151D` | **สีเน้นเดียวของ Chrome:** ปุ่มหลัก (Light), แถบสถานะบทเรียนที่เลือก, Focus Ring, Active Line Indicator |
| `--color-accent-ink` | `#153B5A` | `10.90:1` | `#6DB6EE` | `7.87:1` | สีลิงก์ข้อความและคำศัพท์ที่กดเปิด Popover IPA ได้ |
| `--color-accent-tint` | `color-mix(in srgb, #1B4B72 8%, transparent)` | - | `color-mix(in srgb, #5AA9E6 10%, transparent)` | - | พื้นหลังอ่อนสำหรับ Focus Highlight หรือข้อความที่กำลังถูกชี้ |
| `--color-semantic-pass` | `#126E43` | `6.09:1` | `#4CC38A` | `7.79:1` | คอมไพล์ผ่าน, หลักฐาน `E1` ยืนยันบนบอร์ดจริง, ผ่าน Defense |
| `--color-semantic-warn` | `#8F5204` | `6.02:1` | `#E09F3E` | `7.56:1` | คำเตือน Compiler, หลักฐานจำลอง `E3`, Strapping Pin Caution |
| `--color-semantic-error` | `#B91C1C` | `6.26:1` | `#EB6060` | `5.24:1` | Error การคอมไพล์, ชน `ADC2`+Wi-Fi, กระแสเกิน `20 mA`, `circuit-alert` |
| `--color-voltage-high` | `#9E4706` | `6.05:1` | `#E59838` | `7.30:1` | สัญญาณลอจิก `HIGH` (`3.3 V` / `1`) ในตารางพินและ Logic Trace |
| `--color-voltage-low` | `#475569` | `7.33:1` | `#8E99A8` | `5.98:1` | สัญญาณลอจิก `LOW` (`0 V` / `0`) และสถานะ `GND` |

*(หมายเหตุปุ่มหลักใน Dark Mode: ตามหลักของ `/unslop` ปุ่ม Primary CTA ใน Dark Mode สามารถใช้พื้นหลัง Off-White `--color-text-primary` (`#ECEFF4`) คู่กับตัวอักษร `--color-bg-canvas` (`#121417`) ซึ่งให้ Contrast สูงถึง `16.01:1` และช่วยให้ `--color-accent-primary` (`#5AA9E6`) โดดเด่นเฉพาะจุดสำคัญของวงจรและบทเรียน)*

### 2.2 ตัวอย่างไฟล์โครงสร้าง Token (`packages/design-tokens/tokens.json` → Tailwind v4 `@theme`)

```json
{
  "meta": {
    "name": "computer-programming-tokens",
    "version": "0.1.0",
    "gridUnitPx": 4
  },
  "color": {
    "light": {
      "bgDeepest": "#EFEAE0",
      "bgCanvas": "#F7F4EE",
      "bgSurface": "#FDFBF7",
      "bgRaised": "#EFE9DF",
      "textPrimary": "#1C1915",
      "textSecondary": "#575046",
      "textMuted": "#6B6256",
      "accentPrimary": "#1B4B72",
      "accentInk": "#153B5A",
      "pass": "#126E43",
      "warn": "#8F5204",
      "error": "#B91C1C",
      "voltageHigh": "#9E4706",
      "voltageLow": "#475569"
    },
    "dark": {
      "bgDeepest": "#0D0F12",
      "bgCanvas": "#121417",
      "bgSurface": "#181B20",
      "bgRaised": "#22262D",
      "textPrimary": "#ECEFF4",
      "textSecondary": "#A5ADB8",
      "textMuted": "#88919E",
      "accentPrimary": "#5AA9E6",
      "accentInk": "#6DB6EE",
      "pass": "#4CC38A",
      "warn": "#E09F3E",
      "error": "#EB6060",
      "voltageHigh": "#E59838",
      "voltageLow": "#8E99A8"
    }
  }
}
```

ไฟล์ CSS ที่ถูกสร้างขึ้นอัตโนมัติใน `packages/design-tokens/dist/tokens.css` จะเชื่อมตรงเข้ากับ Tailwind CSS v4.3.x และ Fumadocs UI:

```css
@import "tailwindcss";

:root {
  --color-bg-deepest: #EFEAE0;
  --color-bg-canvas: #F7F4EE;
  --color-bg-surface: #FDFBF7;
  --color-bg-raised: #EFE9DF;
  --color-text-primary: #1C1915;
  --color-text-secondary: #575046;
  --color-text-muted: #6B6256;
  --color-border-subtle: color-mix(in srgb, #1C1915 6%, transparent);
  --color-border-hairline: color-mix(in srgb, #1C1915 8%, transparent);
  --color-border-strong: color-mix(in srgb, #1C1915 10%, transparent);
  --color-accent-primary: #1B4B72;
  --color-accent-ink: #153B5A;
  --color-accent-tint: color-mix(in srgb, #1B4B72 8%, transparent);
  --color-semantic-pass: #126E43;
  --color-semantic-warn: #8F5204;
  --color-semantic-error: #B91C1C;
  --color-voltage-high: #9E4706;
  --color-voltage-low: #475569;
  --ease-workbench: cubic-bezier(0.22, 1, 0.36, 1);

  /* Fumadocs v16 semantic bridge */
  --fd-background: var(--color-bg-canvas);
  --fd-card: var(--color-bg-surface);
  --fd-foreground: var(--color-text-primary);
  --fd-muted-foreground: var(--color-text-muted);
  --fd-border: var(--color-border-hairline);
  --fd-primary: var(--color-accent-primary);
}

[data-theme="dark"] {
  --color-bg-deepest: #0D0F12;
  --color-bg-canvas: #121417;
  --color-bg-surface: #181B20;
  --color-bg-raised: #22262D;
  --color-text-primary: #ECEFF4;
  --color-text-secondary: #A5ADB8;
  --color-text-muted: #88919E;
  --color-border-subtle: color-mix(in srgb, #ECEFF4 6%, transparent);
  --color-border-hairline: color-mix(in srgb, #ECEFF4 8%, transparent);
  --color-border-strong: color-mix(in srgb, #ECEFF4 10%, transparent);
  --color-accent-primary: #5AA9E6;
  --color-accent-ink: #6DB6EE;
  --color-accent-tint: color-mix(in srgb, #5AA9E6 10%, transparent);
  --color-semantic-pass: #4CC38A;
  --color-semantic-warn: #E09F3E;
  --color-semantic-error: #EB6060;
  --color-voltage-high: #E59838;
  --color-voltage-low: #8E99A8;
}

@theme {
  --color-canvas: var(--color-bg-canvas);
  --color-surface: var(--color-bg-surface);
  --color-raised: var(--color-bg-raised);
  --color-deepest: var(--color-bg-deepest);
  --color-ink-primary: var(--color-text-primary);
  --color-ink-secondary: var(--color-text-secondary);
  --color-ink-muted: var(--color-text-muted);
  --color-hairline: var(--color-border-hairline);
  --color-accent: var(--color-accent-primary);
  --color-pass: var(--color-semantic-pass);
  --color-warn: var(--color-semantic-warn);
  --color-danger: var(--color-semantic-error);
  --color-v-high: var(--color-voltage-high);
  --color-v-low: var(--color-voltage-low);

  --font-sans: "IBM Plex Sans Thai", "IBM Plex Sans", system-ui, sans-serif;
  --font-thai-looped: "Noto Sans Thai Looped", "IBM Plex Sans Thai", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

### 2.3 กริดระยะห่าง 4px, มุมโค้งซ้อนชั้น และระดับความลึก (Spacing, Nested Radius & Elevation)

1. **กริดระยะห่างฐาน 4px (Strict 4px Spacing Scale):**
   - สเกลมาตรฐาน: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128 px` (อนุญาตปรับทีละ `2 px` เฉพาะการจัดกึ่งกลางภายใน Control ขนาดเล็ก ห้ามใช้ค่าหลุดสเกลอย่าง `mt-[13px]`, `ml-[7px]` หรือ `py-[11px]`)
   - ความหนาแน่นตามบริบท:
     - ภายใน Control (ปุ่ม, Keycap, Badge): `4–12 px`
     - ระหว่างรายการในกลุ่มเดียวกัน (เช่น รายการใน Sidebar): `2–4 px` (ความสูงแถว `32 px` แบบ Compact, `36 px` ค่าเริ่มต้น, `40–44 px` สำหรับจุดสัมผัสบนมือถือ)
     - ระยะหัวข้อกลุ่มใน Sidebar: เว้นด้านบน `24 px` ด้านล่าง `8 px` เพื่อให้หัวข้อเกาะกลุ่มกับรายการของตนเอง
     - ระยะ Padding ของแผง/Sidebar: `16 px` | การ์ดเนื้อหา: `20–24 px` | ขอบหน้าเพจ: `24–32 px`
     - ระหว่างหมวดหมู่เนื้อหา (Sections): `32–64 px`
2. **สูตรมุมโค้งซ้อนชั้น (Nested Border-Radius Formula):**
   - ใช้กฎ **`radius_inner = max(4px, radius_outer - padding)`** อย่างเคร่งครัด ห้ามทำทุกองค์ประกอบให้เป็นทรงแคปซูล (`rounded-full`)
   - **Panel / Workbench Pane / Modal:** `16 px` (`--radius-panel`)
   - **Card (Spec Card, Lesson Card, Stat Card):** `12 px` (`--radius-card`) → หากมี Padding `4 px` รายการด้านในใช้ `8 px` หรือหาก Padding `8 px` ด้านในใช้ `4 px`
   - **Button / Input / Nav Row / Tab:** `8 px` (`--radius-control`)
   - **Keycap / Pin Tag / Small Chip:** `4 px` (`--radius-chip`)
3. **ระดับความลึก (Elevation via Surface Steps & Hairlines):**
   - **Dark Mode:** ไม่ใช้ Drop Shadow บนการ์ดทั่วไป ความต่างชั้นเกิดจาก `bgDeepest (#0D0F12)` → `bgCanvas (#121417)` → `bgSurface (#181B20)` → `bgRaised (#22262D)` คู่กับ `--color-border-hairline` (8%) และไฮไลต์ขอบบนเฉพาะแถวที่ Active (`inset 0 1px 0 rgba(236, 239, 244, 0.10)`)
   - **Light Mode:** ใช้ Surface Step คู่กับ `--color-border-hairline` (8%) และเงากลางไร้สีขนาดเล็กเฉพาะองค์ประกอบที่ลอยเหนือเนื้อหา:
     - การ์ดยกตัวเล็กน้อย: `0 1px 2px rgba(28, 25, 21, 0.05)`
     - Popover / Drawer / Bottom Sheet: `0 8px 24px rgba(28, 25, 21, 0.06)`

### 2.4 ระบบตัวอักษรสำหรับ ไทย + อังกฤษ + สัทอักษร IPA + โค้ด C/C++

ภาษาไทยมีสระบน-ล่างและวรรณยุกต์หลายชั้น การแสดงผลคำศัพท์เทคนิคคู่กับสัทอักษร IPA และโค้ด C/C++ ในย่อหน้าเดียวกันจึงต้องกำหนดสัดส่วนเฉพาะทาง:

| บทบาท | Font Family | ขนาด (px) | Line Height | Weight | Letter Spacing & Rules |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Meta / Pin Tag / Keycap / Timestamp** | `--font-mono` / `--font-thai-looped` | `12` | `16` (`1.33`) | `400` | `0.01em` (ละตินเท่านั้น, ไทย `0em`), `tabular-nums`, Sentence case |
| **Caption / IPA Gloss / ข้อย่อย** | `--font-thai-looped` + `--font-mono` | `13–14` | `22` (`1.57`) | `400` | `0em` (ห้ามค่าติดลบเด็ดขาด), สัทอักษร IPA ใช้ฟอนต์ `IBM Plex Sans` / `JetBrains Mono` ที่รองรับ Unicode IPA ครบ |
| **Body เนื้อความบทเรียนและแชทเจ้ากบ** | `--font-sans` (`IBM Plex Sans Thai`) | `15–16` | `28` (`1.75`) | `400` | `0em`, เว้นระยะหลังย่อหน้า `16 px`, ไม่ตัดสระบน-ล่าง |
| **Nav Item / UI Label / Button** | `--font-sans` | `14` | `20` (`1.43`) | `500` | `0em`, Sentence case (ห้ามทำตัวพิมพ์ใหญ่ทั้งหมดแล้วถ่าง tracking), ไม่มีจุด `.` ปิดท้าย |
| **Code Editor (CodeMirror 6) & Inline Code** | `--font-mono` (`JetBrains Mono`) | `13.5–14` | `22` (`1.60`) | `400`–`500` | `font-variant-ligatures: none` ใน Editor เพื่อไม่ให้ `!=`, `<=`, `>>` รวมรูปจนผู้เรียนสับสน; `tabular-nums` ในเลขบรรทัด |
| **Section Heading / Card Title** | `--font-sans` | `18–20` | `28` (`1.40`) | `500`–`600` | `0em` สำหรับภาษาไทย |
| **Stat Figure / Voltage / XP Metric** | `--font-mono` | `28–32` | `32` (`1.00`) | `500` | `tabular-nums`, หน่วยและทศนิยมรูปแบบเดียวทั้งหน้า |
| **Page Title / Module Title** | `--font-sans` | `28–36` | `1.30` (ไทย) | `500`–`600` | ห้ามใช้น้ำหนัก `700` ถึง `900`, ห้ามทำตัวเอียง (`italic`) เพื่อเน้นคำ |

- **กฎภาษาไทยและงานวิชาการ:**
  1. ห้ามใช้ `font-style: italic` สำหรับการเน้นคำ (ทั้งไทยและอังกฤษ) ให้เปลี่ยนเป็นน้ำหนัก `500`/`600` หรือสี `--color-accent-ink` แทน
  2. ห้ามใช้เส้นประยาว Em Dash (U+2014) ในประโยคภาษาไทย ให้ใช้ทวิภาค (`:`), วงเล็บ `(...)`, หรือจัดโครงสร้างประโยคให้เป็นธรรมชาติ
  3. ข้อความสั้น ป้ายชื่อ ปุ่ม และหัวข้อต้องไม่มีเครื่องหมายอัศเจรีย์ (`!`) และไม่มีจุดมหัพภาค (`.`) ปิดท้าย

### 2.5 ระบบไอคอนและการเคลื่อนไหว (Iconography & Motion)

- **Iconography:**
  - ใช้ชุดไอคอน **`lucide-react` เท่านั้น**
  - ขนาดมาตรฐานมีเพียง 2 ค่า: **`16 px`** (ในแถวเมนู, ตาราง, การ์ด, ปุ่มขนาดเล็ก) และ **`18 px`** (ในแถบเครื่องมือ Top Bar หรือปุ่มเปิด Drawer) โดยล็อก **`strokeWidth={1.5}`** ทุกตัว
  - สีไอคอนต้องสืบทอดจาก Text Role (`--color-text-secondary` หรือ `--color-text-muted`) ยกเว้นสถานะ Semantic จริง (เช่น เครื่องหมายเตือน `circuit-alert`)
  - กล่องหุ้มไอคอนในรายการต้องกว้างเท่ากัน (`20×20 px`) และห่างจากป้ายชื่อ `8 px` เสมอ เพื่อให้ตัวอักษรขึ้นต้นตรงแนวเดียวกันทุกบรรทัด
  - **ห้ามใช้อีโมจิ (Zero Emoji)** แทนไอคอน ป้ายสถานะ หรือการตกแต่งหัวข้อเด็ดขาด
- **Motion:**
  - ใช้ Easing Curve เดียวทั้งระบบ: **`cubic-bezier(0.22, 1, 0.36, 1)`**
  - ระยะเวลา 3 ระดับ: Hover/Press/Toggle `150ms` · Popover/Menu/Tooltip `200ms` · Drawer/Bottom Sheet/Stage Entrance `320ms` (Stagger ระหว่างการ์ดไม่เกิน `40ms` สูงสุด 6 ใบ, ระยะลอยขึ้น `8px`)
  - การกดปุ่มตอบสนองด้วย `active:scale-[0.98]` เท่านั้น
  - ระบุชื่อพร็อพเพอร์ตีที่เปลี่ยนเสมอ เช่น `transition-colors duration-150` หรือ `transition-[transform,opacity] duration-200`
  - **ข้อห้ามเด็ดขาด:** ห้ามใช้ `transition-all`, ห้าม `animate-pulse`, ห้าม `animate-ping`, ห้าม `hover:scale`, ห้ามแอนิเมชันเด้งดึ๋ง (Bouncy Spring) และต้องรองรับ `prefers-reduced-motion: reduce` รวมถึงโหมด `Reduced Intensity` ของ `packages/mascot-jaokob`

---

## 3. สเปกคอมโพเนนต์การเรียนรู้และเกมมิฟิเคชันแบบ `/unslop` (Pedagogy & Gamification Specs)

หลักการสำคัญคือ **นำความสนุกแบบ Arcade และความแม่นยำแบบห้องแล็บมาผสานกัน โดยไม่ใส่ลูกเล่นกาสิโน** (ไม่มีไฟกะพริบ ไม่มีแถบสายรุ้ง ไม่มีกล่องสุ่ม หรือตัวเลขเด้งหลอกตา)

### 3.1 การ์ดอ้างอิงสะสมสไตล์ดาต้าชีต (Collectible IC-Datasheet Spec Cards)

ใช้สำหรับสะสมและทบทวนตัวดำเนินการ ชนิดข้อมูล และชิ้นส่วนวงจร (เช่น `CARD-OP-BITSHIFT`, `CARD-MEM-ALIGNMENT-44B`, `CARD-HW-RESISTOR-220`, `CARD-FSM-SOS` จาก [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md))

- **ภาพลักษณ์ (IC-Datasheet / Engineering Spec Card Aesthetic):**
  - ขนาดมาตรฐานในการ์ดกริด: `radius-card` (`12 px`), Padding `16 px`, พื้นหลัง `--color-bg-surface`, เส้นขอบ `--color-border-hairline`
  - มุมบนซ้ายมี **Pin-1 Notch & Catalog ID** (`CARD-OP-BITSHIFT`) ด้วยฟอนต์ `--font-mono` `12 px` สี `--color-text-muted`
  - มุมบนขวามีจุดสถานะความชำนาญ (Mastery Dot ขนาด `6 px` สีเดียวกับสถานะ หรือป้ายข้อความนิ่ง `E1` / `E3`)
  - พื้นที่กลางแสดง **Truth Table / Memory Bit Diagram / Resistor Color Band** ที่วาดด้วย SVG เรียบคม (ตัวอย่างเช่น แถบสีตัวต้านทาน `220 Ω` แดง-แดง-น้ำตาล-ทอง หรือบิต 8 ช่องของ `uint8_t`)
  - **Interactive Review Deck:** เมื่อกดการ์ดในโหมดทบทวน การ์ดจะสลับหน้า (Opacity/Transform 2D เรียบ `200ms` ไม่หมุน 3D หวือหวา) เพื่อถามคำถามสั้น 1 ข้อ พร้อมปุ่มตอบ "จำได้แม่น" / "ทบทวนอีกครั้ง" เพื่ออัปเดตคิว Spaced Repetition ใน Dexie.js

### 3.2 ป๊อปโอเวอร์คำอ่าน รากศัพท์ และเสียง IPA (Pronunciation & Etymology Inline Popover / Drawer)

ทุกคำศัพท์เทคนิคในบทเรียน (เช่น `pointer`, `volatile`, `interrupt`, `baud rate`, `pull-up`) มีเส้นขีดใต้แบบ Signature (เส้นประบางสี `--color-accent-ink` ความหนา `1 px`) เมื่อคลิกหรือกด Enter จะเปิด **Popover** (บน Desktop/Tablet กว้าง `360 px`) หรือ **Bottom Drawer** (บน Mobile) แสดงลำดับข้อมูลคงที่ 6 ชั้น:

1. **Word + Part of Speech:** คำศัพท์ภาษาอังกฤษ (`JetBrains Mono` / `IBM Plex Sans`, `18 px`, `500`) คู่ป้ายประเภทคำ (`noun` / `keyword`)
2. **IPA & Thai Phonetic:** สัทอักษรสากล (เช่น `/ˈpɔɪn.tər/`) ตามด้วยคำอ่านภาษาไทยที่ใช้ `--font-thai-looped` (`พอย-เทอะ`) เพื่อให้เห็นสระและวรรณยุกต์ชัดเจน
3. **Audio Play Control:** ปุ่มเล่นเสียงเดี่ยว (`16 px` Lucide `Volume2`) พร้อมปุ่มสลับความเร็ว `1.0x` / `0.75x` เรียกเสียงจาก Tier 1 Pre-generated `gemini-3.8-flash-tts` (หรือ Tier 2 Web Speech Fallback) ขณะเล่นแสดงเพียงแถบความคืบหน้าเส้นตรงบาง `2 px` สี `--color-accent-primary` (ห้ามทำกราฟแท่งกระโดด)
4. **Literal Root (รากศัพท์ตรงตัว):** ความหมายดั้งเดิมในภาษาอังกฤษ/ละติน (เช่น *point + -er = สิ่งที่ชี้ไปยังตำแหน่ง*)
5. **CS / IoT Meaning (ความหมายในระบบจริง):** นิยามเชิงวิศวกรรมพร้อมตัวอย่างสั้น 1 บรรทัด (เช่น *ตัวแปรที่เก็บแอดเดรสหน่วยความจำของตัวแปรอื่น*)
6. **History & Origin (ประวัติศาสตร์สั้น):** เกร็ดที่มา เช่น ยุค PDP-11 และ Dennis Ritchie ปี 1972 หรือเหตุผลที่สถาปัตยกรรม 32 บิตของ ESP32 ใช้ขนาดตัวชี้ 4 ไบต์

### 3.3 แผนที่ด่านและความก้าวหน้า (Stage Progression & Mastery Ledger)

- **Stage Track (Stage 0 ถึง Stage 8):** แสดงเป็นแถบขั้นตอนเชิงเส้นแนววิศวกรรม (Node วงกลม `8 px` เชื่อมด้วยเส้น Hairline `1 px` โดย Stage ปัจจุบันใช้จุดสี `--color-accent-primary`, Stage ที่ผ่านใช้สี `--color-semantic-pass`) ครอบคลุมตั้งแต่ `Stage 0: Silicon & Binary` จนถึง `Stage 8: Professor Defense`
- **Deterministic XP & Mastery Ledger:** แสดงคะแนนความเข้าใจเป็นตารางบัญชีสั้น (Ledger) ตัวเลข `tabular-nums` เช่น `ผ่านการจำลอง E3: 4/4 ด่าน`, `ยืนยันบอร์ดจริง E1: 2/4 ด่าน`, `การ์ดที่ปลดล็อก: 12/24 ใบ` แท่งความก้าวหน้าเป็นแถบสี่เหลี่ยมเรียบ `height: 6 px`, `radius: 4 px` ไม่มีสีรุ้งและไม่มีเอฟเฟกต์แสงวิ่ง
- **ตราประทับ "Professor Defense Seal":** เมื่อผู้เรียนผ่านการสอบอธิบายแบบ Feynman กับเจ้ากบได้คะแนน Rubric ≥ `8/10` (ประเมินด้วย `gemini-decision-1`) ระบบจะมอบตราประทับแบนสีเดียว (Flat Stamp SVG ใช้ลายเส้นเดียวกับ `lotus-mark.svg` และรหัสตรวจสอบ) บนใบบันทึกประจำด่าน

### 3.4 แผงผู้ช่วยเจ้ากบ (`<JaoKobTutorDock />`)

ออกแบบตรงตามสัญญา TypeScript และสถาปัตยกรรม State Machine 8 สถานะของ [jaokob-mascot-and-ai.md](../integration/jaokob-mascot-and-ai.md):
- **Placement & Proportion:**
  - Desktop (`≥ 1280 px`): แผงข้างขวาพับเก็บได้ กว้าง **`360 px`** (เมื่อพับเหลือ Floating Pill กว้าง `56 px` มุมขวาล่าง) ภาพตัวละครเจ้ากบขนาด `140×140 px` จมขอบล่างของหัวการ์ด ใช้ไฟล์หันซ้าย (`adult-neutral-left.webp`) เพื่อมองไปที่โค้ดและวงจรฝั่งซ้าย (**ห้ามใช้ CSS `scaleX(-1)`** ตามกฎ `mirrorAllowed: false`) และวางตำแหน่งด้วย `--jaokob-eye-anchor` (`0.22–0.23`)
  - Tablet (`768–1279 px`): Slide-over Drawer ด้านขวา (กว้าง `360 px`) เปิด-ปิดด้วยปุ่ม Top Bar หรือคีย์ลัด `Alt + J` / `Escape`
  - Mobile (`< 768 px`): Bottom Sheet 2 ระดับ (`40vh` สำหรับอ่านคำใบ้สั้นพร้อมเห็นโค้ด / `85vh` สำหรับแชทหรือ Feynman Defense) โดยย่อภาพเป็น Avatar `48×48 px` เมื่อคีย์บอร์ดมือถือเปิดขึ้น
- **Socratic Hint Stepper & Alert States:**
  - ปุ่มขอคำใบ้ 3 ขั้น (`Tier 1: แนวคิด` → `Tier 2: ชี้จุด` → `Tier 3: โครงย่อย`) แสดงเป็น Segmented Control เรียบ
  - สถานะ `circuit-alert`: เปลี่ยนเส้นขอบการ์ดเจ้ากบเป็น `2 px` สี `--color-semantic-error` แบบนิ่งสะอาด (ไม่มีการกะพริบ) พร้อมปุ่มลัดชี้ไปยังขา GPIO ที่มีปัญหา

---

## 4. เลย์เอาต์โต๊ะทดลองแบบ Responsive (Responsive Workbench Layouts)

ทุกหน้าจอต้องไม่มี Horizontal Scrollbar ที่ความกว้างทดสอบมาตรฐาน `1440 px`, `768 px`, และ `390 px` (ตรวจสอบผ่าน Playwright):

| จุดตัดหน้าจอ (Breakpoint) | โครงสร้างเลย์เอาต์ (Studio Architecture) | การจัดวางพื้นที่หลัก (Zones & Widths) | พฤติกรรม Navigation & Touch |
| :--- | :--- | :--- | :--- |
| **Desktop (`≥ 1280 px`)** | **3-Pane Learning Studio** (Shell สูง `100dvh` คุม `max-width: 1600 px` กึ่งกลาง, Top Bar สูง `56 px`) | 1. **ซ้าย (`240–260 px`, ยุบได้):** สารบัญบทเรียน Stage 0–8 และ Lexicon Index<br>2. **กลาง (Fluid `minmax(0, 1fr)` แบ่ง Reading / CodeMirror 6 + Circuit & Memory Workbench):** ปรับสัดส่วนได้ด้วย Resizer แนวตั้ง<br>3. **ขวา (`360 px`, พับได้):** `<JaoKobTutorDock />` | คีย์ลัดครบ (`Alt + J` เปิด-ปิด Dock, `Ctrl/Cmd + Enter` รันโค้ด), แถวเมนูสูง `32–36 px` |
| **Tablet (`768–1279 px`)** | **2-Pane Tabbed Studio** (Top Bar `56 px`, Sidebar สารบัญยุบเป็น Drawer ซ้าย) | 1. **ซ้าย (`45–50%`):** บทเรียนสองภาษา + การ์ดศัพท์/IPA<br>2. **ขวา (`50–55%`):** แท็บสลับระหว่าง `Code Editor` ↔ `ESP32 Circuit & Memory` ↔ `Serial & Test` | `<JaoKobTutorDock />` เป็น Slide-over Drawer ด้านขวา, แถบปุ่มควบคุมสูง `40 px` |
| **Mobile (`< 768 px`)** | **Stacked Single-Column Flow** (`Reading → Micro-Lab → JaoKob Sheet`) | เรียงแนวตั้งตามลำดับการอ่าน:<br>1. เนื้อหาบทเรียน + คำศัพท์กดฟังเสียง<br>2. Micro-Lab (CodeMirror 6 + สรุปพินวงจร/Serial แบบกระชับ 1 แผงต่อครั้ง)<br>3. `<JaoKobTutorDock />` แบบ Bottom Sheet | ทุกปุ่มและแถบแตะสูงอย่างน้อย **`44 px`**, ฟอนต์ในตัวแสดงพิน/โค้ดขนาดย่อไม่ต่ำกว่า **`11 px`**, ซ่อน Tachie ครึ่งตัวเมื่อคีย์บอร์ดขึ้น |

*(หมายเหตุหน้า `/docs` Portal บน Fumadocs v16: ใช้โครงสร้างมาตรฐานของ Fumadocs ที่แมปสีและฟอนต์จาก `tokens.css` เพื่อให้หน้าบทความและเอกสารสถาปัตยกรรมมีหน้าตาเป็นอันหนึ่งอันเดียวกับ Learning Studio)*

---

## 5. การดูแลระบบดีไซน์แบบไดนามิกและรายการตรวจ `/unslop` ใน CI

### 5.1 ท่อส่งข้อมูลโทเคนสู่หน้า `/docs/design-system` อัตโนมัติ (Dynamic Design System Sync)

เพื่อไม่ให้เอกสาร `DESIGN_SYSTEM.md` ล้าสมัยแยกขาดจากโค้ดจริง:
1. เมื่อนักพัฒนาหรือ Agent แก้ไข `packages/design-tokens/tokens.json` แล้วรัน `pnpm tokens:build`:
   - สคริปต์ `tools/docs/generate-tokens.mjs` จะสร้าง `packages/design-tokens/dist/tokens.css` (CSS Custom Properties + Tailwind `@theme`) และ `packages/design-tokens/dist/tokens-meta.json` (พร้อมผลคำนวณ WCAG Contrast Ratio จริงทุกคู่สี)
   - หน้าเว็บ `/docs/design-system` ใน `apps/web` (Fumadocs v16) จะอ่าน `tokens-meta.json` มาแสดง Swatch สี, Type Scale และ Token Table แบบ Live ตรงกับโค้ด 100%
2. **การบันทึกประวัติแบบไร้การชนกัน (Conflict-Free Timestamped Changelog):**
   - ทุกครั้งที่มีการเปลี่ยนโทเคนหรือคอมโพเนนต์มาตรฐาน ให้สร้างไฟล์บันทึกในโฟลเดอร์รายเดือน `docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md` พร้อมครบ 3 ฟิลด์เวลา (`timestamp`, `created_at`, `updated_at`, โซน `+07:00`) จากระบบ แล้วให้สคริปต์รวมเป็น `CHANGELOG.md` อัตโนมัติ (ดูรายละเอียดใน [RAW_INGESTION_AND_DYNAMIC_DOCS.md](../architecture/RAW_INGESTION_AND_DYNAMIC_DOCS.md))

### 5.2 รายการตรวจ `/unslop` อัตโนมัติใน CI (`pnpm verify:design`)

คำสั่งตรวจคุณภาพใน `tools/verify/` และกฎ Biome `2.6.10` (GritQL) จะตรวจสอบทุก Pull Request และผลผลิตของ AI Agent ตามเกณฑ์ของ `signs.md` ดังนี้:

- [ ] **No Slop Colors / Surfaces:** ไม่พบ `bg-gradient-`, `from-purple-`, `text-transparent bg-clip-text`, `shadow-[0_0_`, `drop-shadow` เรืองแสง, หรือ Blur Blob ใน JSX/CSS
- [ ] **No Banned Motion Classes:** ไม่พบ `animate-pulse`, `animate-ping`, `animate-bounce`, `hover:scale-`, หรือ `transition-all` ในโค้ดคอมโพเนนต์
- [ ] **Typography Guard:** ไม่พบคลาส `font-bold` (`700`), `font-extrabold` (`800`), `font-black` (`900`), `italic`, `uppercase tracking-widest`, หรือ `tracking-[-` บนข้อความขนาด `< 16 px`
- [ ] **4px Spacing & Nested Radius:** ไม่พบ Arbitrary spacing นอกกริด 4px (เช่น `mt-[13px]`, `p-[7px]`, `h-[31px]`) และมุมโค้งของ Child ใน Card ต้องสอดคล้องกับ `outer - padding ≥ 4 px`
- [ ] **Zero Emoji & Zero Dollar/LaTeX Policy:** ไม่พบอีโมจิใน UI labels/headers, ไม่พบเครื่องหมายสกุลเงินดอลลาร์ (U+0024) ซ้อนในนิพจน์คณิตศาสตร์หรือเอกสาร และไม่พบรหัส LaTeX (คำสั่งขึ้นต้นด้วย backslash สำหรับลูกศร, เศษส่วน, หรือจัดรูปสมการ) ให้ใช้สัญลักษณ์ Unicode (`→`, `⇒`, `×`, `÷`, `±`, `≤`, `≥`, `≠`, `≈`, `Ω`, `⁰¹²³`, `₀₁₂₃`) แทนทั้งหมด
- [ ] **Lucide & Layout Integrity:** ไอคอนทั้งหมดนำเข้าจาก `lucide-react` ขนาด `16` หรือ `18 px`, `strokeWidth={1.5}` เท่านั้น; ทดสอบ Playwright ที่ `1440 px`, `768 px`, `390 px` แล้วไม่มี Horizontal Scrollbar (`scrollWidth <= clientWidth`)
- [ ] **WCAG AA Contrast Gate:** สคริปต์ `tokens:verify` ยืนยันค่า Contrast ของคู่สี `text-primary`, `text-secondary`, `text-muted`, `accent-primary`, และสี Semantic ทุกตัว ≥ `4.5:1` ทั้ง Light Mode และ Dark Mode
- [ ] **Template Check (ตัวตนเฉพาะตัว):** หากนำชื่อแพลตฟอร์มออก หน้าจอยังคงสื่อสารโลกของ *โต๊ะทดลองอิเล็กทรอนิกส์และสมุดบันทึกภาคสนามวิศวกรรม* ผ่าน Moment 1 (ESP32 + Memory Trace), Moment 2 (JaoKob Stage) และ Signature (Logic Trace & Pin Tag) ได้อย่างชัดเจน ไม่ซ้ำซากกับเทมเพลตทั่วไป

---

## 6. ส่วนขยาย Design System v2 (Evolution, Not Demolition · `PHASE-02.6`)

ส่วนนี้ขยายมาตรฐาน §§1–5 เพื่อปิดปัญหา UX/UI ที่พบจากการตรวจหน้าจริง (`1440×900` และ `390×844`) โดยคงโทเคนสี WCAG `62` คู่, โหมด Paper/Oscilloscope และกติกา `/unslop` เดิมไว้ครบทั้งหมด

### 6.1 Global Interactive Affordance (Tailwind v4 Base Layer)
- เนื่องจาก Tailwind v4 Preflight ตั้งค่า `button { cursor: default }` จึงต้องประกาศกฎระดับ `@layer base` ใน `apps/web/app/globals.css`:
  - `button:not(:disabled), [role="button"]:not([aria-disabled="true"]), summary, select, input[type="range"]` → `cursor: pointer;`
  - `button:disabled, [aria-disabled="true"]` → `cursor: not-allowed;`
- เป้าหมายตรวจรับ: `0` ปุ่มที่เปิดใช้งานอยู่แสดง `cursor: default` พร้อม Hover/Focus ring ภายในพาเลตเดิมทุกปุ่ม

### 6.2 Fluid Engineering Tables & Scroll-Cue Standard
- ยกเลิกกฎตายตัว `.prose :is(th, td) { min-width: 80px }` ที่ตัดคอลัมน์ตาราง 9 ช่อง (Desktop) และ 5 ช่อง (Mobile)
- ใช้คอลัมน์ยืดหยุ่น (`min-width: 0; padding: 8px 10px; font-variant-numeric: tabular-nums;`), เส้นแบ่ง `--color-border-strong` ที่อ่านชัดกว่า 8%, แถบสลับพื้นผิวบางเบา และแสดงตัวบอกทิศเลื่อนแนวนอน (quiet fade/scroll cue) เฉพาะเมื่อตารางกว้างเกินกล่องโดยไม่ผิดกฎ `/unslop`

### 6.3 Responsive Diagrams & Collision-Free SVG Spec
- คงฐาน `viewBox` กว้าง `360` หน่วยและ `fontSize={14}` เพื่อให้ตัวอักษรที่เรนเดอร์จริงไม่ต่ำกว่า `11 px` บนจอมือถือ
- ขยายเพดานแสดงผลของ `Frame.tsx` จาก `max-w-[400px]` เป็น `max-w-[560px]` เพื่อให้แผนภาพหายใจสมดุลในคอลัมน์อ่าน `624 px`
- **`TimingDiagram` Non-Collision:** วาดเส้น event marker แต่ละเหตุการณ์เป็น `<path data-slot="marker" ... />` เดียวที่เว้นช่วงตรงแถบชื่อสัญญาณ เพื่อไม่ให้เส้นประผ่าตัวหนังสือ (เช่น `"GPIO 4"`)
- **`PinoutWiringDiagram` Compact Rhythm:** จัดระยะ `GAP`/`PAD` และรวม `detail · caution` ในบรรทัดเดียวกันเมื่อพอดี เพื่อย่อความสูงผัง 8 ขาจาก `845 px` ลงมาให้สแกนจบในหน้าจอเดียว (`≤ 520 px`)

### 6.4 Studio Ergonomics, Focus Mode & Lesson-Scoped Bench
- **Focus Mode:** เพิ่มปุ่มสลับสัดส่วน (`ปกติ` / `ขยายโต๊ะทดลอง` / `โหมดอ่านเต็มจอ`, ขนาด `≥ 44×44 px` บนมือถือ) โดยค่าเริ่มต้นบน `1440×900` ยังคงให้ `stdout` และ `LED1` อยู่เหนือเส้นพับ `900 px`
- **Scrollspy:** แถบนำทางชั้นเรียนแบบ sticky (`1 ที่มา .. 5 อธิบายกลับ`) ใช้ `IntersectionObserver` ไฮไลต์ชั้นที่กำลังอ่านจริง
- **Call Stack First:** ใน `MemoryView` แสดงกล่องตัวแปร `Call stack` ก่อน `ExecutionFlowView` และซ่อนกล่อง Stack↔Heap อัตโนมัติเมื่อโค้ดยังไม่ใช้ Pointer/Heap (Wave 16)
- **Lesson-Scoped ESP32 Bench:** `Esp32Breadboard` รองรับ optional prop `requiredPins` เพื่อยกอุปกรณ์ที่ใช้ในบทนั้นขึ้นด้านบนและพับอุปกรณ์ที่ยังไม่ใช้ไว้ใต้ `<details>` `"อุปกรณ์อื่นบนบอร์ด"`

### 6.5 Mobile Safe Clearance & CodeBlock Copy Polish
- บนหน้าจอที่ปุ่ม Copy ลอยมุมขวาของ CodeBlock ให้เว้น `padding-right: 56px` บน `.prose figure pre` ทุกขนาดหน้าจอที่มีโอกาสทับบรรทัดเดียว (เช่น `int isLeap = ...`)
- จัดระยะขอบล่างและด้านขวาบนมือถือไม่ให้ปุ่ม `.jk-pill` บังเนื้อความบทเรียนหรือคอลัมน์ขวาของตาราง

### 6.6 Learner-Friendly Copy, Quiet Evidence Honesty & Calm Codex Toast
- ล้างคำศัพท์ระบบภายใน (`executionProfile`, `Track ...`, `CARD-*`, `"ชิ้นส่วน cp-"`) ออกจากคอมเมนต์โค้ดตั้งต้นและป้ายหลักของผู้เรียน คงความซื่อสัตย์ของหลักฐาน `E1`–`E3` ไว้ใน tooltip, ผลตรวจ, สมุดบันทึกแล็บ และโหมด `ลงลึก`/`มืออาชีพ`
- **Calm Codex Toast (Wave 16):** การแจ้งเตือนปลดล็อกความรู้ใหม่ใน `/codex` ใช้แถบนิ่งมุมล่างชั่วคราว ไม่มีเสียง ไม่มี confetti และเคารพ `prefers-reduced-motion`

---

## 7. ส่วนขยาย Design System v3: "Precision Instrument & Tactile Workbench" (`PHASE-03.5` · Wave 27.5 · `DR-P35-DS3-001 rev 1.1 · Owner Ratified`)

ส่วนนี้ขยายมาตรฐาน §§1–6 (คงความเข้มงวดของ `/unslop`, `unslop.grit`, `unslop-css.grit` และ WCAG 2.1 AA/AAA ครบ 100%) เพื่อยกระดับแพลตฟอร์มจากความรู้สึกระนาบแบนของกระดาษแปะเว็บ ไปสู่ **เครื่องมือวัดวิศวกรรมที่จับต้องได้คู่สมุดบันทึกภาคสนาม** โดยกำหนดเป็น **Wave 27.5 (`FR-P35-DS3-001`)** คั่นหลังปิด Wave 27 และก่อนเข้า Wave 28

### 7.1 ทิศทาง 5 บรรทัดฉบับ v3 และสถาปัตยกรรม 2 โซน (Dual-Zone Surface Model)

1. **Product:** แพลตฟอร์มฝึกเขียนภาษา C และ Embedded IoT จากศูนย์สู่ระดับศาสตราจารย์สำหรับนิสิตวิศวกรรมไทย รวมบทเรียนสองภาษา, `<MachineTheater />`, ตัวแกะรอยหน่วยความจำ, บอร์ด ESP32 จำลอง และมาสคอตเจ้ากบไว้ในโต๊ะทดลองเดียว
2. **Character (v3):** `แม่นยำแบบเครื่องวัด, กดติดมือ, อ่านสบายตา` (`instrument-grade, tactile, calm` · โทนวิศวกรจริงจัง ไม่ใช่เกมจ๋า)
3. **World (Dual-Zone Separation):** แยกพื้นที่อย่างชัดเจน 2 โซนเพื่อไม่ทำลายความสงบของหน้าอ่านบทความ:
   - **Reading Spine (สมุดบันทึกภาคสนาม):** พื้นหลัง `bgCanvas` (`#F7F4EE` Light / `#121417` Dark · ล็อกตรงกับ E2E เดิม), ข้อความ ตาราง และโค้ดบล็อกยังคงเรียบสงบ **ห้ามซ้อนเงาการ์ดหลายชั้น** และไม่มีลวดลายกริดใต้ย่อหน้า
   - **Instrument Stage & Tactile Workbench (หน้าปัดเครื่องมือวัด):** การ์ดเลือกแทร็ก, โต๊ะทดลอง, `<MachineTheater />`, `<BuildPipelineTheater />`, `FlowchartView`, `PointerDiagram`, `Frame`, `Explorables` และ `Esp32Breadboard` ใช้ Surface Step ที่คมขึ้น + Neutral Physical Elevation ชั้นเดียว + ขอบ Bezel ละเอียด + พื้นผิวกริดจุดวิศวกรรมแบบ SVG (`16×16 px` pitch) เพื่อแยกส่วนอ่านกับส่วนทดลองได้ทันทีในพริบตา
4. **Moments (3 จุดโฟกัสหลัก):** (1) โต๊ะทดลอง ESP32, Memory & `<MachineTheater />` Stage (สีมาจากสัญญาณไฟฟ้าและบัสข้อมูลจริง), (2) เวทีติวเตอร์เจ้ากบพร้อมลายเส้นบึงบัว, และ (3) **Expandable Instrument Canvas** ที่กดขยายแผนภาพ Flow/Circuit/Pointer เป็น Modal เต็มจอได้
5. **Signature:** คงเอกลักษณ์เดียวเดิมคือ **เส้นสัญญาณ Logic Trace & Pin Tag ประจำจุด** (`GPIO 23` · `E1–E3` · เส้นขีดใต้คำศัพท์ IPA)

### 7.2 แผนโทเคน v3: Surface Separation, Neutral Physical Elevation & Fine Bezel (แกน A · Option A Ratified)

*(หมายเหตุ: ค่าใน §§2.1–2.5 ยังคงเป็น SSOT ที่ตรงกับ `packages/design-tokens/tokens.json` ปัจจุบันจนกว่า Worker Wave 27.5 จะอัปเดต `tokens.json`, `packages/design-tokens/src/index.ts`, `tools/docs/generate-tokens.mjs` และ §2 พร้อมกันในรอบเดียวเพื่อให้ `packages/design-tokens/src/index.test.ts` และ `/docs/design-system` ซิงก์ 100%)*

| บทบาทโทเคน v3 | ปลายทาง CSS / Token Key | ค่าอนุมัติ Light (Paper Workbench) | ค่าอนุมัติ Dark (Oscilloscope) | เงื่อนไข `/unslop`, Zero-Bloat & E2E Lock |
| :--- | :--- | :--- | :--- | :--- |
| **Canvas (ล็อกคงเดิม)** | `bgCanvas` | `#F7F4EE` (คงเดิม) | `#121417` (คงเดิม) | ล็อกตรงกับ `tests/e2e/responsive.spec.ts` |
| **Surface (Option A อนุมัติ)** | `bgSurface` | `#FFFFFF` (ปรับจาก `#FDFBF7`) | `#1B1F26` (ปรับจาก `#181B20`) | ตัดชัดบน `bgCanvas`, ตรวจ WCAG AA ≥ `4.5:1` / `textPrimary` AAA ≥ `7.0:1` |
| **Raised (Option A อนุมัติ)** | `bgRaised` | `#EFE9DF` (คงเดิม) | `#252B35` (ปรับจาก `#22262D`) | แยกชั้นจาก `bgSurface` ชัดขึ้นในโหมดมืด |
| **Fine Control Bezel Border** | `colorMix.borderBezel` (`--color-border-bezel`) | `textPrimary` `16%` | `textPrimary` `16%` | เส้นขอบคมละเอียด `1 px` (ไม่หนาเทอะทะ) แยกปุ่มจาก `borderHairline` `8%` |
| **Instrument Grid Dot** | `colorMix.gridDot` (`--color-grid-dot`) | `textPrimary` `8%` | `textPrimary` `10%` | ใช้เฉพาะใน SVG `<pattern>` `16×16 px` **ห้ามใช้ CSS `radial-gradient` (`unslop-css.grit` บล็อก gradient ทุกชนิด)** |
| **Card Elevation (Single Layer)** | `elevation.*.card` (`--elevation-card`) | `0 1px 2px rgba(28, 25, 21, 0.06)` | `inset 0 1px 0 rgba(236, 239, 244, 0.07)` | เงาชั้นเดียวคมชัด, ห้ามซ้อนเงาหลายชั้น, `0` glow (`0 0 blur`) |
| **Tactile Control Bezel (`≤ 2 px`)** | `elevation.*.control` (`--elevation-control`) | `0 1px 0 rgba(28, 25, 21, 0.08), inset 0 -2px 0 rgba(28, 25, 21, 0.12)` | `inset 0 1px 0 rgba(236, 239, 244, 0.11), inset 0 -2px 0 rgba(0, 0, 0, 0.45)` | สันล่างกายภาพ **`≤ 2 px`** สไตล์สวิตช์ Braun/Oscilloscope, ห้ามปุ่มนูน `3–4 px` แบบเกมมือถือ |
| **Pressed Control State** | `elevation.*.controlPressed` (`--elevation-control-pressed`) | `inset 0 1px 2px rgba(28, 25, 21, 0.14)` | `inset 0 1px 2px rgba(0, 0, 0, 0.50)` | ใช้คู่กับ `active:translate-y-px` และ `active:scale-[0.98]` |
| **Recessed Stage Well** | `elevation.*.stage` (`--elevation-stage`) | `inset 0 1px 2px rgba(28, 25, 21, 0.06)` | `inset 0 1px 2px rgba(0, 0, 0, 0.35)` | บ่อลึกของ Instrument Canvas ไร้ blur หนัก |

- **ความสอดคล้องของ `@cp/circuit-sim` (`DR-W2-002`):** `packages/circuit-sim/src/elements/styles.ts` คงรูปแบบ inline `CSSProperties` (ไม่เพิ่ม Tailwind เข้าแพ็กเกจ) แต่ดึง `var(--elevation-card)`, `var(--elevation-control)`, `var(--elevation-stage)` และ `var(--color-border-bezel)` จากชุดโทเคนเดียวกัน พร้อมจุดกริด SVG `16×16 px` ใน `BoardSvg`

### 7.3 Shared Tactile UI Primitives & Button Ergonomics (แกน B · Option A Ratified)

สกัดคอมโพเนนต์กลางขนาดกะทัดรัดใต้ `apps/web/components/ui/` เพื่อลดการคัดลอกสตริงคลาสปุ่มซ้ำกว่า 30 ไฟล์ และยกระดับความง่ายในการกด:

1. **`Button` / `controlClass` (แยกน้ำหนัก Primary 2 บริบทชัดเจนตาม Option A + Bezel กายภาพ `≤ 2 px`):**
   - **Hero CTA (`เริ่มเรียน Stage 0` หน้าแรก):** ใช้ **`bg-ink-primary text-canvas`** เพื่อบุคลิกสุขุมจริงจัง + `--elevation-control` (ขอบล่าง `≤ 2 px`) + `active:translate-y-px`, ความสูงขั้นต่ำ Mobile `44 px` (`min-h-11`), Desktop/Tablet **`44 px`**
   - **Workbench Primary Action (`รันโค้ด`):** ใช้ **`bg-accent text-on-accent`** เป็นจุดสั่งงานหลักเพียงจุดเดียวของหน้าโต๊ะทดลอง + `--elevation-control` (ขอบล่าง `≤ 2 px`) + `active:translate-y-px`, ความสูงขั้นต่ำ Mobile `44 px`, Desktop/Tablet **`40–44 px`** (`min-h-10` / `min-h-11`)
   - **Secondary (`ตรวจชุดทดสอบ`, `ถัดไป/ย้อนกลับ`, `ฟังเสียง`, `ขยายเต็มจอ`):** พื้น `bg-surface` / `bg-raised`, ขอบละเอียด `1 px` `border-bezel` (`16%`), มี `--elevation-control` (`≤ 2 px`), Hover เปลี่ยนขอบเป็น `border-accent`, ความสูงขั้นต่ำ Mobile `44 px`, Desktop/Tablet **`36–40 px`** (`min-h-9` / `min-h-10`)
   - **Subtle (`คืนโค้ดตั้งต้น`, ลิงก์ TopBar, ปุ่มปิด Dialog):** ไร้เงาตอนนิ่งเพื่อคง Chrome เงียบสงบ, แสดง `bg-raised` เมื่อ Hover, ความสูงขั้นต่ำ Mobile `44 px`, Desktop/Tablet **`36 px`** (`min-h-9`)
   - **ข้อห้ามสไตล์ปุ่ม:** ล็อกขอบล่างกายภาพไม่เกิน **`2 px`** สไตล์สวิตช์เครื่องมือวัด Braun / Oscilloscope **ห้ามทำปุ่มนูนหนา `3–4 px` แบบเกมมือถือ (เช่น Duolingo)** และยกเลิกปุ่มเตี้ย `32 px` บน Desktop (`FocusSwitch` และ `ThemeToggle` ปรับขึ้นเป็น `36 px` `min-h-9` / `size-9`)
2. **`SegmentedControl`:** รางพื้นลึก `bg-deepest border-hairline` + ตัวเลือกที่ active ลอยด้วย `bg-surface text-ink-primary border-bezel shadow-[var(--elevation-card)]` (ใช้ร่วมกันใน `FocusSwitch`, `ThemeToggle`, `HomeEntry`, `WorkbenchEditorPane`, `WorkbenchResults`, `explorables/ui.tsx`, `CardDeck`)
3. **`SurfaceCard`:** ใช้ `--elevation-card` ชั้นเดียวเฉพาะการ์ดหลักและแผงเครื่องมือ (ห้ามซ้อนการ์ดมีเงาใน Reading Spine) และเพิ่มขอบเลือก `border-accent ring-1 ring-accent` เมื่อการ์ดถูกเลือก
4. **`HomeEntry` Stage Rail Ergonomics:** ขยายวงกลมด่านจาก `size-5` (`20 px` ชิด `gap-0`) เป็น **`size-6` (`24 px`) บน Mobile** (`11 × 24 = 264 px < 300 px` พอดีจอ `390 px` พร้อมเส้นเชื่อม `0` overflow) และ **`md:size-7` (`28 px`) บน Desktop/Tablet** (หรือ `size-6` บนการ์ดครึ่งแถว + `size-7` บนการ์ดเต็มแถว) โดยยังล็อกปุ่ม CTA บน `/` ให้อยู่เหนือเส้นพับ `< 900 px`

### 7.4 Instrument Canvas Stage, Conditional Expand Full-View Modal & Visual Grammar Contract (แกน C & D · Conditional Option A Ratified)

1. **`<InstrumentStage />` & `Dialog variant="stage"` (Conditional Option A เพื่อลดความรก):**
   - ห่อหุ้มสื่อภาพและวงจรด้วยบ่อพื้นผิว `bg-deepest` + `--elevation-stage` + **SVG `<pattern>` จุดกริด `16×16 px` (`var(--color-grid-dot)`, `useId()` ป้องกัน ID ชนกัน)**
   - ขยายความกว้างสูงสุดของแผนภาพที่ไม่ติดเพดาน `oneScreen`: `Frame.tsx` จาก `max-w-[560px]` → **`max-w-[680px]`** (คง `max-h-[520px]` เมื่อ `oneScreen={true}` เพื่อผ่าน `ergonomics.spec.ts`), `PointerDiagram` และ `FlowchartView` จาก `max-w-[440px]` → **`max-w-[600px]`**
   - **เงื่อนไขการติดปุ่ม `ขยายเต็มจอ` (`Dialog variant="stage"`, `md:max-w-[1120px] md:max-h-[88dvh]`, APG focus-trap + `Escape` + return-focus):**
     - **ติดถาวรบน 5 เวทีโต้ตอบหลัก:** `FlowchartView`, `PointerDiagram`, `<MachineTheater />`, `<BuildPipelineTheater />`, และ `Esp32Breadboard`
     - **ใน `Frame.tsx` (แผนภาพในบทเรียน):** แสดงเป็น **ปุ่มไอคอนเงียบ ๆ** (`Maximize2Icon` `size={16}` `strokeWidth={1.5}` + `aria-label="ขยายแผนภาพเต็มจอ"`, ไม่ใส่ป้ายข้อความยาวซ้ำทุกภาพ) **เฉพาะแผนภาพที่สูงหรือแน่นจริง** (เช่น `height >= 260` หรือมี label ซับซ้อน) พร้อมคง hit-area **`≥ 44 px`** บนมือถือ
     - **ไม่ติดบนวิดเจ็ตขนาดเล็ก:** ยกเว้น `IpoPlanner` และ `CompareCode` เพื่อลดความรกของปุ่ม
2. **Visual Grammar Contract (ภาษาภาพเดียวสำหรับสื่อ Waves 27–32 ทั้งหมด รวมถึง `/map`, `/reference`, `Stage -1`, `/arena`, `18 Flat SVG Medals` และบทเรียน `Contract v3` ≥ 10 หน่วย/บท):**
   - **Signal Color Semantics:** `paint.accent`/`paint.tint` = โฟกัส/เส้นทางกำลังรัน/ตัวชี้; `paint.high` = ลอจิก `HIGH` `3.3 V` / เงื่อนไข; `paint.low` = `LOW` `0 V` / `GND`; `paint.pass` = ผ่าน/`E1`; `paint.warn` = คำเตือน/`E3`/ISR; `paint.error` = อันตราย/Error/Dangling
   - **Colorblind-Safe Dual Encoding:** ทุกสถานะต้องมีรูปทรง เส้นประ หรือป้ายข้อความกำกับคู่สีเสมอ (เส้นเดินจริงทึบ `2.5 px`, เส้นไม่เดินประ `3 4`, ลอจิกมีป้าย `1/0`, ผ่าน/พังมีไอคอนหรือคำกำกับ)
   - **4-Level Stroke Scale:** `1 px` (กรอบรอง/ตาราง), `1.5 px` (กรอบอุปกรณ์/Lucide icons), `2 px` (สายวงจร/คลื่นสัญญาณ/บัส), `2.5 px` (เส้นทางที่กำลังรันจริง); วาดหัวลูกศรด้วย `<polygon>` เสมอ ห้าม `<marker id>`
   - **Typography & Non-Collision:** ฐาน `fontSize={14}` บน `viewBox` `360–400` (`minFontPx ≥ 11 px` บน `390 px`), ตัดคำไทยผ่าน `wrap()`/`clip()` ใน `apps/web/lib/svg.ts`, เส้น marker ห้ามทับข้อความ, และทุกชิ้นเรียงลำดับ Header → Instrument Canvas → Status/Legend Footer เหมือนกันทั้งเว็บ
   - **Flat SVG Medals (Wave 28):** ลายเส้น `strokeWidth={1.5}` สไตล์เดียวกับ `lotus-mark.svg`, โทนสีจากโทเคนเท่านั้น, ไม่มีสีรุ้ง ไม่มีเงาเรืองแสง ไม่มี 3D กาสิโน

### 7.5 กฎน้ำหนักเบาไร้ Bloat (Zero-Bloat Performance Rule) และโทนวิศวกรจริงจังเชื่อมสู่ Wave 28 (Anti-Kiddie / Engineering-First Containment)

1. **Zero-Bloat / เบาและลื่น (ห้ามโหลดเครื่อง):**
   - **ห้ามใช้ `backdrop-filter: blur(...)` หนัก ๆ** (ฉากหลัง Modal ใช้ทึบโปร่งแสง `bg-deepest opacity-60` ตาม `Dialog.tsx` เดิม)
   - **ห้ามซ้อน `box-shadow` ฟุ้งหลายชั้น** (ทุก elevation ใช้เงาชั้นเดียวคมชัดหรือ `inset` hairline)
   - **ห้าม JS animation loop (`requestAnimationFrame` ที่วิ่งค้าง) หรือ particle effect** ใด ๆ; มิติและสัมผัสทั้งหมดต้องมาจาก surface step, SVG `<pattern>` `16×16 px` และ border/bezel token ล้วน ๆ
2. **Anti-Kiddie / Engineering-First Containment (บังคับใช้ต่อเนื่องใน Wave 28 `FR-P35-GAME-001`):**
   - **แยกพื้นที่เรียนออกจาก Gamification เด็ดขาด:** ในหน้าอ่านบทเรียน (`/learn/...`) และ Workbench หลัก **ห้ามวางตัวเลข XP, Daily Streak หรือเหรียญรางวัลปะปนเด็ดขาด** หน้าเรียนและ Workbench แสดงเฉพาะหลักฐานทางวิศวกรรมจริงเท่านั้น (`ผ่านชุดตรวจ`, ระดับหลักฐาน `E1–E3`, ตรา `Professor Defense`, และสถานะด่าน)
   - **รวมศูนย์ความก้าวหน้าในหน้าเฉพาะทาง:** XP, 8 Engineering Ranks, 5-Axis Mastery Radar, 18 Flat SVG Medals และ Daily Streak + Freeze Shield ให้เก็บไว้เฉพาะในหน้าความก้าวหน้าเฉพาะ (`/map` หรือ `/progress`)
   - **Quiet Study Mode & Sound Off by Default:** ผู้เรียนต้องเปิด **Quiet Study Mode** เพื่อซ่อนตัวเลข XP/Streak/Medals ทั้งหมดได้ตลอดเวลา และระบบเสียง feedback ต้อง **ปิดเป็นค่าเริ่มต้น (`soundEnabled: false`)**

### 7.6 เกณฑ์ตรวจรับ Wave 27.5 (`FR-P35-DS3-001`)

- **Above-the-Fold Lock (`1440×900`):** ปุ่ม CTA `"เริ่มเรียน Stage 0"` บน `/`, ผล `stdout` Stage 0 และ `LED1` ของ `IOT_STAGE0` (ใต้คำเตือน `floating-input`) ยังอยู่เหนือเส้นพับ `< 900 px` ทั้งหมด
- **Side-by-Side Before/After Live Visual QA:** ตรวจจับภาพเปรียบเทียบ 3 ขนาดจอ (`1440×900`, `768×1024`, `390×844`) ครบ Light & Dark (และรองรับ Looped Thai / Colorblind-Safe ใน Wave 28): `0` console errors, `0` horizontal overflow, `>= 44 px` Mobile touch targets
- **Guardrails:** `0` new npm dependencies, `0` `backdrop-filter: blur`, `0` Biome `unslop.grit` / `unslop-css.grit` diagnostics, WCAG `62+` pairs `0` failures (`≥ 4.5:1` AA, `textPrimary ≥ 7.0:1` AAA), worker `< 200 KB` gzipped, `buildPreviewRegistry` `< 120 KB` gzipped, max per-page raw JSON `< 120 KB`
