---
title: "Curriculum Syllabus SSOT (v1.0-ready): 1 Core Standard C + Multi-Track (University C & ESP32 IoT) · 3 Mastery Tiers (Stage 0–8)"
timestamp: "2026-12-27T23:29:26+07:00"
created_at: "2026-12-04T23:50:33+07:00"
updated_at: "2026-12-27T23:29:26+07:00"
version: "3.1.0"
status: "active"
owner: "main-director"
language_id: "c-cpp"
tracks:
  - "nu-303203"
  - "university-c"
  - "iot"
total_study_hours: 36.0
phase_1_scope: "Stage 0–3 · Dual-Track (university-c + iot) · 3 Mastery Tiers"
sources:
  - "ACM/IEEE-CS/AAAI CS2023 (SDF, AR, FPL, NC)"
  - "Harvard CS50x (Introduction to Computer Science)"
  - "MIT 6.087 (Practical Programming in C) & MIT 6.004 (Computation Structures)"
  - "Nand2Tetris (Nisan & Schocken)"
  - "Kernighan & Ritchie, The C Programming Language (2nd Ed.)"
  - "ISO/IEC 9899 (C11/C23), ISO/IEC 14882 (C++20), cppreference.com, C++ Core Guidelines"
  - "Thai University Computer Programming C Syllabus (stdio.h, ASCII, Control Flow, Modular Functions, Arrays/Pointers)"
  - "Espressif ESP32 Technical Reference Manual & Arduino-ESP32 Core 3.x Docs"
  - "../integration/sensor-network-hardware-map.md"
  - "../sprints/2026-12-04-phase-01-ssot.md"
---

# Curriculum Syllabus SSOT (`v1.0-ready`): 1 Core Standard C + Multi-Track + 3 Mastery Tiers

> **สถานะเอกสาร:** `v1.0-ready` — ปรับโครงสร้างตามทิศทาง **"1 Core Standard C · Multi-Track (`university-c` + `iot`) · 3 Mastery Tiers"** เพื่อรองรับนิสิตมหาวิทยาลัยไทยทุกสาย (ไม่ต้องบังคับต่อวงจร IoT ทุกบท) โดยยังคงโครงสร้าง 5 ชั้นและการขยายข้ามภาษา (`C/C++ ↔ Python ↔ Java ↔ Rust`) ตาม [REPO_ARCHITECTURE.md](../architecture/REPO_ARCHITECTURE.md)

เอกสารนี้เป็น **แหล่งความจริงเดียวด้านหลักสูตร (Content Canon)** สำหรับทั้ง Coding Agent และ Curriculum Author ในคลัง `computer-programming/` ห้ามแต่งเนื้อหา โจทย์ หรือตัวเลขสเปกนอกกรอบนี้

---

## 1. สถาปัตยกรรมหลักสูตร: 1 Core · Multi-Track · 3 Mastery Tiers

### 1.1 การแยกแกนกลางและสายงาน (Core + Multi-Track Contract)

| เลเยอร์เนื้อหา | พาธใน `content/languages/c-cpp/` | `workbenchMode` | กลุ่มผู้เรียนเป้าหมาย | จุดเด่นของ Workbench |
| :--- | :--- | :---: | :--- | :--- |
| **Core Foundations** | `foundations/` + `history/` + `lexicon/` | ใช้ร่วมกันทุก Track | ผู้เรียนทุกสาย | รากฐานเลขฐาน หน่วยความจำ ตัวดำเนินการ โครงสร้างควบคุม และคลังศัพท์ IPA ชุดเดียวกัน |
| **Track 1: Standard C (ม.ไทย)** | `tracks/university-c/` | `"code-and-memory"` | นิสิตวิศวะ / วิทย์-คอม / ผู้เรียนเริ่มจากศูนย์ที่ไม่ต้องต่อวงจร | ซ่อนแผง Breadboard → แสดง **CodeMirror 6 + Stdin/Stdout Console (`stdio.h`) + Stack/Memory & ASCII Visualizer** |
| **Track 2: Embedded IoT (ESP32)** | `tracks/iot/` | `"code-and-circuit"` | นิสิตสาย Embedded / Sensor Networks / Maker | แสดง **CodeMirror 6 + Memory/Bitwise Tracer + Virtual ESP32 Bench (`@wokwi/elements`) + DC Solver + `diagram.json` Export** |

### 1.2 ระบบ 3 ระดับความลึกในบทเรียนเดียว (3 Mastery Tiers per Stage)

ทุกบทเรียนใน **Stage 0–3** เปิดให้ผู้เรียนเลือกสลับหรือไต่ระดับได้ในหน้าเดียวกันโดยไม่แยกเนื้อหาหลักซ้ำซ้อน:

| ระดับ (Mastery Tier) | กลุ่มเป้าหมาย | องค์ประกอบหลักในบทเรียน | เงื่อนไขผ่านระดับ |
| :---: | :--- | :--- | :--- |
| **Tier 1: Zero-to-Pass** | ไม่มีพื้นฐาน / ต้องการเข้าใจแกนเพื่อสอบผ่านวิชา ม.ไทย | Layer 1 (`history` สั้น) + Layer 2 (`lexicon` IPA) + Layer 3 (`mentalModel`) + **PRIMM (Predict → Run → Investigate / Parsons เรียงบล็อกโค้ด)** + โจทย์คลาสสิก ม.ไทย (`printf`/`scanf`, ตัดเกรด, ASCII `A–Z`, เมนู ATM, ฟังก์ชันย่อย) | ผ่าน Predict + Parsons + Modified Lab พื้นฐาน |
| **Tier 2: Solid Builder** | ต้องการเขียนแล็บและทำโปรเจกต์ได้จริงด้วยตัวเอง | **PRIMM (Make)** เขียนโค้ดเต็มไฟล์ตั้งแต่ต้น + ด่านดักจับ **Canonical Misconceptions** + ชุดทดสอบ `tests.json` (`E3`) ครบทุกเคส | ผ่าน `tests.json` 100% → ปลดล็อก **IC-Datasheet Spec Card** |
| **Tier 3: Career / Zero-to-Professor** | ต้องการความแม่นระดับวิศวกรอาชีพหรือสอนต่อได้ | **Professor Defense (Feynman 3 แกน: Why → Edge Case → Memory Trace)** + เจาะลึก Undefined Behavior (UB), Alignment `44 B`, Defensive Coding + **Cross-Language Bridge (`C ↔ Python ↔ Java ↔ Rust`)** | ผ่าน Professor Defense `≥ 8/10` → ปลดล็อกตรา **Professor Defense Seal** |

---

## 2. ห้าเสาหลักอ้างอิงวิชาการ (Authoritative Reference Pillars)

