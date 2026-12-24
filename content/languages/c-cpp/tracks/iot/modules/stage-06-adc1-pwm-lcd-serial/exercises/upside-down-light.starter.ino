/*
 * มิเตอร์แสงที่กลับหัว
 * ห้องสว่างต้องได้ราว 91% ห้องมืดราว 10%
 */
const int LDR_PIN = 35;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(LDR_PIN);
  int percent = map(raw, 0, 4095, 0, 100); // TODO: ค่าดิบน้อยแปลว่าสว่างมาก
  Serial.print("light=");
  Serial.print(percent);
  Serial.println("%");
  delay(500);
}
