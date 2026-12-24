/*
 * bool หนึ่งตัวสลับไฟหนึ่งดวง
 * ไฟควรติดและดับสลับกันทุกรอบ แต่ตอนนี้ดับตลอด
 */
const int LED_PIN = 23;
bool isOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  // TODO: กลับค่าของ isOn แล้วเก็บลงกล่องเดิม
  digitalWrite(LED_PIN, isOn);
  Serial.print("on=");
  Serial.println(isOn);
  delay(500);
}
