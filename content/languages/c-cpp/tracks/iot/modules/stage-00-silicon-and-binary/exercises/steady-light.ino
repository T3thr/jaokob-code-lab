/*
 * ไฟดวงแรกที่ติดค้าง
 * สั่งครั้งเดียวใน setup() แล้วไฟติดอยู่อย่างนั้น
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED1 ON");
}

void loop() {}
