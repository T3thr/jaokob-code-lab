/*
 * ถ้าลอกเลข GPIO จากสมุดแล็บไปใช้บน ESP32 ตรง ๆ ขาไหนเสี่ยง
 * ESP32 อ่านขา 0, 2, 5, 12 และ 15 ตอนบูตเพื่อเลือกวิธีเริ่มทำงาน
 */
int pins[] = {D0, D1, D2, D3, D4, D5, D6, D7, D8};

bool isStrapping(int gpio) {
  // TODO: คืน true เมื่อ gpio เป็นหนึ่งในห้าขานั้น
  return false;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 9; i++) {
    Serial.print("D");
    Serial.print(i);
    Serial.print(" GPIO ");
    Serial.print(pins[i]);
    Serial.println(isStrapping(pins[i]) ? " AVOID" : " ok");
  }
}

void loop() {}
