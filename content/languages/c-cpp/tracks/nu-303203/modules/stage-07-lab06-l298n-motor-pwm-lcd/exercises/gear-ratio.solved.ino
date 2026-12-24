/*
 * อัตราทดของเฟืองหลายชั้น · เฉลย
 */
const float MOTOR_RPM = 6000;
const int DRIVER[] = {8, 8, 8};    // ฟันของเฟืองส่ง
const int DRIVEN[] = {32, 32, 40}; // ฟันของเฟืองรับ

float gearRatio(int stages) {
  float ratio = 1; // เริ่มที่ 1 เพราะจะเอาไปคูณ
  for (int i = 0; i < stages; i++) {
    ratio *= (float)DRIVEN[i] / DRIVER[i];
  }
  return ratio;
}

void show(int stages) {
  float ratio = gearRatio(stages);
  Serial.print(ratio, 0);
  Serial.print(":1 -> ");
  Serial.print(MOTOR_RPM / ratio, 0);
  Serial.println(" rpm");
}

void setup() {
  Serial.begin(115200);
  show(1);
  show(2);
  show(3);
}

void loop() {}
