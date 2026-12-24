/*
 * กัน pow(0, -3.15) ที่ได้ค่าอนันต์ · เฉลย
 */
float toLux(float volt_LDR) {
  if (volt_LDR < 0.01f) volt_LDR = 0.01f;
  return 42.0 * pow(volt_LDR, -3.15);
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  float volts = analogRead(35) * 3.3 / 4095;
  Serial.print("V=");
  Serial.print(volts);
  Serial.print(" lux=");
  Serial.println(toLux(volts));
  delay(500);
}