1. **มาตรฐานหลักสูตร CS ระดับโลก:** **ACM/IEEE-CS/AAAI CS2023** (`SDF`, `AR`, `FPL`, `NC`), **Harvard CS50x**, **MIT 6.087** (*Practical Programming in C*), **MIT 6.004**, **Nand2Tetris**
2. **มาตรฐานตำราเรียน Computer Programming มหาวิทยาลัยไทย:** แนวข้อสอบและโจทย์ปฏิบัติการมาตรฐานวิชาเขียนโปรแกรมภาษา C (`#include <stdio.h>`, `main()`, `#define`, `printf`/`scanf` + stdin buffer, ตาราง ASCII, โครงสร้าง `if-else`/`switch-case`, ลูป `for`/`while`/`do-while`, เมนู ATM, ฟังก์ชันโมดูล, อาร์เรย์-สตริง `'\0'`, พอยน์เตอร์ และสตรัคต์)
3. **มาตรฐานภาษา C / C++ (Primary Language Truth):** **K&R 2nd Ed.**, **ISO/IEC 9899 (C11/C23)**, **ISO/IEC 14882 (C++20)**, `cppreference.com`, และ **C++ Core Guidelines**
4. **สเปกฮาร์ดแวร์และ Embedded จริง:** **Espressif ESP32 Technical Reference Manual (TRM)**, **Arduino-ESP32 Core 3.x**, กฎฟิสิกส์ไฟฟ้า (`I = V ÷ R`, Flyback Diode `V = -L × (dI ÷ dt)`)
5. **ปฏิบัติการจริง มหาวิทยาลัยนเรศวร (NU CPE Ground Truth):** `305432 Sensor Networks` (`LAB 1–7`) และ `305341/305342 Embedded Systems` ตาม [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md)

---

## 3. แผนการเรียนรวม 9 บท (Stage 0–8 · Dual-Track Roadmap)

### 3.1 ขอบเขต Phase 1 MVP (`Stage 0–3` · Dual-Track `university-c` + `iot` · 3 Mastery Tiers)

| บทเรียน | Bloom-Measurable ILOs (แกนร่วม `foundations/`) | Track `university-c` (`code-and-memory` · ไม่มีวงจร) | Track `iot` (`code-and-circuit` · Bench Tier 1) | การ์ดสะสมที่ปลดล็อก (Tier 2) |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 0: Silicon, Binary, ASCII & Program Skeleton** (`2.5 ชม.`) | 1. แปลงเลขฐาน `10 ↔ 2 ↔ 16` และเทียบค่า ASCII (`'A' = 65`, `'0' = 48`) ได้<br>2. อธิบายโครงสร้างโปรแกรมเริ่มต้นและลำดับการทำงานทีละบรรทัดได้<br>3. ทำนายและแก้ข้อผิดพลาด Syntax พื้นฐาน (`;`, `{}`) ได้ | **Visualizer:** Bit-to-ASCII Explorer + Stdin/Stdout Trace<br>**Tier 1 (PRIMM/Parsons):** โครง `#include <stdio.h>`, `int main(void)`, `printf()` จัดรูปแบบ (`%d`, `%.2f`, `\n`) และ `#define`<br>**Tier 2 (Make):** โปรแกรมรับชื่อ-รหัส-คะแนนผ่าน `scanf()` และพิมพ์ใบสรุปผลตรงรูปแบบ | **Visualizer:** Bit-to-Voltage Toggle + Resistor Band<br>**Circuit:** `GPIO 23 + 220 Ω + LED1` (`I ≈ 5.91 mA`)<br>**Tier 1–2:** `setup()`/`loop()`, `pinMode`, `digitalWrite`, `Serial.println` สั่ง LED กะพริบตามจังหวะ | `CARD-TYPE-BIT-BYTE`<br>`CARD-C-STDIO-PRINTF` *(univ-c)*<br>`CARD-HW-RESISTOR-220` *(iot)* |
| **Stage 1: Variables, Data Types, Memory & Constants** (`3.0 ชม.`) | 1. เลือกชนิดข้อมูล (`int`, `uint8_t`, `uint32_t`, `float`, `double`, `char`, `bool`) ให้เหมาะกับช่วงค่าและหน่วยความจำได้<br>2. ทำนายความต่างระหว่าง Unsigned Wrap-around กับ Signed Overflow (UB) ได้<br>3. พิสูจน์ขนาดหน่วยความจำด้วย `sizeof()` และ 4-byte Alignment (`44 B`) ได้ | **Visualizer:** Live Stack Frame + `stdin` Buffer Queue<br>**Tier 1 (PRIMM/Parsons):** `#define PI 3.14159`, `const`, แปลงหน่วยอุณหภูมิ/คำนวณเกรดเฉลี่ย, แก้กับดัก `scanf(" %c", &ch)`<br>**Tier 2 (Make):** โปรแกรมคำนวณบิล/ภาษีที่จัดการ Type Casting และ `stdin` หลายบรรทัดไม่เพี้ยน | **Visualizer:** Stack Frame + Xtensa 4-Byte Alignment Grid (`44 B`)<br>**Circuit:** Serial Monitor + `LED1` (`GPIO 23`)<br>**Tier 1–2:** เก็บค่า Telemetry ด้วย `uint8_t`/`uint32_t` และพิสูจน์ `sizeof(struct_message) == 44` จาก `LAB 5` | `CARD-OP-SIZEOF`<br>`CARD-C-SCANF-BUFFER` *(univ-c)*<br>`CARD-MEM-ALIGNMENT-44B` |
| **Stage 2: Operators, Logic, Branching & Bitwise** (`3.5 ชม.`) | 1. แยก `=` vs `==`, `<` vs `<=`, `&&` vs `&`, และ Integer Division (`5 / 2 == 2`) ได้ 100%<br>2. ออกแบบเงื่อนไข `if / else if / else` และ `switch / case` (พร้อม `break` และ `default`) โดยไม่เกิด Fall-through ผิดพลาดได้<br>3. ไล่บิตด้วยตัวดำเนินการ Bitwise (`<<`, `>>`, `&`, `\|`, `^`, `~`) ได้ | **Visualizer:** Operator Precedence Tree + Branch Path Tracer<br>**Tier 1 (PRIMM/Parsons):** โปรแกรมตัดเกรด ม.ไทย (`A/B+/B/C+/C/D+/D/F`) และตรวจสอบปีอธิกสุรทิน (Leap Year)<br>**Tier 2 (Make):** โปรแกรมเมนูเครื่องคิดเลข/จำลองเงื่อนไขตู้ ATM (`switch-case` + ตรวจช่วงอินพุตไม่ถูกต้อง + บิตแฟล็กสิทธิ์ผู้ใช้) | **Visualizer:** 8-Bit Bitwise LED Shift + Truth Table<br>**Circuit:** 4 LEDs `GPIO 26, 27, 25, 33 + 330 Ω` (`3.94 mA`) + ปุ่ม `GPIO 4` (`INPUT_PULLUP`)<br>**Tier 1–2:** ไฟวิ่ง `1 << i`, Bitmask และอ่านปุ่ม Active-Low `!digitalRead(4)` (`LAB 3 & 6`) | `CARD-C-BRANCH-SWITCH` *(univ-c)*<br>`CARD-OP-BITSHIFT`<br>`CARD-OP-NOT`<br>`CARD-OP-BITMASK` |
| **Stage 3: Loops, Modular Functions & Non-Blocking State** (`3.5 ชม.`) | 1. เลือกใช้ `for`, `while`, `do-while` และป้องกัน Infinite Loop / Off-by-One ได้<br>2. แยกตรรกะออกเป็นฟังก์ชันย่อย (Modular Functions: Prototype, Parameter, Return Value, Scope) ได้<br>3. อธิบายความต่างระหว่าง Blocking Loop กับ State Machine ได้ | **Visualizer:** Loop Trace Table + Call Stack Push/Pop<br>**Tier 1 (PRIMM/Parsons):** พิมพ์ตาราง ASCII `A–Z` (`65–90`) / สูตรคูณ / ลูปรับค่ารวมจนเจอ Sentinel `-1`<br>**Tier 2 (Make):** โปรแกรม **จำลองตู้ ATM แบบครบวงจร** (เมนู `do-while` + แยกฟังก์ชัน `deposit()`, `withdraw()`, `checkBalance()` + ป้องกันยอดติดลบ) | **Visualizer:** Blocking `delay()` vs Non-Blocking `millis()` Waveform + FSM Graph<br>**Circuit:** `LED1` (`GPIO 23`) + `GPIO 2` + ปุ่ม `GPIO 4`<br>**Tier 1–2:** แปลงโค้ด `delay(2000)` เป็น Non-blocking `millis()` พร้อมสูตรกัน Overflow `(long)(millis() - prev) >= 0` สร้างไฟ `SOS_PATTERN[]` (`LAB 6`) | `CARD-C-MODULAR-FUNC` *(univ-c)*<br>`CARD-FLOW-MILLIS-GUARD`<br>`CARD-FSM-SOS` |

