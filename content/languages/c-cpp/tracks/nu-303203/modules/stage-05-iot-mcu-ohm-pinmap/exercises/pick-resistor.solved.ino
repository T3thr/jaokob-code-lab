/*
 * เลือกตัวต้านทานจากกล่อง · เฉลย
 * กำหนดกระแสสูงสุดที่ยอมให้ไหล แล้วหาตัวที่ค่าน้อยที่สุดที่ยังไม่เกิน
 * ถ้าทั้งกล่องไม่มีตัวไหนผ่าน ให้ pickOhms คืน 0
 */
const int BOX[] = {47, 100, 150, 220, 330, 470, 1000}; // เรียงจากน้อยไปมาก
const int BOX_COUNT = sizeof(BOX) / sizeof(BOX[0]);

float ledCurrentMa(int ohms) {
  return (3.3 - 2.0) / ohms * 1000.0;
}

int pickOhms(float limitMa) {
  for (int i = 0; i < BOX_COUNT; i++) {
    if (ledCurrentMa(BOX[i]) <= limitMa) return BOX[i];
  }
  return 0; // ทั้งกล่องยังปล่อยกระแสมากเกินไป
}

void setup() {
  Serial.begin(115200);
  const float limits[] = {20, 10, 5, 1};
  for (int i = 0; i < 4; i++) {
    int ohms = pickOhms(limits[i]);
    Serial.print(limits[i], 0);
    Serial.print(" mA -> ");
    if (ohms == 0) {
      Serial.println("none");
    } else {
      Serial.print(ohms);
      Serial.println(" ohm");
    }
  }
}

void loop() {}
