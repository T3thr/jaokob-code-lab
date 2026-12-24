/*
 * หมุนแล้วดูตัวเลข
 * เลื่อนแถบ POT-1 บนบอร์ดจำลอง ทายค่าดิบก่อน แล้วดูว่าใกล้แค่ไหน
 */
const int POT_PIN = 34;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(POT_PIN);
  Serial.print("raw=");
  Serial.println(raw);
  delay(500);
}