### 3.2 ขอบเขต Phase 2 (`Stage 4–6` · Dual-Track + `@yowasp/clang` WASM + Bench Tier 2 + Web Serial)

| บทเรียน | Track `university-c` (`code-and-memory`) | Track `iot` (`code-and-circuit` · Bench Tier 2 + Actuators) | การ์ดสะสม |
| :--- | :--- | :--- | :--- |
| **Stage 4: Arrays, Strings (`'\0'`), Pointers & Structs** (`5.0 ชม.`) | อาร์เรย์ 1D/2D, สตริง C (`strlen`, `strncpy` + `'\0'`), Pointer Arithmetic (`&`, `*`), Pass-by-Value vs Pass-by-Pointer, `struct` รายชื่อนิสิต, ป้องกัน Out-of-Bounds / Buffer Overflow | Refactor 4-LED (`LAB 3`) เป็น Table-driven `struct Output OUTPUTS[]`, `memcpy` bounds check (`len == sizeof(myData)`), Callback Function Pointer | `CARD-PTR-CALLBACK`<br>`CARD-STRUCT-TABLE`<br>`CARD-MEM-SAFE-COPY` |
| **Stage 5: Dynamic Memory / Files (`univ-c`) · Interrupts, ISR & Actuators (`iot`)** (`4.5 ชม.`) | `malloc`/`calloc`/`free` (Heap Visualizer, กัน Memory Leak & Dangling Pointer), File I/O (`fopen`, `fprintf`, `fscanf`, `fclose`), Recursion & Base Case | Hardware ISR (`IRAM_ATTR` + `volatile` + Debounce `20–50 ms`) + **โมดูล Actuator ใหม่:** ควบคุม **Relay / DC Motor Driver (BJT/MOSFET + Flyback Diode `1N4007` ป้องกันแรงดันย้อนกลับ `V = -L × (dI ÷ dt)`)** เพื่อความปลอดภัยของบอร์ด ESP32 | `CARD-ISR-VOLATILE`<br>`CARD-ISR-IRAM-ATTR`<br>`CARD-HW-FLYBACK-DIODE` |
| **Stage 6: Data Structures Intro (`univ-c`) · ADC, LDR, PWM & I2C LCD (`iot`)** (`4.5 ชม.`) | Linked List พื้นฐาน, Stack/Queue ด้วย Array และ Pointer, การวิเคราะห์ Time Complexity (`O(1)`, `O(n)`, `O(n²)`) | อ่าน `ADC1` (`GPIO 34` · 12-bit `0–4095`) จาก **Potentiometer `10 kΩ` และ LDR Voltage Divider**, ขับ PWM `ledcWrite`, แสดงผลบน **I2C LCD (`16×2` SDA `GPIO 21` / SCL `GPIO 22`)**, กัน `ADC2`+Wi-Fi Conflict, แฟลชบอร์ดจริงผ่าน Web Serial (`E1`) | `CARD-BUS-ADC1-GPIO34`<br>`CARD-HW-LDR-DIVIDER`<br>`CARD-BUS-I2C-LCD`<br>`CARD-BUS-PWM-LEDC` |

### 3.3 ขอบเขต Phase 3 (`Stage 7–8` · Network/Systems + TTS + Full Professor Defense)

| บทเรียน | Track `university-c` (`code-and-memory`) | Track `iot` (`code-and-circuit` · Bench Tier 3 + 7 NU Labs) | การ์ดสะสม |
| :--- | :--- | :--- | :--- |
| **Stage 7: Multi-File C Projects & Protocols** (`6.0 ชม.`) | แยก `.h` / `.c`, Include Guards, Header Dependencies, Makefile/CMake พื้นฐาน, Defensive C และ Static Analysis | ครบ 7 แล็บ `sensor-network`: HTTP/REST, MQTT (TLS `8883`, QoS 0/1), ESP-NOW, Firebase/Blynk/Node-RED, Exponential Backoff (`1000UL << shift`), แยก `secrets.h` | `CARD-PROTO-MQTT-QOS`<br>`CARD-PROTO-HTTP-IDEMPOTENT`<br>`CARD-PROTO-ESPNOW-87B`<br>`CARD-PROTO-TLS-8883` |
| **Stage 8: Professor Defense & Real-World Debug** (`3.5 ชม.`) | ดีบักบั๊กจริงภาษา C (UB, Buffer Overflow, Off-by-One, Memory Leak, `scanf` trap) + สอบ Feynman อธิบายหน่วยความจำและเทียบข้ามภาษา (`C ↔ Python ↔ Java`) | ดีบักบั๊กจริง Embedded (Core 3.x callback, `ADC2`+Wi-Fi, ขาด Flyback Diode, `delay()` ขวาง Heartbeat) + สอบ Feynman ตั้งแต่ฟิสิกส์ไฟฟ้าถึง WAN RTT (`≥ 8/10`) | `CARD-DEFENSE-ZERO-DEFECT` |

---

