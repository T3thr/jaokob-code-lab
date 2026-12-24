/*
 * ISR ที่ทำงานเกินหน้าที่ · เฉลย
 */
const int BUTTON_PIN = 4;
volatile bool pressed = false;

void IRAM_ATTR onPress() {
  pressed = true;
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);
}

void loop() {
  if (pressed) {
    pressed = false; // ล้างก่อนทำงาน การกดที่มาระหว่างนั้นจะได้ไม่หาย
    Serial.println("loop prints");
  }
}
