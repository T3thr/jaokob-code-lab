/*
 * Stage 3 · Control Flow & millis(): SOS State Machine แบบไม่บล็อก + ปุ่มตอบสนองทันที · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-led-btn.diagram.json)
 *
 * งาน 2 อย่างแบ่งเวลา CPU กันโดยไม่มี delay() เลย:
 *   งาน 1: LED1 (GPIO 23) กะพริบตัวอักษรมอร์ส S - O - S ตามตาราง SOS_PATTERN[]
 *   งาน 2: ปุ่ม BTN1 (GPIO 4) คุม LED สถานะบน GPIO 2 และรายงานทาง Serial ทันทีที่สถานะปุ่มเปลี่ยน
 * เงื่อนไขเวลา (long)(now - nextAt) >= 0 ยังถูกต้องแม้ millis() วนรอบที่ 2^32 ms (ราว 49.7 วัน)
 */
const int LED_PIN = 23;    // LED1 + 220 Ω: ไฟ SOS
const int STATUS_PIN = 2;  // GPIO 2 = LED_BUILTIN ของ NodeMCU-32S + LED สถานะ 220 Ω ตามวงจร LAB 6
const int BUTTON_PIN = 4;  // BTN1 ลง GND (Active-Low)
const int PATTERN_LENGTH = 18;

// ตัวอักษรมอร์ส 3 ตัวแบบห้องเรียน S - O - S หน่วยละ 200 ms ตามสัดส่วน ITU-R M.1677-1
// (สัญญาณขอความช่วยเหลือตามข้อบังคับวิทยุของ ITU ส่งต่อเนื่องเป็นสัญญาณเดียว ไม่เว้นระหว่างตัวอักษรแบบนี้)
// ช่องลำดับคู่ = ติด, ช่องลำดับคี่ = ดับ
const unsigned long SOS_PATTERN[PATTERN_LENGTH] = {
    200, 200, 200, 200, 200, 600,  // S: จุด จุด จุด แล้วเว้นระหว่างตัวอักษร 3 หน่วย
    600, 200, 600, 200, 600, 600,  // O: ขีด ขีด ขีด แล้วเว้นระหว่างตัวอักษร 3 หน่วย
    200, 200, 200, 200, 200, 1400  // S: จุด จุด จุด แล้วเว้นระหว่างคำ 7 หน่วย
};

int stepIndex = 0;          // สถานะปัจจุบันของ State Machine (ช่องที่กำลังจะเล่น)
unsigned long nextAt = 0;   // เวลานัดของก้าวถัดไป (deadline) หน่วย ms ตาม millis()
bool lastPressed = false;   // สถานะปุ่มรอบก่อน ใช้จับจังหวะที่ปุ่มเปลี่ยน

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(STATUS_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  nextAt = millis(); // ก้าวแรกถึงกำหนดทันที
}

void loop() {
  unsigned long now = millis(); // อ่านนาฬิกาครั้งเดียวต่อรอบ

  // งาน 1: ถึงเวลานัดหรือยัง? ถ้ายัง ก็ข้ามไปทำงานอื่นทันที ไม่ยืนรอ
  if ((long)(now - nextAt) >= 0) {
    bool on = (stepIndex % 2 == 0);
    digitalWrite(LED_PIN, on ? HIGH : LOW);
    Serial.print("t=");
    Serial.print(now);
    Serial.print(" step=");
    Serial.print(stepIndex);
    Serial.println(on ? " ON" : " OFF");
    nextAt += SOS_PATTERN[stepIndex]; // นัดถัดไปนับจากนัดเดิม เวลาจึงไม่ไหลสะสม
    stepIndex = (stepIndex + 1) % PATTERN_LENGTH;
  }

  // งาน 2: อ่านปุ่มทุกรอบ loop จึงไม่พลาดการกดสั้น ๆ
  bool pressed = !digitalRead(BUTTON_PIN);
  if (pressed != lastPressed) { // รายงานเฉพาะจังหวะที่สถานะเปลี่ยน (edge)
    digitalWrite(STATUS_PIN, pressed ? HIGH : LOW);
    Serial.print(pressed ? "BTN DOWN t=" : "BTN UP t=");
    Serial.println(now);
    lastPressed = pressed;
  }
}
