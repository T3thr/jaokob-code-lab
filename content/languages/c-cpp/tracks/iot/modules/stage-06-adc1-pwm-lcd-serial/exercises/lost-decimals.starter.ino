/*
 * แรงดันที่เป็นศูนย์เกือบตลอด
 * หมุนไปครึ่งทางแล้วต้องได้ 1.65 V แต่ Serial บอก 0.00
 */
const int POT_PIN = 34;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(POT_PIN);
  float volts = raw / 4095 * 3.3; // TODO: จำนวนเต็มหารกันก่อน เศษหายตรงไหน
  Serial.print("V=");
  Serial.println(volts);
  delay(500);
}
