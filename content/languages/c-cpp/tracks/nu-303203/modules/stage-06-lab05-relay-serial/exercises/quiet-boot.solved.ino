/*
 * เปิดเครื่องแล้วรีเลย์ต้องเงียบ · เฉลย
 */
const int RELAY_PIN = 16;
const int RELAY_OFF = HIGH;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, RELAY_OFF); // ช่วงที่ขาเป็น LOW สั้นกว่าที่หน้าสัมผัสจะขยับทัน
  Serial.println("ready");
}

void loop() {}
