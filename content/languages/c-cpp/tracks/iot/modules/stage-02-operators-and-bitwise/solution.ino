/*
 * Stage 2 · Operators & Bitwise: ไฟวิ่ง 4 ดวงด้วย 1 << step + ปุ่ม Active-Low · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-4led-shift.diagram.json)
 *
 * บิต 0 ถึง 3 ของตัวแปร bits คุม LED2 ถึง LED5 (GPIO 26, 27, 25, 33 + 330 Ω ดวงละ 3.94 mA)
 * กดปุ่ม BTN1 (GPIO 4 ลง GND) ค้างไว้ = กลับทุกบิตด้วย XOR กับ 0b1111
 */
const int LED2_PIN = 26;          // บิต 0
const int LED3_PIN = 27;          // บิต 1
const int LED4_PIN = 25;          // บิต 2
const int LED5_PIN = 33;          // บิต 3
const int BUTTON_PIN = 4;         // BTN1 ต่อลง GND
const uint8_t ALL_FOUR = 0b1111;  // มาสก์ 4 บิตล่าง (0x0F)

uint8_t step = 0; // ตำแหน่งไฟวิ่ง 0 ถึง 3

void setup() {
  Serial.begin(115200);
  pinMode(LED2_PIN, OUTPUT);
  pinMode(LED3_PIN, OUTPUT);
  pinMode(LED4_PIN, OUTPUT);
  pinMode(LED5_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP); // ปล่อย = Pull-up ดึงขึ้น 3.3 V (HIGH), กด = ลัดลง GND (LOW)
}

void loop() {
  bool pressed = !digitalRead(BUTTON_PIN); // Active-Low: อ่านได้ LOW (0) แปลว่ากด จึงกลับค่าด้วย !
  uint8_t bits = 1 << step;                // 0001 → 0010 → 0100 → 1000
  if (pressed) {
    bits = bits ^ ALL_FOUR; // XOR กับ 1111 กลับทุกบิต เช่น 0001 → 1110
  }

  // มาสก์ทีละบิต: ผลของ & ไม่เป็นศูนย์แปลว่าบิตนั้นเปิดอยู่
  digitalWrite(LED2_PIN, (bits & 0b0001) ? HIGH : LOW);
  digitalWrite(LED3_PIN, (bits & 0b0010) ? HIGH : LOW);
  digitalWrite(LED4_PIN, (bits & 0b0100) ? HIGH : LOW);
  digitalWrite(LED5_PIN, (bits & 0b1000) ? HIGH : LOW);

  Serial.print("step=");
  Serial.print(step);
  Serial.print(" bits=");
  Serial.print(bits, BIN); // Serial.print ฐานสองไม่เติมศูนย์นำหน้า: 0001 แสดงเป็น 1
  Serial.print(" pressed=");
  Serial.println(pressed);

  step = (step + 1) & 0b11; // & 3 ได้ผลเท่ากับ % 4 สำหรับจำนวนไม่ติดลบ: 0, 1, 2, 3, 0, ...
  delay(250);
}
