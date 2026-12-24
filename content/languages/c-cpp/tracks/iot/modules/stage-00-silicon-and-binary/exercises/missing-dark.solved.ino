/*
 * ไฟที่ดับไม่ทันเห็น · เฉลย
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.print("ON  t=");
  Serial.println(millis());
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.print("OFF t=");
  Serial.println(millis());
  delay(500); // ช่วงดับก็ต้องรอเหมือนกัน
}
