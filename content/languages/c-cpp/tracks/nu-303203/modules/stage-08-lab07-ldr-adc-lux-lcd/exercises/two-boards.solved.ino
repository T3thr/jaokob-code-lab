/*
 * แรงดันเดียวกัน อ่านด้วย ADC สองขนาด · เฉลย
 * A0 คือขาของ NodeMCU ได้ค่า 10 บิต ส่วน GPIO 35 ของ ESP32 ได้ค่า 12 บิต
 */
void show(const char *name, int raw, float volts) {
  Serial.print(name);
  Serial.print(" raw=");
  Serial.print(raw);
  Serial.print(" V=");
  Serial.println(volts);
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  int raw10 = analogRead(A0);
  int raw12 = analogRead(35);
  show("A0", raw10, raw10 * 3.3 / 1024);
  show("GPIO35", raw12, raw12 * 3.3 / 4095);
  delay(500);
}
