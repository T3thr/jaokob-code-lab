/*
 * อัตราทดของเฟืองหลายชั้น (รูปที่ 6.3)
 * แต่ละชั้น: เฟืองรับกี่ฟัน หารด้วยเฟืองส่งกี่ฟัน แล้วเอาทุกชั้นมาคูณกัน
 */
const float MOTOR_RPM = 6000;
const int DRIVER[] = {8, 8, 8};    // ฟันของเฟืองส่ง
const int DRIVEN[] = {32, 32, 40}; // ฟันของเฟืองรับ

float gearRatio(int stages) {
  float ratio = 0;
  for (int i = 0; i < stages; i++) {
    ratio += DRIVER[i] / DRIVEN[i]; // TODO: ผิดสองเรื่อง ทั้งวิธีรวมและตัวไหนหารตัวไหน
  }
  return ratio;
}

void show(int stages) {
  float ratio = gearRatio(stages);
  Serial.print(ratio, 0);
  Serial.print(":1 -> ");
  Serial.print(ratio > 0 ? MOTOR_RPM / ratio : 0, 0);
  Serial.println(" rpm");
}

void setup() {
  Serial.begin(115200);
  show(1);
  show(2);
  show(3);
}

void loop() {}
