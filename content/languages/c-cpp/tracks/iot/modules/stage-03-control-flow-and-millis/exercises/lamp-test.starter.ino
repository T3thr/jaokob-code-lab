/*
 * ไล่ทดสอบไฟสี่ดวง
 * แถวนี้มีสี่ช่อง คือช่อง 0 ถึง 3 แต่ลูปเดินไปถึงช่อง 4
 */
const int LED_PINS[4] = {26, 27, 25, 33};

void setup() {
  Serial.begin(115200);
  for (int i = 0; i <= 4; i++) { // TODO: หยุดก่อนเลยขอบแถว
    pinMode(LED_PINS[i], OUTPUT);
    digitalWrite(LED_PINS[i], HIGH);
    Serial.print("test GPIO ");
    Serial.println(LED_PINS[i]);
  }
}

void loop() {}
