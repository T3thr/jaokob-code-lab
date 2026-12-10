/*
 * Stage 0 · Silicon & Binary: LED1 ผ่าน 220 Ω บน GPIO 23 · โค้ดตั้งต้น
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-led-btn.diagram.json)
 *
 * กดรันได้ทันที แต่ LED1 บนบอร์ดจำลองจะไม่ติดเลย ลองทายก่อนว่าเพราะอะไร
 * แล้วดูคำเตือนในแผง Diagnostics ประกอบ
 */
const int LED_PIN = 23;
const int BLINK_MS = 500;

void setup() {
  Serial.begin(115200);
  // TODO 1: ตั้ง LED_PIN เป็น OUTPUT
  // TODO 2: พิมพ์บรรทัด "GPIO 23 = 0b10111 = 0x17"
  //         ใช้ Serial.print(LED_PIN, BIN) และ Serial.println(LED_PIN, HEX)
  // TODO 3: คำนวณ (3.3 - 2.0) / 220.0 * 1000.0 เก็บในตัวแปร float
  //         แล้วพิมพ์บรรทัด "I = (3.3 - 2.0) / 220 = 5.91 mA"
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("1 HIGH 3.3V");
  delay(BLINK_MS);
  // TODO 4: สั่ง LOW, พิมพ์ "0 LOW 0V" แล้วหน่วงเวลาอีก BLINK_MS
}
