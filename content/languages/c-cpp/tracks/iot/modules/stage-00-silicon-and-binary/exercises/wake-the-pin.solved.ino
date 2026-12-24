/*
 * ปลุกขา 23 · เฉลย
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT); // ต้องมาก่อน digitalWrite เสมอ
  digitalWrite(LED_PIN, HIGH);
  Serial.println("ready");
}

void loop() {}
