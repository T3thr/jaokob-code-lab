/*
 * วงเล็บที่หายไป · เฉลย
 */
const uint8_t status = 0b0011;

void setup() {
  Serial.begin(115200);
  if ((status & 0b0100) == 0) { // มาสก์ก่อน แล้วค่อยเทียบ
    Serial.println("pump ON");
  } else {
    Serial.println("pump OFF");
  }
}

void loop() {}
