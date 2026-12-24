/*
 * ถามขนาดกล่องจากบอร์ด
 * ทายก่อนรันว่าแต่ละชนิดกี่ไบต์ แล้วดูว่า long กับ double ได้เท่าไร
 */
void setup() {
  Serial.begin(115200);
  Serial.print("bool ");
  Serial.println(sizeof(bool));
  Serial.print("int16_t ");
  Serial.println(sizeof(int16_t));
  Serial.print("int ");
  Serial.println(sizeof(int));
  Serial.print("long ");
  Serial.println(sizeof(long));
  Serial.print("double ");
  Serial.println(sizeof(double));
}

void loop() {}
