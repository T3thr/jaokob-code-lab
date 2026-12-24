/*
 * ไฟวิ่งย้อนทาง
 * ให้เริ่มที่ LED5 (0b1000) แล้ววิ่งลงมาจบที่ LED2 (0b0001)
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
  uint8_t bits = 1 << step; // TODO: เริ่มจากบิตบนสุด แล้วเลื่อนไปอีกทาง
  digitalWrite(26, (bits & 0b0001) ? HIGH : LOW);
  digitalWrite(27, (bits & 0b0010) ? HIGH : LOW);
  digitalWrite(25, (bits & 0b0100) ? HIGH : LOW);
  digitalWrite(33, (bits & 0b1000) ? HIGH : LOW);
  Serial.println(bits, BIN);
  step = (step + 1) & 0b11;
  delay(250);
}