## 4. รายละเอียดเชิงลึก Phase 1 (Stage 0–3): PRIMM/Parsons, Misconception Bank และ Cross-Language Bridge

### 4.1 แผนผัง PRIMM + Parsons Warmup สำหรับ Tier 1 (ลด Blank-Page Syndrome)

ทุกด่านใน Phase 1 (`university-c` และ `iot`) ต้องมีบล็อก `primmWarmup` ก่อนเข้าสู่ `guidedLab` (Make):

| Stage | Track `university-c` (Predict + Parsons Warmup) | Track `iot` (Predict + Parsons Warmup) |
| :---: | :--- | :--- |
| **Stage 0** | **Predict:** ทายผล `printf("%d + %d = %d\n", 5, 2, 5 + 2);` กับการไม่มี `\n`<br>**Parsons (5 บรรทัด):** เรียง `#include <stdio.h>`, `int main(void) {`, `printf(...)`, `return 0;`, `}` | **Predict:** ทายว่า LED จะติดหรือไม่เมื่อไม่มี `pinMode(23, OUTPUT)`<br>**Parsons (5 บรรทัด):** เรียง `const int LED_PIN = 23;`, `setup()`, `pinMode(...)`, `loop()`, `digitalWrite(...)` |
| **Stage 1** | **Predict:** ทายผล `int a = 5, b = 2; printf("%d %.2f", a / b, (float)a / b);`<br>**Parsons (6 บรรทัด):** เรียงลำดับรับ `int age;` แล้วตามด้วย `scanf(" %c", &grade);` (แก้บั๊ก `\n` ค้างบัฟเฟอร์) | **Predict:** ทายค่า `uint8_t x = 255; x = x + 1;` และ `sizeof(struct_message)`<br>**Parsons (5 บรรทัด):** เรียงการประกาศ `struct` และพิมพ์ค่า `sizeof()` ผ่าน `Serial.println` |
| **Stage 2** | **Predict:** ทายผลลัพธ์ `switch` ที่ลืม `break;` และ `if (x = 0)` vs `if (x == 0)`<br>**Parsons (7 บรรทัด):** เรียงขั้นบันได `if / else if / else` ตัดเกรด (เรียงจากคะแนนสูงลงต่ำไม่ให้เงื่อนไขซ้อนทับ) | **Predict:** ทายค่า `digitalRead(4)` ตอนไม่กด vs กดปุ่ม `INPUT_PULLUP` และค่า `1 << 3`<br>**Parsons (6 บรรทัด):** เรียงลูป Shift บิตสั่งไฟ 4 ดวง (`GPIO 26, 27, 25, 33`) |
| **Stage 3** | **Predict:** ทายจำนวนรอบของ `for (int i = 0; i <= 5; i++)` vs `< 5` และผลลัพธ์ `for (char c = 'A'; c <= 'E'; c++)`<br>**Parsons (7 บรรทัด):** เรียงโครงเมนู `do { ... } while (choice != 4);` ของตู้ ATM | **Predict:** ทายว่าจะเกิดอะไรขึ้นเมื่อกดปุ่ม `0.3 s` ระหว่างที่บอร์ดค้างอยู่ใน `delay(2000)`<br>**Parsons (6 บรรทัด):** เรียงโครงเช็กเวลา `(long)(millis() - prev) >= 0` แทน `delay()` |

### 4.2 ธนาคารความเข้าใจผิดประจำบท (Canonical Misconception Bank · Stage 0–3)

สคีมานี้ป้อนตรงเข้า `LessonManifestSchema.misconceptions[]`, ข้อสอบ Quiz, และ Prompt ของเจ้ากบ (`packages/ai-tutor`):

