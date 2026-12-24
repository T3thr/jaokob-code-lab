/*
 * แป้น 1 ส่งตัวอักษร ไม่ใช่จำนวน · เฉลย
 */
const int RELAY_PIN = 16;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    Serial.print("got ");
    Serial.println(key);
    if (key == '1') { // '1' คือรหัส ASCII 49
      digitalWrite(RELAY_PIN, LOW);
      Serial.println("relay ON");
    }
  }
}
