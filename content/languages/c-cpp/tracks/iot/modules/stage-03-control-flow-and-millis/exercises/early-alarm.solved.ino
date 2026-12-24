/*
 * นาฬิกาปลุกที่ดังก่อนเวลา · เฉลย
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
  if ((long)(now - nextAt) >= 0) { // ลบก่อน แล้วดูเครื่องหมาย ติดลบแปลว่ายังไม่ถึง
    Serial.print("ring after ");
    Serial.println(now - startMs);
    nextAt += 200;
  }
}
