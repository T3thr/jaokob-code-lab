/*
 * bool หนึ่งตัวสลับไฟหนึ่งดวง · เฉลย
 */
const int LED_PIN = 23;
bool isOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  isOn = !isOn; // เขียนแค่ !isOn เฉย ๆ จะได้ค่าใหม่ที่ไม่มีใครเก็บ
  digitalWrite(LED_PIN, isOn);
  Serial.print("on=");
  Serial.println(isOn);
  delay(500);
}
