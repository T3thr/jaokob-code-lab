/*
 * กดสั้นกับกดค้าง · เฉลย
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
  if (pressed && !longDone && millis() - pressedAt >= LONG_MS) {
    longDone = true; // กันไม่ให้รายงานซ้ำทุกรอบที่ยังค้างอยู่
    report("LONG");
  }
  if (!pressed && lastPressed && !longDone) report("SHORT");
  lastPressed = pressed;
}
