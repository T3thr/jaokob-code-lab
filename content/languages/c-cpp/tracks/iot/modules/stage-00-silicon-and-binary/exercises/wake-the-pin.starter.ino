/*
 * ปลุกขา 23
 * สั่ง HIGH แล้ว แต่ LED1 ยังดับ อ่านข้อความจากตัวแปลภาษาก่อนแก้
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  // TODO: ตั้งโหมดของขาก่อนสั่งไฟ
  digitalWrite(LED_PIN, HIGH);
  Serial.println("ready");
}

void loop() {}
