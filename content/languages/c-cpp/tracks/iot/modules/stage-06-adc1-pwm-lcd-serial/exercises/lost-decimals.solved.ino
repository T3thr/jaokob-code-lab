/*
 * แรงดันที่เป็นศูนย์เกือบตลอด · เฉลย
 */
const int POT_PIN = 34;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(POT_PIN);
  float volts = raw * 3.3 / 4095; // คูณ 3.3 ก่อน ผลจึงมีทศนิยมตลอดทาง
  Serial.print("V=");
  Serial.println(volts);
  delay(500);
}