| ID | Stage | Track | ความเข้าใจผิดยอดฮิต (`wrongBeliefTh`) | สัญญาณตรวจจับ (`detectionSignal`) | คำถามย้อนแบบ Socratic ของเจ้ากบ (`socraticCounterQuestionTh`) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `MC-S0-01` | 0 | `univ-c` | "ลืม `\n` ใน `printf` แล้วโปรแกรมจะขึ้นบรรทัดใหม่ให้อัตโนมัติเหมือน `print()` ใน Python" | เอาต์พุตติดกันเป็นบรรทัดเดียวและ fail test line split | *"สังเกตหน้าจอ Console สิ ทำไมข้อความสองบรรทัดถึงมาต่อกันเป็นพืด? ในภาษา C ตัวอักษรพิเศษอะไรที่บอกเครื่องพิมพ์ให้เลื่อนลงบรรทัดใหม่?"* |
| `MC-S0-02` | 0 | `univ-c` | "ใส่ `%d` พิมพ์ตัวแปร `float` หรือ `double` ได้แค่ปัดเศษลง" | ใช้ `%d` กับ `float` ใน `printf` (Undefined Behavior) | *"กบเห็นเธอส่งเลขทศนิยมเข้าช่อง `%d` นะ การตีความบิตแบบ IEEE-754 กับจำนวนเต็มมันคนละภาษาเลย ลองเช็กตาราง Format Specifier สิว่าเลขทศนิยมต้องใช้ตัวไหน?"* |
| `MC-S0-03` | 0 | `iot` | "ต่อ LED เข้าขา `GPIO 23` ตรง ๆ ไม่ต้องใส่ตัวต้านทานก็ได้เพราะไฟแค่ `3.3 V`" | วงจรไม่มีตัวต้านทานอนุกรม (`I > 20 mA`) → **Hardware Safety Override (`circuit-alert`)** | *(Bypass Socratic ทันที)* *"หยุดก่อน! ขา GPIO จ่ายได้สูงสุดไม่เกิน `20 mA` ถ้าไม่มีตัวต้านทาน `220 Ω` กระแสจะพุ่งจนขาพัง ลองคำนวณ `I = (3.3 - 2.0) ÷ 220` ดูว่าปลอดภัยขึ้นแค่ไหน"* |
| `MC-S1-01` | 1 | `univ-c` | "เรียก `scanf("%c", &ch)` หลัง `scanf("%d", &n)` แล้วทำไมข้ามไม่รอรับค่า?" | `ch` ได้ค่า `'\n'` (`ASCII 10`) จากการกด Enter ครั้งก่อน | *"ตอนเธอกด Enter หลังพิมพ์ตัวเลข มีตัวอักษรล่องหนอะไรหลงค้างอยู่ในท่อ `stdin` Buffer? ลองดูคิว `stdin` ใน Memory Visualizer สิ"* |
| `MC-S1-02` | 1 | `both` | "ลืมใส่ `&` หน้าตัวแปรใน `scanf("%d", x)` ก็แค่ส่งค่าตัวแปรไปเก็บ" | ขาด address-of `&` ใน `scanf` | *"`scanf` ต้องรู้ 'เลขที่บ้านใน RAM' เพื่อเอาของไปวาง ถ้าเราส่งแค่ค่าข้างในกล่อง `x` ไปแทนที่อยู่ `&x` มันจะเดินไปวางถูกบ้านได้ยังไง?"* |
| `MC-S1-03` | 1 | `both` | "`int` มีขนาด 4 ไบต์เสมอและบวกเกินค่าสูงสุดแล้วจะวนกลับมาเป็นลบอย่างปลอดภัย" | อ้างว่า signed overflow วนกลับเสมอ หรือไม่รู้เรื่อง Struct Padding `44 B` | *"บน C มาตรฐาน การล้นของ `unsigned` กับ `signed` ต่างกันมากนะ อันไหนที่สเปกอนุญาตให้วนกลับ และอันไหนที่ถือเป็น Undefined Behavior?"* |
| `MC-S2-01` | 2 | `both` | "`if (score = 50)` คือการเช็กว่าคะแนนเท่ากับ 50" | ใช้ `=` แทน `==` ในเงื่อนไข `if` | *"ลองดูตัวดำเนินการในวงเล็บ `if` ดี ๆ สิ เครื่องหมาย `=` ตัวเดียวในภาษา C มันกำลัง 'ถามเทียบ' หรือกำลัง 'จับยัดค่าลงกล่อง' อยู่กันแน่?"* |
| `MC-S2-02` | 2 | `univ-c` | "`5 / 2` ในภาษา C ได้ `2.5` เสมอ แม้ทั้งคู่จะเป็น `int`" | นำ `int / int` ไปเก็บใน `float` แล้วได้ `2.00` | *"ตอนเครื่องคำนวณ `5 / 2` มันดูชนิดของตัวเลขสองตัวฝั่งขวา *ก่อน* หรือ *หลัง* จะเอาผลไปใส่กล่อง `float`?"* |
| `MC-S2-03` | 2 | `univ-c` | "เขียน `if (score >= 50)` ไว้ก่อน `if (score >= 80)` ในบันได `else if` ก็ตัดเกรดได้เหมือนกัน" | นักเรียนได้ 90 แต่โดนตัดเป็นเกรด `D` | *"ถ้าคะแนนคือ 90 แล้วเดินเข้าประตูแรก `score >= 50` ประตูนี้จะเปิดรับทันทีไหม? แล้วมันจะมีโอกาสเดินไปถึงประตู `>= 80` ข้างล่างหรือเปล่า?"* |
| `MC-S2-04` | 2 | `iot` | "`INPUT_PULLUP` กดปุ่มแล้วต้องอ่านได้ `HIGH` (`1`)" | เขียน `if (digitalRead(4) == HIGH)` เพื่อเช็กการกดปุ่ม | *"ดูผังวงจรปุ่ม `GPIO 4` สิ ตอนยังไม่กด ตัวต้านทาน Pull-up ดึงขาขึ้นไป `3.3 V` แล้วพอเธอกดปุ่มเชื่อมลง `GND` แรงดันที่ขานั้นจะเหลือเท่าไหร่?"* |
| `MC-S3-01` | 3 | `univ-c` | "ลูป `for (int i = 0; i <= 10; i++)` วนทำงาน 10 รอบพอดี" | Off-by-one error (วนจริง 11 รอบ: `0..10`) | *"ลองนับนิ้วตามจริงตั้งแต่ `0` ไปจนถึง `10` ดูสิ ได้กี่รอบกันแน่? ถ้าอยากให้ครบ `10` รอบพอดีควรแก้เงื่อนไขตรงไหน?"* |
| `MC-S3-02` | 3 | `univ-c` | "เปลี่ยนค่าพารามิเตอร์ `x` ในฟังก์ชันย่อยแล้วตัวแปร `x` ใน `main()` จะเปลี่ยนตามด้วย" | สับสน Pass-by-Value กับ Pass-by-Pointer | *"ใน Stack Visualizer เธอเห็นกล่อง `x` ของ `main()` กับกล่อง `x` ของฟังก์ชันอยู่คนละบ้านเลขที่กันไหม? การแก้ค่าในสำเนาจะส่งผลถึงต้นฉบับหรือเปล่า?"* |
| `MC-S3-03` | 3 | `iot` | "`delay(2000)` หยุดแค่ไฟ LED ไม่ได้หยุดการอ่านปุ่มกด" | ใช้ `delay()` ใน `loop()` ทำให้พลาดเหตุการณ์กดปุ่ม | *"ตอน CPU ยืนนิ่งนับเวลาอยู่ใน `delay(2000)` มีใครเดินไปอ่านบรรทัด `digitalRead(4)` ไหม? แล้วถ้าเราแค่ชำเลืองดูนาฬิกา `millis()` แทนจะเป็นยังไง?"* |

### 4.3 สะพานเชื่อมข้ามภาษาสำหรับ Tier 3 (`Cross-Language Bridges` · รองรับ Scale 10+ ภาษา)

| แนวคิดแกนหลัก (Stage) | C / C++ (คลังหลักตอนนี้) | Python (Track อนาคต) | Java (Track อนาคต) | Rust (Track อนาคต) |
| :---: | :--- | :--- | :--- | :--- |
| **0 · I/O & Entry** | `int main(void)` + `stdio.h` / `setup()`+`loop()` | Top-level script + `print()`/`input()` | `public static void main(String[] args)` | `fn main()` + `println!` macro |
| **1 · Types & Overflow** | Fixed-width `uint8_t`/`uint32_t`, Signed overflow = UB, Struct padding `44 B` | Dynamic object binding, Arbitrary-precision `int` (ไม่ล้น) | Primitive `int` 32-bit signed wraps two's complement, Object on Heap | Explicit `u8`/`i32`, panic on debug overflow / `wrapping_add` |
| **2 · Logic & Bitwise** | `0` = false / non-zero = true, `switch` fall-through ต้องใส่ `break` | `bool` + Truthiness, `match/case` ไม่ fall-through | เงื่อนไข `if` รับเฉพาะ `boolean` เท่านั้น, Switch expression `->` | เงื่อนไขรับ `bool`, Exhaustive `match` |
| **3 · Loops, Funcs & State** | Pass-by-Value (default), `delay()` vs `millis()` FSM | Pass-by-Object-Reference, `time.sleep` vs `asyncio` | Pass-by-Value of Reference, Thread vs Event loop | Move vs Borrow (`&T`/`&mut T`), `async`/Embassy FSM |

### 4.4 คำศัพท์บังคับประจำ Phase 1 (30 คำสำหรับ `lexicon/*.yaml`)

รวม 24 คำเดิม + 6 คำแกน Standard C (`stdin`, `stdout`, `format specifier`, `buffer`, `ASCII`, `preprocessor`):

