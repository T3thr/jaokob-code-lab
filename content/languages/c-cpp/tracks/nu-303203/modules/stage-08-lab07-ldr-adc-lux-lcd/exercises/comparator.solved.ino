/*
 * เลียนแบบ LM393 บนโมดูล LDR ด้วยโค้ด · เฉลย
 * POT-1 เล่นเป็นตัวปรับ VR (ขา +) ส่วน LDR คือ A0 ของโมดูล (ขา -)
 * ขา + สูงกว่า ให้ D0 เป็น HIGH ถ้าไม่ใช่ให้เป็น LOW และไฟ D0 LED ติดตอน LOW
 */
const int D0_LED_PIN = 26; // LED2 แทน D0 LED

void setup() {
  Serial.begin(115200);
  pinMode(D0_LED_PIN, OUTPUT);
}

void loop() {
  int vrRaw = analogRead(A0);  // 0 ถึง 1023
  int ldrRaw = analogRead(35); // 0 ถึง 4095
  float vrVolts = vrRaw * 3.3 / 1023;
  float ldrVolts = ldrRaw * 3.3 / 4095;

  bool d0 = vrVolts > ldrVolts; // เทียบเป็นโวลต์ทั้งคู่

  digitalWrite(D0_LED_PIN, d0 ? LOW : HIGH);
  Serial.print("VR=");
  Serial.print(vrVolts);
  Serial.print(" A0=");
  Serial.print(ldrVolts);
  Serial.println(d0 ? " D0=HIGH" : " D0=LOW");
  delay(500);
}
