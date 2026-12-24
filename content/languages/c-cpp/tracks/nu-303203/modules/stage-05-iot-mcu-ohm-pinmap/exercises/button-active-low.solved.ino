/*
 * ไฟติดเฉพาะตอนกด BTN1 · เฉลย
 */
void setup() {
  Serial.begin(115200);
  pinMode(23, OUTPUT);
  pinMode(4, INPUT_PULLUP);
}

void loop() {
  int level = digitalRead(4);
  digitalWrite(23, !level); // กด = LOW จึงกลับค่าก่อนส่งให้ไฟ
  Serial.print("GPIO4=");
  Serial.println(level);
  delay(100);
}
