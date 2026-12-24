/*
 * นับเลขฐานสองด้วยไฟสี่ดวง · เฉลย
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
  digitalWrite(26, (count & 0b0001) ? HIGH : LOW);
  digitalWrite(27, (count & 0b0010) ? HIGH : LOW);
  digitalWrite(25, (count & 0b0100) ? HIGH : LOW);
  digitalWrite(33, (count & 0b1000) ? HIGH : LOW);
  Serial.print(count);
  Serial.print(" = ");
  Serial.println(count, BIN);
  count = (count + 1) & 0b1111; // 16 คือ 10000 ตัดเหลือ 0000
  delay(500);
}
