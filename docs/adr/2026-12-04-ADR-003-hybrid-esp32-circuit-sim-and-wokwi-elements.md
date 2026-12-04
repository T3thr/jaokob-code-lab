---
adr_id: "ADR-003"
title: "ADR-003: ระบบจำลองวงจร ESP32 แบบ Hybrid ด้วย @wokwi/elements และสัญญา Dual-Reality"
timestamp: "2026-12-04T19:21:21+07:00"
created_at: "2026-12-04T19:21:21+07:00"
updated_at: "2026-12-04T19:21:21+07:00"
version: "1.0.0"
status: "accepted"
owner: "main-director"
sources:
  - "../research/tech-stack-dec-2026.md"
  - "../integration/sensor-network-hardware-map.md"
---

# ADR-003: ระบบจำลองวงจร ESP32 แบบ Hybrid ด้วย `@wokwi/elements` และสัญญา Dual-Reality

## 1. บริบท (Context)

หลักสูตรต้องผูกโค้ด C/C++ เข้ากับวงจรจริงจากวิชา `sensor-network` (`ESP32-DevKitC V4` / `NodeMCU-32S`, LED `GPIO 23 + 220 Ω`, 4-LED `GPIO 26/27/25/33 + 330 Ω`, Button `GPIO 4 INPUT_PULLUP`, Potentiometer `GPIO 34 10 kΩ`) โดยไม่มีข้อจำกัดลิขสิทธิ์เชิงพาณิชย์ และต้องดึงสถานะพินแบบเรียลไทม์ส่งให้มาสคอตเจ้ากบวิเคราะห์ได้

## 2. การตัดสินใจ (Decision)

1. **แกนแสดงผลและซิมูเลเตอร์ (`packages/circuit-sim`):**
   - ใช้ **`@wokwi/elements 1.9.2` (MIT License)** ร่วมกับ Interactive SVG Breadboard Canvas ของโครงการเอง
   - พัฒนา **Virtual Arduino-ESP32 HAL** (`pinMode`, `INPUT_PULLUP`, `digitalWrite`, `digitalRead`, `analogRead` 12-bit, `ledcWrite`, `millis`, `Serial`) คู่กับ **DC Nodal Solver (`I = V ÷ R`)** และ **Electrical Safety Guard** (เตือนเมื่อไม่มีตัวต้านทานจำกัดกระแส, กระแส `> 20 mA`, ใช้ `5V` เข้าขา `3.3V`, ชน Strapping Pins `GPIO 0/2/12/15`, ชน SPI Flash `GPIO 6–11`, หรือใช้ `ADC2` ขณะเปิด Wi-Fi)
2. **การส่งออกและการต่อบอร์ดจริง:**
   - **Phase 1:** รองรับ 1-Click Wokwi `diagram.json` Export ให้ผู้ใช้เปิดซ้ำใน Wokwi เองได้ทันที
   - **Phase 2:** เพิ่ม **Web Serial API (`navigator.serial`) + `esptool-js 0.7.0`** พร้อม feature detection (`'serial' in navigator`) สำหรับแฟลชบอร์ด `NodeMCU-32S` / `ESP32-DevKitC V4` จริง
3. **สิ่งที่ปฏิเสธ:** ห้ามใช้ **Wokwi Embed iframe** เป็นแกนหลัก (ติดเงื่อนไข Free Tier ห้ามใช้เชิงพาณิชย์/บังคับสาธารณะ และอ่าน Telemetry เข้าเจ้ากบไม่ได้), ปฏิเสธ `avr8js` (จำลองได้เฉพาะ AVR 8-bit ไม่ใช่ ESP32) และปฏิเสธ QEMU ESP32 WASM เป็นตัวหลัก (คอมไพล์ช้าเกินไปสำหรับผู้เริ่มต้น)
4. **Evidence Honesty (`E1–E4`):** แยกป้ายหลักฐานชัดเจนระหว่าง `E1` (บอร์ดจริง), `E2` (ซอฟต์แวร์/คลาวด์จริง), `E3` (จำลองในเบราว์เซอร์), และ `E4` (ยังไม่ทดลอง) ห้ามนำผลจำลองมาอ้างเป็นค่าที่วัดจากบอร์ดจริง

## 3. ผลกระทบและประตูตรวจสอบ (Consequences & Compliance Gate)

- **ข้อดี:** ฟรี 100% ภายใต้ MIT, ทำงานออฟไลน์ได้, เชื่อมสถานะพินเข้าเจ้ากบได้ทันที และไม่ติด Vendor Lock-in
- **อ้างอิงหลักฐาน:** [sensor-network-hardware-map.md](../integration/sensor-network-hardware-map.md) และ [tech-stack-dec-2026.md](../research/tech-stack-dec-2026.md)
