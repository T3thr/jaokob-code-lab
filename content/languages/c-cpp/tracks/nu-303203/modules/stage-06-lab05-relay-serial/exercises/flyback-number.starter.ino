/*
 * แรงดันย้อนกลับของคอยล์ V = L × dI ÷ dt (คิดเฉพาะขนาด)
 * คอยล์ 0.1 H กระแส 0.07 A ดับสนิทในเวลาที่กำหนดเป็นไมโครวินาที
 */
float kickVolts(float henry, float amp, float microsec) {
  // TODO: หน่วยเวลาในสูตรคือวินาที
  return henry * amp / microsec;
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
