/*
 * Stage 3 · Control Flow & millis() · โค้ดตั้งต้น
 * SOS State Machine (ไฟล์นี้คือเวอร์ชันบล็อก)
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier1-led-btn.diagram.json
 *
 * กดรันได้ทันที แต่โค้ดยืนรอใน delay(2000) เกือบตลอด
 * ลองกดปุ่ม BTN1 สั้น ๆ ระหว่างที่ LED1 ค้างอยู่
 * แล้วดูว่า LED สถานะบน GPIO 2 รู้ตัวไหม
 */
const int LED_PIN = 23;
const int STATUS_PIN = 2;
const int BUTTON_PIN = 4;
const int PATTERN_LENGTH = 18;

const unsigned long SOS_PATTERN[PATTERN_LENGTH] = {
    200, 200, 200, 200, 200, 600,
    600, 200, 600, 200, 600, 600,
    200, 200, 200, 200, 200, 1400
};

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(STATUS_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON");
  delay(2000); // ยืนรอ 2 วินาที ไม่มีใครไปอ่านปุ่ม
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(2000);

  // อ่านปุ่มได้แค่ตรงนี้ ทุก ๆ 4 วินาที
  bool pressed = !digitalRead(BUTTON_PIN);
  digitalWrite(STATUS_PIN, pressed ? HIGH : LOW);

  // TODO 1: ลบ delay() ทั้งหมด แล้วเล่น SOS_PATTERN[]
  //   ทีละช่อง ช่องคู่ = LED ติด, ช่องคี่ = LED ดับ
  //   พิมพ์ทุกก้าว "t=<เวลา> step=<ช่อง> ON" หรือ OFF
  // TODO 2: จดเวลานัดไว้ใน unsigned long nextAt
  //   แล้วถามด้วย (long)(now - nextAt) >= 0
  // TODO 3: อ่านปุ่มทุกรอบ พิมพ์เฉพาะตอนสถานะเปลี่ยน
  //   "BTN DOWN t=<เวลา>" หรือ "BTN UP t=<เวลา>"
}
