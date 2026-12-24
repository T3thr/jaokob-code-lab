/*
 * มิเตอร์แสงที่กลับหัว · เฉลย
 */
const int LDR_PIN = 35;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(LDR_PIN);
  int percent = map(raw, 0, 4095, 100, 0); // สลับปลายทาง
  Serial.print("light=");
  Serial.print(percent);
  Serial.println("%");
  delay(500);
}