| Stage | คำศัพท์ (English) | IPA | คำอ่านไทย (Looped) | รากศัพท์ตรงตัว & ความหมายทางวิศวกรรม |
| :---: | :--- | :--- | :--- | :--- |
| 0 | `binary` | `/ˈbaɪ.nə.ri/` | ไบ-นะ-รี | *bi-* (สอง) · ระบบเลขฐานสอง `0` และ `1` |
| 0 | `bit` | `/bɪt/` | บิต | *binary digit* · หน่วยข้อมูลเล็กที่สุด (`0` หรือ `1`) |
| 0 | `byte` | `/baɪt/` | ไบต์ | ชุดข้อมูล `8` บิต แทนค่าได้ `0–255` |
| 0 | `hexadecimal` | `/ˌhek.səˈdes.ɪ.məl/` | เฮก-ซะ-เด-ซิ-มอล | *hexa-* (6) + *decem* (10) · เลขฐาน 16 (`0x00–0xFF`) |
| 0 | `ASCII` | `/ˈæs.ki/` | แอส-กี | *American Standard Code for Information Interchange* · ตารางจับคู่ตัวอักษรกับตัวเลข (`'A' = 65`) |
| 0 | `preprocessor` | `/ˌpriːˈprɒs.es.ər/` | พรี-พรอส-เซส-เซอะ | ตัวประมวลผลก่อนคอมไพล์ที่จัดการ `#include` และ `#define` |
| 0 | `stdout` | `/ˌstæn.dəd ˈaʊt/` | สแตน-ดาร์ด-เอาต์ | *standard output* · ช่องทางส่งข้อความออกหน้าจอ (`printf`) |
| 0 | `resistor` | `/rɪˈzɪs.tər/` | รี-ซิส-เทอะ | *resist* (ต้านทาน) · อุปกรณ์จำกัดกระแสไฟฟ้า (`Ω`) |
| 0 | `compiler` | `/kəmˈpaɪ.lər/` | คอม-ไพ-เลอะ | *compile* (รวบรวม) · ตัวแปลโค้ด C/C++ เป็นภาษาเครื่อง |
| 1 | `variable` | `/ˈveə.ri.ə.bəl/` | แว-ริ-อะ-เบิล | *vary* (เปลี่ยนค่าได้) · พื้นที่หน่วยความจำที่มีชื่อและชนิดข้อมูล |
| 1 | `integer` | `/ˈɪn.tɪ.dʒər/` | อิน-ทิ-เจอะ | ละติน *integer* (เต็ม/ไม่แตกหัก) · จำนวนเต็มไม่มีทศนิยม |
| 1 | `unsigned` | `/ʌnˈsaɪnd/` | อัน-ไซนด์ | ไม่มีเครื่องหมายลบ เก็บได้เฉพาะ `0` และจำนวนบวก |
| 1 | `overflow` | `/ˌəʊ.vəˈfləʊ/` | โอ-เวอะ-โฟลว | ค่าเกินพิกัดจำนวนบิต (Unsigned วนกลับ / Signed เป็น UB) |
| 1 | `alignment` | `/əˈlaɪn.mənt/` | อะ-ไลน์-เมินต์ | การจัดวางตัวแปรให้ตรงขอบ `4` ไบต์เพื่อให้ CPU อ่านไว |
| 1 | `sizeof` | `/ˈsaɪz ɒv/` | ไซซ์-ออฟ | ตัวดำเนินการระดับ Compile-time คืนขนาดเป็นจำนวนไบต์ |
| 1 | `stdin` | `/ˌstæn.dəd ˈɪn/` | สแตน-ดาร์ด-อิน | *standard input* · ช่องทางรับข้อมูลจากคีย์บอร์ด (`scanf`) |
| 1 | `buffer` | `/ˈbʌf.ər/` | บัฟ-เฟอะ | พื้นที่พักข้อมูลชั่วคราวในหน่วยความจำ (เช่น คิวรออ่านของ `stdin`) |
| 1 | `format specifier` | `/ˈfɔː.mæt ˈspes.ɪ.faɪ.ər/` | ฟอร์-แมต สเป-ซิ-ไฟ-เออะ | รหัสระบุชนิดข้อมูลใน `printf`/`scanf` (`%d`, `%f`, `%c`, `%s`) |
| 2 | `operator` | `/ˈɒp.ə.reɪ.tər/` | ออป-เปอะ-เร-เทอะ | สัญลักษณ์สั่งคำนวณ เปรียบเทียบ หรือจัดการบิต |
| 2 | `precedence` | `/ˈpres.ɪ.dəns/` | เพรส-ซิ-เดินซ์ | ลำดับก่อน-หลังในการคำนวณเมื่อมีหลายตัวดำเนินการ |
| 2 | `bitwise` | `/ˈbɪt.waɪz/` | บิต-ไวซ์ | การดำเนินการทีละบิต (`&`, `\|`, `^`, `~`, `<<`, `>>`) |
| 2 | `bitmask` | `/ˈbɪt.mɑːsk/` | บิต-มาสก์ | ชุดบิตแม่แบบสำหรับคัดกรอง เปิด หรือปิดเฉพาะบิตที่ต้องการ |
| 2 | `pull-up` | `/ˈpʊl ʌp/` | พูล-อัป | ตัวต้านทานดึงแรงดันขา Input ขึ้น `3.3 V` กันสถานะลอยตัว |
| 2 | `active-low` | `/ˌæk.tɪv ˈləʊ/` | แอก-ทิฟ-โลว์ | วงจรที่ทำงานเมื่อสัญญาณเป็น `LOW` (`0 V`, เช่น กดปุ่มลง `GND`) |
| 3 | `control flow` | `/kənˈtrəʊl fləʊ/` | คอน-โทรล โฟลว | ลำดับเส้นทางการรันคำสั่ง (`if`, `switch`, `for`, `while`, `do-while`) |
| 3 | `iteration` | `/ˌɪt.əˈreɪ.ʃən/` | อิท-เทอะ-เร-ชัน | การวนทำงานซ้ำทีละรอบในลูป |
| 3 | `blocking` | `/ˈblɒk.ɪŋ/` | บล็อก-กิง | คำสั่งที่หยุดกั๊ก CPU ไว้ไม่ให้ทำงานอื่น (เช่น `delay()`) |
| 3 | `non-blocking` | `/ˌnɒn ˈblɒk.ɪŋ/` | นอน-บล็อก-กิง | การตั้งเวลาโดยไม่หยุด CPU (ใช้ `millis()` เช็กส่วนต่างเวลา) |
| 3 | `state machine` | `/steɪt məˈʃiːn/` | สเตต มะ-ชีน | แบบจำลองที่ระบบมีสถานะจำกัดและเปลี่ยนสถานะตามเงื่อนไข |
| 3 | `watchdog` | `/ˈwɒtʃ.dɒɡ/` | วอตช์-ด็อก | ตัวจับเวลาของ MCU ที่รีเซ็ตบอร์ดอัตโนมัติหากโค้ดค้างในลูปอนันต์ |

### 4.5 กฎป้องกันการมั่วบทเรียนสำหรับ Content / Coding Agent (PhD Anti-Hallucination Rules)

