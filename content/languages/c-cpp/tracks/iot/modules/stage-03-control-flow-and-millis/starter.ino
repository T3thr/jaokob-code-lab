/*
 * Stage 3 · Control Flow & millis(): SOS State Machine แบบไม่บล็อก · โค้ดตั้งต้น (เวอร์ชันบล็อก)
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-led-btn.diagram.json)
 *
 * โค้ดนี้ทำงานได้ แต่ CPU ยืนรอใน delay(2000) เกือบตลอดเวลา
 * ลองกดปุ่ม BTN1 สั้น ๆ 0.3 วินาทีระหว่างที่ LED1 ค้างอยู่ แล้วดูว่า LED สถานะบน GPIO 2 รู้ตัวไหม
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
  delay(2000); // CPU ยืนนับเวลาอยู่ตรงนี้ 2 วินาที ไม่มีใครไปอ่านปุ่ม
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(2000);

  bool pressed = !digitalRead(BUTTON_PIN); // อ่านปุ่มได้แค่ตรงนี้ ทุก ๆ 4 วินาที
  digitalWrite(STATUS_PIN, pressed ? HIGH : LOW);

  // TODO 1: ลบ delay() ทั้งหมด แล้วเปลี่ยนเป็น State Machine ที่เล่น SOS_PATTERN[] ทีละช่อง
  //         ช่องคู่ = LED ติด, ช่องคี่ = LED ดับ และพิมพ์ "t=<เวลา> step=<ช่อง> ON/OFF" ทุกก้าว
  // TODO 2: ใช้ตัวแปร deadline เช่น unsigned long nextAt และเงื่อนไข (long)(millis() - nextAt) >= 0
  // TODO 3: อ่านปุ่มทุกรอบ loop แล้วพิมพ์ "BTN DOWN t=<เวลา>" / "BTN UP t=<เวลา>" เฉพาะตอนสถานะเปลี่ยน
}
