/*
 * ขานชื่อทีละแถว
 * ลูปเดียวอ่านทั้งตาราง ลองเพิ่มแถว {23, "LED1"} แล้วรันใหม่โดยไม่แก้ลูป
 */
struct Output {
  uint8_t pin;
  const char *name;
};

const struct Output OUTPUTS[] = {
    {26, "LED2"},
    {27, "LED3"},
    {25, "LED4"},
    {33, "LED5"},
};
const int OUTPUT_COUNT = sizeof(OUTPUTS) / sizeof(OUTPUTS[0]);

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < OUTPUT_COUNT; i++) {
    Serial.print(i);
    Serial.print(" GPIO ");
    Serial.print(OUTPUTS[i].pin);
    Serial.print(" ");
    Serial.println(OUTPUTS[i].name);
  }
}

void loop() {}