1. **ห้ามแต่งข้อเท็จจริงทางไฟฟ้าหรือขนาดหน่วยความจำเอง:** `220 Ω` (`5.91 mA`), `330 Ω` (`3.94 mA`), `struct_message = 44 B`, `GPIO 23/2/26/27/25/33/4`, `ADC1 GPIO 34`, และกฎ **Flyback Diode** ป้องกัน Inductive Kickback (`V = -L × (dI ÷ dt)`) สำหรับ Relay/DC Motor ต้องตรงสเปก 100%
2. **ห้ามใช้คำอธิบายที่ผิดสเปก C/C++:** ระบุให้ชัดว่า Signed Integer Overflow คือ Undefined Behavior, การส่ง `float` เข้า `%d` คือ Undefined Behavior, และ `scanf(" %c", &ch)` ต้องมีช่องว่างนำหน้าเพื่อข้าม whitespace/newline ใน `stdin` buffer
3. **โค้ดเฉลยทุกด่านต้องรันผ่านจริงทั้ง 2 Tracks:** `solution.c` (Track `university-c` ผ่าน `stdin`/`stdout` assertions) และ `solution.ino` (Track `iot` ผ่าน `code-runner` + `circuit-sim` assertions) ต้องผ่าน `tests.json` 100%
4. **ความซื่อสัตย์ของหลักฐาน (`E1–E4`):** การรันบน Browser Tracer/Simulator ระบุเป็น `E3` เสมอ ห้ามระบุเป็น `E1` (บอร์ดจริง)

---

## 5. ส่วนขยายหลักสูตร v2 (`PHASE-02.6`): Unified 3-Track Spine, NU 303203 Hybrid Track & 4-Axis Depth Modes

### 5.1 สถาปัตยกรรม 3 เส้นทางที่เชื่อมเป็นเนื้อเดียวกัน

ทุกเส้นทางใช้คลังศัพท์ (`lexicon/`), การ์ดอ้างอิง (`cards/`) และ **First-Run Knowledge Codex (`/codex`)** ชุดเดียวกัน:

| แทร็ก (`trackId`) | `workbenchMode` | กลุ่มผู้เรียนเป้าหมาย | ขอบเขต |
| :--- | :---: | :--- | :--- |
| **`nu-303203`** *(เรือธงใหม่)* | `"hybrid"` | นิสิตวิศวกรรมไฟฟ้า ม.น. ที่เรียนวิชา 303203 โดยตรง | Part 1 C (`Stage 0`–`4`, Lab 1–4 + Appendix ASCII) → Part 2 IoT (`Stage 5`–`10`, Lab 5–9 + Bibliography · Dual-Board Compat `NodeMCU V.3 ↔ ESP32`) |
| **`university-c`** *(คง URL เดิม)* | `"code-and-memory"` | ผู้เรียน Core C Mastery ตั้งแต่ 0 ถึง Capstone | `Stage 0`–`8` (Contract v2 · Atomic Sub-Lessons + `exercises[]` + Multi-File C & Defense) |
| **`iot`** *(คง URL เดิม)* | `"code-and-circuit"` | ผู้เรียน ESP32 IoT Engineering ต่อยอด `305432` | `Stage 0`–`8` (Contract v2 · Atomic Sub-Lessons + `exercises[]` + Bench Tier 3 & Cloud Protocols) |

### 5.2 แผนที่บทเรียน NU 303203 Hybrid Lab Track (`Stage 0`–`10`)

| Stage | โหมดหลัก | เอกสารต้นทาง (`Manual_303203_LAB_md`) | หัวข้อและการทดลองย่อยบังคับ |
| :---: | :---: | :--- | :--- |
| **Stage 0** | `code-and-memory` | `part-1-theory.md` + `appendix-ascii.md` | โครงสร้างภาษา C, ชนิดข้อมูล, ตัวดำเนินการ, ลำดับคำสั่ง, บิตและตาราง ASCII (หน้า 1–12, 111) |
| **Stage 1** | `code-and-memory` | `lab-01.md` | การทดลองที่ 1: `Lab01-1`..`Lab01-7` (`printf`, `scanf` เดี่ยว/หลายค่า, `#define`, ATM แตกธนบัตร) + แบบฝึกท้ายบท |
| **Stage 2** | `code-and-memory` | `lab-02.md` | การทดลองที่ 2: `Lab02-1`..`Lab02-5` (กันหารศูนย์, เครื่องคิดเลข, `switch-case`, ตัดเกรด `if-else`/`switch`) + แบบฝึกท้ายบท |
| **Stage 3** | `code-and-memory` | `lab-03.md` | การทดลองที่ 3: `Lab03-1`..`Lab03-3` (ลูปพิมพ์ ASCII 32–127, `A–Z`, ลูปไม่รู้จบ + `getch()`/`break`) + แบบฝึกท้ายบท |
| **Stage 4** | `code-and-memory` | `lab-04.md` | การทดลองที่ 4: `Lab04-1`..`Lab04-5` (ฟังก์ชัน `void`, คืนค่า, `maximum`, โมดูล + พอยน์เตอร์ `getData`) + แบบฝึกท้ายบท |
| **Stage 5** | `code-and-circuit` | `part-2-iot-theory.md` | ทฤษฎีส่วนที่ 2: MCU, IoT, กฎของโอห์ม `I = (3.3 − Vꜰ) ÷ R`, และตารางเทียบขา `NodeMCU V.3 (D0–D8, A0 10-bit) ↔ ESP32 (GPIO, ADC1 12-bit)` |
| **Stage 6** | `code-and-circuit` | `lab-05.md` | การทดลองที่ 5: `Lab05-1`..`Lab05-3` (รีเลย์ SPDT Active-Low, `PC617`, `1N4007` Flyback, Serial Control) + แบบฝึกท้ายบท |
| **Stage 7** | `code-and-circuit` | `lab-06.md` | การทดลองที่ 6: `Lab06-1`..`Lab06-3` (DC Motor, PWM, ชุดเฟือง 4:1/80:1, H-Bridge, `L298N`, `I2C LCD` `0x27`) + แบบฝึกท้ายบท |
| **Stage 8** | `code-and-circuit` | `lab-07.md` | การทดลองที่ 7: `Lab07-1`..`Lab07-2` (LDR, `LM393`, ADC 10-bit vs 12-bit, สมการ Lux + `I2C LCD`) + แบบฝึกท้ายบท |
| **Stage 9** | `code-and-circuit` | `lab-08.md` | การทดลองที่ 8: ThingSpeak Cloud (`secrets.h`, `ESP8266WiFi.h`/`WiFi.h`, `WiFiClient`, `writeField`/`setField`/`writeFields`, LDR + Lamp, 3-field Exercise) · Bench Tier 3 |
| **Stage 10** | `code-and-circuit` | `lab-09.md` + `bibliography.md` | การทดลองที่ 9: Blynk IoT (`BlynkSimpleEsp8266.h`/`BlynkSimpleEsp32.h`, `V0–V4`, Direct Digital Pin `2` Active-LOW vs ESP32 Active-HIGH, L298N `V3`/Slider Pin `4` + Errata `ENA` PWM, LDR Gauge `A0`, `BlynkTimer` แก้ flood `10 ms`, 3-field Exercise) · Bench Tier 3 |

