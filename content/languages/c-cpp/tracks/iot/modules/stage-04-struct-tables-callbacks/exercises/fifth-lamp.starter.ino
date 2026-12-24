/*
 * ไฟดวงที่ห้า
 * เพิ่ม LED1 ที่ GPIO 23 ให้ติดพร้อมเพื่อน แก้แค่ตารางกับบรรทัดนับแถว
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
    // TODO 1: เติมแถวของ LED1
};
const int OUTPUT_COUNT = 4; // TODO 2: ให้คอมไพเลอร์นับแถวเอง

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < OUTPUT_COUNT; i++) {
    pinMode(OUTPUTS[i].pin, OUTPUT);
    digitalWrite(OUTPUTS[i].pin, HIGH);
  }
  Serial.print("last=");
  Serial.println(OUTPUTS[OUTPUT_COUNT - 1].name);
}

void loop() {}
