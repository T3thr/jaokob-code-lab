/*
 * วงเล็บที่หายไป
 * บิต 2 ของ status คือถังน้ำเต็ม ตอนนี้ถังยังไม่เต็ม ปั๊มจึงต้องทำงาน
 */
const uint8_t status = 0b0011;

void setup() {
  Serial.begin(115200);
  if (status & 0b0100 == 0) { // TODO: == ทำก่อน &
    Serial.println("pump ON");
  } else {
    Serial.println("pump OFF");
  }
}

void loop() {}
