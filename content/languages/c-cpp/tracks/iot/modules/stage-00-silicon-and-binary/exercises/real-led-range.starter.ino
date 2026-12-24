/*
 * LED จริงไม่ได้มีค่าเดียว
 * LED สีแดงแต่ละดวงใช้แรงดันตั้งแต่ 1.8 ถึง 2.2 V กระแสจึงเป็นช่วง
 */
const float OHMS = 220.0;

void setup() {
  Serial.begin(115200);
  float at18 = (3.3 - 1.8) / OHMS * 1000.0;
  Serial.print("1.8 V -> ");
  Serial.print(at18);
  Serial.println(" mA");
  // TODO 1: คำนวณและพิมพ์แบบเดียวกันที่ 2.2 V
  // TODO 2: ค่าจริงของตัวต้านทาน ±5% ต่ำสุดได้ 209 Ω
  //   หากระแสสูงสุดที่ 1.8 V กับ 209 Ω แล้วพิมพ์ "worst -> ... mA"
}

void loop() {}
