/*
 * สูตรแรงดันของ ADC 12 บิต · เฉลย
 */
const int LDR_PIN = 35;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(LDR_PIN);
  float volts = raw * 3.3 / 4095; // 4095 คือค่าดิบที่ 3.3 V
  Serial.print("raw=");
  Serial.print(raw);
  Serial.print(" V=");
  Serial.println(volts);
  delay(500);
}
