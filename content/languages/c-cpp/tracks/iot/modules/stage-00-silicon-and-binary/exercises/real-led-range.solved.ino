/*
 * LED จริงไม่ได้มีค่าเดียว · เฉลย
 */
const float OHMS = 220.0;

void setup() {
  Serial.begin(115200);
  float at18 = (3.3 - 1.8) / OHMS * 1000.0;
  Serial.print("1.8 V -> ");
  Serial.print(at18);
  Serial.println(" mA");
  float at22 = (3.3 - 2.2) / OHMS * 1000.0;
  Serial.print("2.2 V -> ");
  Serial.print(at22);
  Serial.println(" mA");
  float worst = (3.3 - 1.8) / 209.0 * 1000.0; // LED กินไฟน้อยสุด คู่กับตัวต้านทานต่ำสุด
  Serial.print("worst -> ");
  Serial.print(worst);
  Serial.println(" mA");
}

void loop() {}
