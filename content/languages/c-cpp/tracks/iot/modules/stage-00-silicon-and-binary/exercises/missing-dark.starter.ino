/*
 * ไฟที่ดับไม่ทันเห็น
 * millis() บอกว่าผ่านมากี่มิลลิวินาทีแล้ว ใช้ดูว่าแต่ละช่วงยาวเท่าไร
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
  // TODO: ช่วงดับยาวแค่ 1 ms ทำให้ยาว 500 ms เท่าช่วงติด
}
