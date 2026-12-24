/*
 * หลอดไฟสองสวิตช์ แบบไฟบันได · เฉลย
 * แป้น 1 กับแป้น 2 สลับไฟดวงเดียวกันได้ทั้งคู่ ผ่านรีเลย์ Active-Low ที่ GPIO 16
 */
const int RELAY_PIN = 16;
const int RELAY_ON = LOW; // LOW ทำให้ LED ในออปโตคัปเปลอร์ติด รีเลย์จึงดูด
const int RELAY_OFF = HIGH;

bool lampOn = false;

void setLamp(bool on) {
  lampOn = on;
  digitalWrite(RELAY_PIN, on ? RELAY_ON : RELAY_OFF);
  Serial.println(on ? "lamp ON" : "lamp OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  setLamp(false); // ต้องตามหลัง pinMode ทันที รีเลย์จะได้ไม่ดูดค้าง
}

void loop() {
  if (Serial.available() > 0) { // มีไบต์รออยู่จริงจึงอ่าน
    int key = Serial.read();
    if (key == '1' || key == '2') {
      Serial.print("switch ");
      Serial.print((char)key);
      Serial.print(" -> ");
      setLamp(!lampOn);
    } else if (key != '\n' && key != '\r') { // Enter ไม่ใช่การกดผิด
      Serial.print("unknown key: ");
      Serial.println((char)key);
    }
  }
}
