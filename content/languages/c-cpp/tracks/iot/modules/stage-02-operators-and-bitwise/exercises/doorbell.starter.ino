/*
 * กริ่งที่ติดตอนไม่มีใครกด
 * LED2 ต้องติดเฉพาะตอนกด BTN1 ค้าง
 */
const int LED2_PIN = 26;
const int BUTTON_PIN = 4;

void setup() {
  Serial.begin(115200);
  pinMode(LED2_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN); // TODO: ขานี้กดแล้วอ่านได้อะไร
  digitalWrite(LED2_PIN, pressed ? HIGH : LOW);
  Serial.print("pressed=");
  Serial.println(pressed);
  delay(100);
}
