/*
 * ไฟดวงแรกที่คิดกระแสก่อนต่อ · เฉลย
 * LED1 ต่อผ่าน 220 โอห์มที่ GPIO 23 ส่วนปุ่ม BTN1 ต่อจาก GPIO 4 ลงกราวด์
 */
const int LED_PIN = 23;
const int BUTTON_PIN = 4;

const float SUPPLY_V = 3.3;  // แรงดันของขาที่สั่ง HIGH
const float LED_VF = 2.0;    // แรงดันตกคร่อม LED สีแดงโดยประมาณ
const float LIMIT_MA = 20.0; // งบต่อหนึ่งขาที่เราตั้งไว้

bool wasPressed = false;

float ledCurrentMa(float ohms) {
  return (SUPPLY_V - LED_VF) / ohms * 1000.0; // แอมป์เป็นมิลลิแอมป์
}

void reportCurrent(float ohms) {
  float mA = ledCurrentMa(ohms);
  Serial.print(ohms, 0);
  Serial.print(" ohm -> ");
  Serial.print(mA);
  Serial.println(mA <= LIMIT_MA ? " mA OK" : " mA TOO HIGH");
}

void setup() {
  Serial.begin(115200);
  reportCurrent(220);
  reportCurrent(47);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP); // ปล่อยปุ่ม = HIGH, กด = LOW
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  if (pressed != wasPressed) { // รายงานเฉพาะตอนเปลี่ยน
    wasPressed = pressed;
    digitalWrite(LED_PIN, pressed ? HIGH : LOW);
    Serial.println(pressed ? "LED1 ON" : "LED1 OFF");
  }
  delay(20);
}
