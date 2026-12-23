/*
 * Stage 0 · Silicon & Binary · โค้ดตั้งต้น
 * LED1 ผ่าน 220 Ω บน GPIO 23
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier1-led-btn.diagram.json
 *
 * กดรันได้ทันที แต่ LED1 จะไม่ติดเลย
 * ลองทายก่อนว่าเพราะอะไร แล้วอ่านข้อความจากตัวแปลภาษา
 */
const int LED_PIN = 23;
const int BLINK_MS = 500;

void setup() {
  Serial.begin(115200);
  // TODO 1: ตั้ง LED_PIN เป็น OUTPUT
  // TODO 2: พิมพ์ "GPIO 23 = 0b10111 = 0x17"
  //   ฐานสอง:   Serial.print(LED_PIN, BIN)
  //   ฐานสิบหก: Serial.println(LED_PIN, HEX)
  // TODO 3: คำนวณ (3.3 - 2.0) / 220.0 * 1000.0
  //   เก็บในตัวแปร float แล้วพิมพ์
  //   "I = (3.3 - 2.0) / 220 = 5.91 mA"
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("1 HIGH 3.3V");
  delay(BLINK_MS);
  // TODO 4: สั่ง LOW แล้วพิมพ์ "0 LOW 0V"
  //   จากนั้นหน่วงเวลาอีก BLINK_MS
}
