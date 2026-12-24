/*
 * สามสิบวันมีกี่มิลลิวินาที · เฉลย
 */
void setup() {
  Serial.begin(115200);
  uint32_t month = 1000UL * 60 * 60 * 24 * 30; // UL ทำให้คูณกันแบบ unsigned long ตั้งแต่ตัวแรก
  Serial.print("30 days = ");
  Serial.print(month);
  Serial.println(" ms");
}

void loop() {}
