/*
 * ไฟติดตอนไม่กด แต่ดับตอนกด กลับข้างกับที่อยากได้
 * แก้หนึ่งจุดให้ LED1 ติดเฉพาะตอนกด BTN1
 */
void setup() {
  Serial.begin(115200);
  pinMode(23, OUTPUT);
  pinMode(4, INPUT_PULLUP);
}

void loop() {
  int level = digitalRead(4);
  digitalWrite(23, level); // TODO: ระดับของปุ่มกับระดับของไฟกลับกันอยู่
  Serial.print("GPIO4=");
  Serial.println(level);
  delay(100);
}
