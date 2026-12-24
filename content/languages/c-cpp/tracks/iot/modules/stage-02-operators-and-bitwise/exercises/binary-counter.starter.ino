/*
 * นับเลขฐานสองด้วยไฟสี่ดวง
 * เริ่มที่ 13 ไล่ขึ้นไป 14, 15 แล้วต้องวนกลับ 0 เพราะมีไฟแค่สี่ดวง
 */
uint8_t count = 13;

void setup() {
  Serial.begin(115200);
  pinMode(26, OUTPUT);
  pinMode(27, OUTPUT);
  pinMode(25, OUTPUT);
  pinMode(33, OUTPUT);
}

void loop() {
  // TODO 1: สั่งไฟทั้งสี่ดวงตามบิต 0 ถึง 3 ของ count
  Serial.print(count);
  Serial.print(" = ");
  Serial.println(count, BIN);
  count = count + 1; // TODO 2: เก็บไว้แค่ 4 บิตล่าง
  delay(500);
}
