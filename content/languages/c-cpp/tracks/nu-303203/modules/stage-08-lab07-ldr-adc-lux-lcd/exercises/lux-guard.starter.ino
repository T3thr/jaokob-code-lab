/*
 * ส่องไฟฉายใส่ LDR จนแรงดันเหลือ 0 แล้วลักซ์กลายเป็น inf
 * กันแรงดันที่ต่ำเกินไปไว้ก่อนเข้าสูตร
 */
float toLux(float volt_LDR) {
  // TODO: ถ้าต่ำกว่า 0.01 V ให้ถือว่าเป็น 0.01 V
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
