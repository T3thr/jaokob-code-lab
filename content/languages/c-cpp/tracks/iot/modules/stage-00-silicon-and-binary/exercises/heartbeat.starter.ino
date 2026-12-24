/*
 * จังหวะหัวใจ
 * ติด 100 ดับ 100 ติด 100 แล้วพักยาว 700 รวมหนึ่งรอบ 1000 ms
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("tup");
  delay(100);
  digitalWrite(LED_PIN, LOW);
  // TODO: รอ 100 แล้วติดอีกครั้งพร้อมพิมพ์ "tap" นาน 100 จากนั้นดับแล้วพัก 700
  delay(900);
  Serial.print("next at ");
  Serial.println(millis());
}
