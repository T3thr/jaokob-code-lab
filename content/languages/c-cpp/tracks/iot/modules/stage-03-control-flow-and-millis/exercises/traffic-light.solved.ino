/*
 * ไฟจราจรสามสถานะ · เฉลย
 */
const int PINS[3] = {25, 27, 26};
const unsigned long HOLD_MS[3] = {300, 100, 300};
int state = 0; // 0 เขียว 1 เหลือง 2 แดง
unsigned long nextAt = 0;

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 3; i++) pinMode(PINS[i], OUTPUT);
}

void loop() {
  unsigned long now = millis();
  if ((long)(now - nextAt) >= 0) {
    for (int i = 0; i < 3; i++) digitalWrite(PINS[i], i == state ? HIGH : LOW);
    Serial.print("t=");
    Serial.print(now);
    Serial.print(" state=");
    Serial.println(state);
    nextAt += HOLD_MS[state];
    state = (state + 1) % 3; // 3 สถานะไม่ใช่กำลังของสอง จึงใช้ % ไม่ใช่ &
  }
}
