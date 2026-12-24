/*
 * ไฟดวงแรกที่คิดกระแสก่อนต่อ
 * LED1 ต่อผ่าน 220 โอห์มที่ GPIO 23 ส่วนปุ่ม BTN1 ต่อจาก GPIO 4 ลงกราวด์
 *
 * เป้าหมาย: พิมพ์กระแสของตัวต้านทานสองค่าก่อน แล้วให้ LED1 ติดเฉพาะตอนกดปุ่ม
 */
const int LED_PIN = 23;
const int BUTTON_PIN = 4;

const float SUPPLY_V = 3.3;  // แรงดันของขาที่สั่ง HIGH
const float LED_VF = 2.0;    // แรงดันตกคร่อม LED สีแดงโดยประมาณ
const float LIMIT_MA = 20.0; // งบต่อหนึ่งขาที่เราตั้งไว้

bool wasPressed = false;

float ledCurrentMa(float ohms) {
  // TODO 1: LED กินแรงดันไปส่วนหนึ่งก่อน ที่เหลือจึงตกคร่อมตัวต้านทาน
  return SUPPLY_V / ohms * 1000.0; // คูณ 1000 เปลี่ยนแอมป์เป็นมิลลิแอมป์
}

void reportCurrent(float ohms) {
  float mA = ledCurrentMa(ohms);
  Serial.print(ohms, 0);
  Serial.print(" ohm -> ");
  Serial.print(mA);
  // TODO 2: ถ้าเกิน LIMIT_MA ให้ลงท้ายด้วย " mA TOO HIGH"
  Serial.println(" mA OK");
}

void setup() {
  Serial.begin(115200);
  reportCurrent(220);
  reportCurrent(47);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP); // ต่อตัวต้านทานดึงขึ้นข้างในชิป
}

void loop() {
  // TODO 3: ปุ่มนี้ต่อลงกราวด์ ตอนกดขาจะอ่านได้อะไร
  bool pressed = digitalRead(BUTTON_PIN) == HIGH;
  if (pressed != wasPressed) { // รายงานเฉพาะตอนเปลี่ยน
    wasPressed = pressed;
    // TODO 4: สั่ง LED1 ให้ตรงกับ pressed
    Serial.println(pressed ? "LED1 ON" : "LED1 OFF");
  }
  delay(20);
}
