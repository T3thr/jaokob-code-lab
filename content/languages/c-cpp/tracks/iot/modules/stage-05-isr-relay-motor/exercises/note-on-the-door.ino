/*
 * โน้ตหนึ่งใบจาก ISR
 * loop() ติดงานอยู่ครั้งละ 500 ms แต่การกดสั้น ๆ ก็ไม่หาย เพราะ ISR จดธงไว้ให้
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
  delay(500); // งานยาวที่ทำให้ loop() ไม่ว่าง
  if (pressed) {
    pressed = false;
    Serial.print("saw the note at ");
    Serial.println(millis());
  }
}
