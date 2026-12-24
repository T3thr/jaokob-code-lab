/*
 * สเก็ตช์แรก: setup() ทำครั้งเดียว loop() ทำวนไป
 * ลองย้ายบรรทัด Serial.println("ready") ไปไว้ใน loop() แล้วรันอีกครั้ง
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);     // เปิดช่องส่งข้อความกลับคอมพิวเตอร์
  pinMode(LED_PIN, OUTPUT); // ขา 23 เป็นขาออก
  Serial.println("ready");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED1 on");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  Serial.println("LED1 off");
  delay(500);
}
