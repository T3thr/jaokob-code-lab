/*
 * ไฟประภาคาร · เฉลย
 */
const int LED_PIN = 23;

void light(int level, int ms) {
  digitalWrite(LED_PIN, level);
  Serial.print("t=");
  Serial.print(millis());
  Serial.println(level == HIGH ? " on" : " off");
  delay(ms);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  light(HIGH, 200);
  light(LOW, 200);
  light(HIGH, 200);
  light(LOW, 1400);
}
