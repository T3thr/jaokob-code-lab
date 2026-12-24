/*
 * รถไฟที่ช้าสะสม · เฉลย
 */
unsigned long nextAt = 0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  unsigned long now = millis();
  if ((long)(now - nextAt) >= 0) {
    Serial.print("plan=");
    Serial.print(nextAt);
    Serial.print(" real=");
    Serial.println(now);
    nextAt += 100; // นับจากตารางเดิม ช้าแค่ขบวนไหนก็จบที่ขบวนนั้น
  }
}
