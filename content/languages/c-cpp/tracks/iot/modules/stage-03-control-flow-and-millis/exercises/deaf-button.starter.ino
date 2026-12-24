/*
 * ไฟกะพริบที่ไม่ยอมฟังปุ่ม
 * กดปุ่มสั้น ๆ แล้ว Serial เงียบ ให้ไฟกะพริบโดยไม่ยืนรอ
 */
const int LED_PIN = 23;
const int BUTTON_PIN = 4;
unsigned long nextAt = 0;
bool isOn = false;
bool lastPressed = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  // TODO: ลบ delay แล้วกะพริบเฉพาะตอนถึงเวลานัดใน nextAt
  isOn = !isOn;
  digitalWrite(LED_PIN, isOn);
  delay(500);

  bool pressed = !digitalRead(BUTTON_PIN);
  if (pressed && !lastPressed) Serial.println("press seen");
  lastPressed = pressed;
}
