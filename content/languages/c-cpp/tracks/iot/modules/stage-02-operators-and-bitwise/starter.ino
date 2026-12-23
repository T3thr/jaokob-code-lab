/*
 * Stage 2 · Operators & Bitwise · โค้ดตั้งต้น
 * ไฟวิ่ง 4 ดวงด้วย 1 << step + ปุ่ม Active-Low
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier1-4led-shift.diagram.json
 *
 * รันแล้วดู Serial Monitor: ยังไม่กดปุ่มเลย
 * แต่โปรแกรมกลับบอกว่า pressed=1
 * ตามหาว่าบรรทัดไหนเข้าใจขา INPUT_PULLUP ผิด
 */
const int LED2_PIN = 26;
const int LED3_PIN = 27;
const int LED4_PIN = 25;
const int LED5_PIN = 33;
const int BUTTON_PIN = 4;
const uint8_t ALL_FOUR = 0b1111;

uint8_t step = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LED2_PIN, OUTPUT);
  pinMode(LED3_PIN, OUTPUT);
  pinMode(LED4_PIN, OUTPUT);
  pinMode(LED5_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  // กับดัก: ขา INPUT_PULLUP ตอนกดอ่านได้อะไร?
  bool pressed = (digitalRead(BUTTON_PIN) == HIGH);
  uint8_t bits = 1 << step;
  // TODO 1: ถ้ากดปุ่ม ให้กลับทุกบิตของ bits
  //   ด้วย XOR กับ ALL_FOUR
  // TODO 2: สั่ง LED2 ถึง LED5 ตามบิต 0 ถึง 3
  //   LED2 ใช้ (bits & 0b0001) ? HIGH : LOW
  //   ดวงอื่นเปลี่ยนมาสก์ตามบิตของตัวเอง
  Serial.print("step=");
  Serial.print(step);
  Serial.print(" bits=");
  Serial.print(bits, BIN);
  Serial.print(" pressed=");
  Serial.println(pressed);
  step = (step + 1) & 0b11;
  delay(250);
}
