/*
 * รถไฟที่ช้าสะสม
 * รถออกทุก 100 ms ส่วน loop() มาดูนาฬิกาทุก 30 ms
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
    nextAt = now + 100; // TODO: ช้าหนึ่งครั้ง ทำไมขบวนต่อไปต้องช้าตาม
  }
}
