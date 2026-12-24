/*
 * กระแสที่คำนวณได้ศูนย์
 * LED2 ต่อผ่าน 330 Ω กระแสจริงคือ 3.94 mA แต่ Serial บอก 0.00
 */
void setup() {
  Serial.begin(115200);
  // TODO: แรงดันในวงเล็บยังไม่ตรงกับวงจร และหารแล้วเศษหายหมด
  float currentMa = (3 - 2) / 330 * 1000;
  Serial.print("I = ");
  Serial.print(currentMa);
  Serial.println(" mA");
}

void loop() {}
