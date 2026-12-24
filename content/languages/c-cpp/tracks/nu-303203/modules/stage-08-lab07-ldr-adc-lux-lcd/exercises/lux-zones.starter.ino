/*
 * ตารางที่ 7.1 ตรงเส้นแบ่งพอดีต้องอยู่ฝั่งไหน
 * ไม่ต้องต่อเซนเซอร์ ป้อนค่าลักซ์ที่เส้นแบ่งเข้าไปตรง ๆ เลย
 */
const float SAMPLES[] = {20, 20.5, 100, 100.5, 200, 200.5};

bool relayOne(float lux) {
  return lux >= 20 && lux < 100 || lux > 200; // TODO: เทียบกับเครื่องหมายในตารางทีละช่อง
}

bool relayTwo(float lux) {
  return lux >= 100; // TODO
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 6; i++) {
    Serial.print(SAMPLES[i], 1);
    Serial.print(relayOne(SAMPLES[i]) ? " ON" : " OFF");
    Serial.println(relayTwo(SAMPLES[i]) ? " ON" : " OFF");
  }
}

void loop() {}
