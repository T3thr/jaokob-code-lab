/*
 * หลอดไฟสองสวิตช์ · เฉลย
 */
const int RELAY_PIN = 16; // Active-Low
bool lampOn = false;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH); // HIGH = ปล่อย
}

void loop() {
  if (Serial.available() > 0) { // มีตัวอักษรรออยู่จริงจึงอ่าน
    int key = Serial.read();
    if (key == '1' || key == '2') { // สวิตช์ตัวไหนกดก็สลับสถานะ
      lampOn = !lampOn;
      digitalWrite(RELAY_PIN, lampOn ? LOW : HIGH);
      Serial.println(lampOn ? "Lamp ON" : "Lamp OFF");
    }
  }
}