### 5.3 เมทริกซ์พฤติกรรมจริง 4 แกนของโหมดความลึก (`พื้นฐาน / ลงลึก / มืออาชีพ`)

| แกน | พื้นฐาน (`tier1`) | ลงลึก (`tier2`) | มืออาชีพ (`tier3`) |
| :--- | :--- | :--- | :--- |
| **1. เนื้อหา & `<DeepDive>`** | ภาษาจับมือทำ ซ่อน UB ลึก พับ `<DeepDive>` เสริม | เปิด `<DeepDive>` กลไก RAM/Bit/ไฟฟ้า และกับดัก Edge Case อัตโนมัติ | เปิดครบทุก `<DeepDive>` รวม `ISO C11/C23`, UB และ Cross-Language (`Python`/`Java`/`Rust`) |
| **2. โค้ดตั้งต้น & ชุดทดสอบ** | โครง starter ช่วยครบ + กรณีทดสอบแกนหลัก | เพิ่มกรณีทดสอบ Edge Case & Misconception | โจทย์เปล่า (blank scaffold) + เกณฑ์ตรวจเข้มครบทุกกรณีขอบ |
| **3. โต๊ะทดลอง & แผนผัง** | Flow อ่านง่าย ซ่อน Heap/ป้ายเทคนิคลึก | แสดง Byte/Bit layout + ป้ายหลักฐาน `E1`–`E3` + คำเตือนฮาร์ดแวร์ละเอียด | เปิดตัวเลือก `Clang WASM` + แสดงข้อมูลวิศวกรรมเต็มรูปแบบ |
| **4. เจ้ากบ & Defense** | อธิบายด้วยภาพเปรียบเทียบ อนุญาตคำใบ้ครบ 3 ขั้น | ถามเน้น Edge Case และการไล่หน่วยความจำ | บังคับ/ชูสอบ **Professor Defense** (`≥ 8/10`) เกรดเข้มตามมาตรฐานวิชาการ |

### 5.4 มาตรฐานการเขียนและตรวจรับบทเรียน (Contract v2)
รายละเอียดเช็กลิสต์บังคับ **`Lesson Authoring & QA Contract v2`** สำหรับ Wave 17–20 อยู่ใน [2026-12-24-hotfix-deep-overhaul-ssot.md](../sprints/2026-12-24-hotfix-deep-overhaul-ssot.md) §4

---

## 6. ส่วนขยายหลักสูตร v3 (`PHASE-03.5`): Zero-Barrier Pre-Flight, Progressive De-Scaffolding และ Industrial Systems C

### 6.1 บทนำพิเศษสำหรับผู้เริ่มต้นจากศูนย์ (`Stage -1`)
- เปิดทางเข้า **"ก่อนแตะคีย์บอร์ดครั้งแรกในชีวิต"** (`Stage -1` / Pre-Flight Onboarding) ปูพื้นฐานฮาร์ดแวร์คอมพิวเตอร์, ไฟล์, ข้อความเทียบกับโค้ด, การอ่านคำสั่ง C 15 คำหลักโดยไม่พึ่งทักษะภาษาอังกฤษ และกับดักการสลับคีย์บอร์ดไทย-อังกฤษ (`{ } ; & | ~` เทียบตัวอักษรไทย)

### 6.2 แผนผังการถอดล้อช่วยพยุงตามด่าน (Progressive De-Scaffolding)

| ช่วงด่าน | ตัวช่วยภาพและคำแปล Error | รูปแบบโจทย์และเกณฑ์ตัวแปลภาษา |
| :---: | :--- | :--- |
| **`Stage -1` ถึง `Stage 2`** | เปิด `<MachineTheater />`, `Thai Compiler Doctor` และ `<IpoPlanner />` เต็มรูปแบบ | PRIMM + Parsons + แบบฝึกมีโครงนำทางครบ |
| **`Stage 3` ถึง `Stage 5`** | แสดง `ข้อความจากตัวแปลภาษา` ดิบขึ้นก่อน พับคำแปลภาษาไทยไว้ให้กดเปิดเมื่อติดจริง | แบบฝึกแก้และสร้างเองควบคู่การไล่หน่วยความจำ |
| **`Stage 6` ถึง `Stage 8`** *(และ `nu-303203` `9-10` Tier 3)* | โหมดสนามจริง (Production Mode) | บังคับ Clang WASM `-Wall -Wextra` (`0` warnings ในสาย C) + โจทย์ **Legacy Debug** (อ่านซ่อมโค้ดเก่า) และ **Spec-Only Capstone** (ไร้คอมเมนต์ `// TODO`) |

### 6.3 เสาหลัก Industrial & Systems C และความปลอดภัย IoT ระดับจริง (Tier 3 / Pro)
- **IoT Memory & Control Safety:** ใช้ `snprintf()` คู่บัฟเฟอร์ `char[]` คงที่แทนการต่อ Arduino `String` ใน `loop()` (กัน Heap Fragmentation) พร้อม **Hysteresis (Deadband)** ป้องกันรีเลย์ดีดรัว, **Sensor Sanity Check** และ **Fail-Safe State**
- **Systems C Foundations:** Binary Framing + Endianness + CRC-16 (`union`), Lock-Free Ring Buffer + Critical Section/Atomicity (ย้ำว่า `volatile` ไม่กัน Race Condition), Single-Exit `goto cleanup`, Fixed-Point Math (`mV` จำนวนเต็มเทียบกับกับดัก IEEE-754 `float`), และ Undefined Behavior ใต้ `-O0` เทียบ `-O2`

### 6.4 มาตรฐานคลังศัพท์ v2 และ `Contract v3` (`Zero-Fluff 3x Standard`)
- **คลังศัพท์ v2 (`160+` คำ):** ทุกคำที่มี `everydayAnalogyTh` ต้องระบุ `analogyLimitTh` ("จุดที่ภาพเปรียบเทียบจบลงและของจริงต่างออกไป") และ `readAloudThaiTipTh` โดยบังคับตรวจผ่าน JSON Schema
- **`Contract v3`:** วัดความสมบูรณ์ของบทเรียนด้วยความหนาแน่นของสื่อภาพ/โต้ตอบที่พิสูจน์ได้ **`≥ 10` หน่วยต่อบทเรียน** (ผ่าน `<MachineTheater />`, `<BuildPipelineTheater />`, `<StepWalkthrough />`, `<CompareCode />`, `<CodeAnatomy />` และแผนภาพ SVG) คู่กับเนื้อหาที่กระชับไม่มีน้ำ ห้ามยืดจำนวนตัวอักษรโดยไม่เพิ่มความเข้าใจ
