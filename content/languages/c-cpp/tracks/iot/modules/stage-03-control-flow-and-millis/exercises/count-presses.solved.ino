/*
 * นับครั้งที่กด ไม่ใช่นับรอบ · เฉลย
 */
const int BUTTON_PIN = 4;
bool lastPressed = false;
int count = 0;

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  bool pressed = !digitalRead(BUTTON_PIN);
  if (pressed && !lastPressed) { // รอบนี้กด รอบก่อนยังไม่กด
    count++;
    Serial.print("count=");
    Serial.println(count);
  }
  lastPressed = pressed; // จำไว้เทียบรอบหน้า
}
