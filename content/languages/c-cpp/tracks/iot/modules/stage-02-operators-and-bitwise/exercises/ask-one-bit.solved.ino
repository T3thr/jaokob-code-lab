/*
 * ถามทีละบิต · เฉลย
 */
const uint8_t doors = 0b1010;

void setup() {
  Serial.begin(115200);
  // & เทียบทีละบิต เหลือเฉพาะบิตที่มาสก์เปิดไว้
  Serial.print("door0=");
  Serial.println((doors & 0b0001) ? 1 : 0);
  Serial.print("door1=");
  Serial.println((doors & 0b0010) ? 1 : 0);
  Serial.print("door2=");
  Serial.println((doors & 0b0100) ? 1 : 0);
  Serial.print("door3=");
  Serial.println((doors & 0b1000) ? 1 : 0);
}

void loop() {}
