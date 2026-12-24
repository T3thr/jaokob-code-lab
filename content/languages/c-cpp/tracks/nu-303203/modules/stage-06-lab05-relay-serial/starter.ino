/*
 * หลอดไฟสองสวิตช์ แบบไฟบันได (แบบฝึกหัดท้ายการทดลองที่ 5)
 * แป้น 1 กับแป้น 2 ต้องสลับไฟดวงเดียวกันได้ทั้งคู่ ผ่านรีเลย์ Active-Low ที่ GPIO 16
 *
 * พิมพ์แป้นที่จะกดในช่อง "ข้อความที่ส่งเข้าบอร์ด" แล้วกดรัน
 */
const int RELAY_PIN = 16;
const int RELAY_ON = LOW; // LOW ทำให้ LED ในออปโตคัปเปลอร์ติด รีเลย์จึงดูด
const int RELAY_OFF = HIGH;

bool lampOn = false;

void setLamp(bool on) {
  lampOn = on;
  // TODO 1: สั่งขารีเลย์ให้ตรงกับ on โดยใช้ชื่อ RELAY_ON กับ RELAY_OFF
  Serial.println(on ? "lamp ON" : "lamp OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  setLamp(false); // ต้องตามหลัง pinMode ทันที รีเลย์จะได้ไม่ดูดค้าง
}

void loop() {
  // TODO 2: อ่านเฉพาะตอนที่มีไบต์รออยู่ ใช้ Serial.available()
  int key = Serial.read();

  // TODO 3: แป้น 2 ต้องทำงานเหมือนแป้น 1 และทั้งคู่ต้องสลับสถานะ ไม่ใช่เปิดอย่างเดียว
  if (key == '1') {
    Serial.print("switch ");
    Serial.print((char)key);
    Serial.print(" -> ");
    setLamp(true);
  }
  // TODO 4: แป้นอื่นให้พิมพ์ unknown key: ตามด้วยตัวอักษรนั้น แต่ปล่อย '\n' กับ '\r' ผ่านไปเงียบ ๆ
}
