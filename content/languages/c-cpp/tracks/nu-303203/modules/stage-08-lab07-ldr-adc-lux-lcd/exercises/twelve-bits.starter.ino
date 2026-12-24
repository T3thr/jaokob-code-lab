/*
 * ย้ายสูตรแรงดันจากสมุดมาใช้กับ GPIO 35 ของ ESP32
 * เลื่อนแถบ LDR ไว้กลางทางแล้วรัน ได้แรงดันสูงกว่าไฟเลี้ยง 3.3 V เสียอีก
 */
const int LDR_PIN = 35;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(LDR_PIN);
  float volts = raw * 3.3 / 1024; // TODO: ค่าดิบสูงสุดของ ESP32 คือเท่าไร
  Serial.print("raw=");
  Serial.print(raw);
  Serial.print(" V=");
  Serial.println(volts);
  delay(500);
}
