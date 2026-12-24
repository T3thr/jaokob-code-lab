/*
 * กดแป้น 1 แล้วรีเลย์ไม่ขยับ ทั้งที่ Serial บอกว่ามีข้อมูลเข้ามา
 * ดูเลขที่พิมพ์หลังคำว่า got แล้วแก้เงื่อนไขหนึ่งจุด
 */
const int RELAY_PIN = 16;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    Serial.print("got ");
    Serial.println(key);
    if (key == 1) { // TODO: แป้น 1 ส่งอะไรมาแน่
      digitalWrite(RELAY_PIN, LOW);
      Serial.println("relay ON");
    }
  }
}
