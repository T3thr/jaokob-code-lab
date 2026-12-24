/*
 * ไฟวิ่งย้อนทาง · เฉลย
 */
uint8_t step = 0;

void setup() {
  Serial.begin(115200);
  pinMode(26, OUTPUT);
  pinMode(27, OUTPUT);
  pinMode(25, OUTPUT);
  pinMode(33, OUTPUT);
}

void loop() {
  uint8_t bits = 0b1000 >> step; // 1000 → 0100 → 0010 → 0001
  digitalWrite(26, (bits & 0b0001) ? HIGH : LOW);
  digitalWrite(27, (bits & 0b0010) ? HIGH : LOW);
  digitalWrite(25, (bits & 0b0100) ? HIGH : LOW);
  digitalWrite(33, (bits & 0b1000) ? HIGH : LOW);
  Serial.println(bits, BIN);
  step = (step + 1) & 0b11;
  delay(250);
}
