/*
 * แรงดันย้อนกลับของคอยล์ · เฉลย
 */
float kickVolts(float henry, float amp, float microsec) {
  return henry * amp / (microsec / 1000000.0); // 1 วินาที = 1,000,000 ไมโครวินาที
}

void setup() {
  Serial.begin(115200);
  const float times[] = {10, 100, 1000};
  for (int i = 0; i < 3; i++) {
    Serial.print(times[i], 0);
    Serial.print(" us -> ");
    Serial.print(kickVolts(0.1, 0.07, times[i]), 1);
    Serial.println(" V");
  }
}

void loop() {}
