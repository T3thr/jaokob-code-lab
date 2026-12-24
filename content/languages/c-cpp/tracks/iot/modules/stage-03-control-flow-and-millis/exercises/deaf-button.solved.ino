/*
 * ไฟกะพริบที่ไม่ยอมฟังปุ่ม · เฉลย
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
  if ((long)(millis() - nextAt) >= 0) { // ยังไม่ถึงนัดก็ผ่านไปเลย
    nextAt += 500;
    isOn = !isOn;
    digitalWrite(LED_PIN, isOn);
  }

  bool pressed = !digitalRead(BUTTON_PIN); // บรรทัดนี้ได้ทำงานทุกรอบ
  if (pressed && !lastPressed) Serial.println("press seen");
  lastPressed = pressed;
}
