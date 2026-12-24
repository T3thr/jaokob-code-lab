/*
 * นาฬิกาปลุกที่ดังก่อนเวลา
 * ฉากนี้เริ่มก่อน millis() วนกลับศูนย์ 150 ms และนัดไว้อีก 200 ms
 */
unsigned long nextAt = 0;
unsigned long startMs = 0;

void setup() {
  Serial.begin(115200);
  startMs = millis();
  nextAt = startMs + 200;
}

void loop() {
  unsigned long now = millis();
  if (now >= nextAt) { // TODO: nextAt วนเป็น 50 ไปแล้ว ส่วน now ยังเป็นเลขสี่พันล้าน
    Serial.print("ring after ");
    Serial.println(now - startMs);
    nextAt += 200;
  }
}
