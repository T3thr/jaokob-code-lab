/*
 * กดสั้นกับกดค้าง
 * ปล่อยก่อน 1 วินาทีคือ SHORT กดค้างครบ 1 วินาทีคือ LONG ทันทีโดยไม่ต้องรอปล่อย
 */
const int BUTTON_PIN = 4;
const unsigned long LONG_MS = 1000;
bool lastPressed = false;
bool longDone = false;
unsigned long pressedAt = 0;

void report(const char *what) {
  Serial.print(what);
  Serial.print(" t=");
  Serial.println(millis());
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  bool pressed = !digitalRead(BUTTON_PIN);
  if (pressed && !lastPressed) {
    pressedAt = millis();
    longDone = false;
  }
  // TODO 1: ถ้ายังกดอยู่ ครบ LONG_MS แล้ว และยังไม่เคยรายงาน ให้ report("LONG")
  // TODO 2: ถ้าเพิ่งปล่อย และครั้งนี้ยังไม่ได้เป็น LONG ให้ report("SHORT")
  lastPressed = pressed;
}
