/*
 * หลอดไฟสองสวิตช์
 * แป้น 1 หรือ 2 สลับไฟได้ทั้งคู่ ตอนนี้ไฟติดแล้วไม่ยอมดับ และรีเลย์ดูดตั้งแต่เปิดเครื่อง
 */
const int RELAY_PIN = 16; // Active-Low
bool lampOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  // TODO 1: ปล่อยรีเลย์ทันที
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    if (key == '1' || key == '2') {
      lampOn = true; // TODO 2: สลับจากค่าเดิม
      digitalWrite(RELAY_PIN, lampOn ? LOW : HIGH);
      Serial.println(lampOn ? "Lamp ON" : "Lamp OFF");
    }
  }
}
