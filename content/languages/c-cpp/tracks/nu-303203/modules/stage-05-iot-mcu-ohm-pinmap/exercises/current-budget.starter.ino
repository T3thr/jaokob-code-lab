/*
 * งบกระแสของไฟห้าดวง
 * จุดไฟทีละดวง พิมพ์กระแสของดวงนั้น แล้วพิมพ์ยอดรวมปิดท้าย
 */
const int PINS[] = {23, 26, 27, 25, 33};
const int OHMS[] = {220, 330, 330, 330, 330};
const int COUNT = sizeof(PINS) / sizeof(PINS[0]);

void setup() {
  Serial.begin(115200);
  float total = 0;
  // TODO: วนครบทุกดวง ตั้งเป็นขาออก สั่ง HIGH คิดกระแส บวกเข้า total
  //       แล้วพิมพ์ให้ได้รูปแบบ GPIO 23 5.91 mA
  Serial.print("total ");
  Serial.print(total);
  Serial.println(" mA");
}

void loop() {}
