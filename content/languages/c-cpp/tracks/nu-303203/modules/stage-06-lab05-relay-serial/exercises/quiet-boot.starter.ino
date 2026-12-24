/*
 * เปิดเครื่องแล้วรีเลย์ดัง "แต๊ก" ทั้งที่ยังไม่มีใครสั่ง
 * รันแล้วดูรีเลย์บนบอร์ดจำลอง จากนั้นเติมหนึ่งบรรทัดให้มันเงียบ
 */
const int RELAY_PIN = 16;
const int RELAY_OFF = HIGH;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT); // ขาเริ่มที่ LOW ซึ่งแปลว่าดูด
  // TODO: ปล่อยรีเลย์ทันที
  Serial.println("ready");
}

void loop() {}
