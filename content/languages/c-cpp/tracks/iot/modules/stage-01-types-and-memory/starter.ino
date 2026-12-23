/*
 * Stage 1 · Types & Memory · โค้ดตั้งต้น
 * พิสูจน์ sizeof(struct_message) == 44 จาก LAB 5
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier1-led-btn.diagram.json
 *
 * ก่อนรัน ลองบวกขนาดฟิลด์ทั้ง 4 ในใจ
 * แล้วทายว่า sizeof(struct_message) จะได้เท่าไร
 */
typedef struct struct_message {
  char a[32];
  int b;
  float c;
  bool d;
} struct_message;

const int LED_PIN = 23;
struct_message myData = {"node-1", 0, 26.5f, false};
uint8_t level = 254;
const int PACKET_ID_LIMIT = 1000000;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  Serial.print("sizeof(uint8_t) = ");
  Serial.println(sizeof(uint8_t));
  Serial.print("sizeof(int) = ");
  Serial.println(sizeof(int));
  // TODO 1: พิมพ์ขนาด float, double และ bool ในรูปแบบเดียวกัน
  // TODO 2: fieldSum คือผลรวม sizeof ของ
  //   myData.a, myData.b, myData.c และ myData.d
  //   แล้วพิมพ์ทีละบรรทัด
  //   "fields = 41"
  //   "sizeof(struct_message) = 44"
  //   "padding = 3"
  // TODO 3: พิมพ์ "node = " ตามด้วยข้อความใน myData.a
}

void loop() {
  level = level + 1;
  // TODO 4: เพิ่ม myData.b ทีละ 1 แบบวนกลับเอง
  //   myData.b = myData.b % PACKET_ID_LIMIT + 1
  //   เพิ่ม myData.c ทีละ 0.5f และสลับ myData.d
  //   แล้วสั่ง digitalWrite(LED_PIN, myData.d)
  Serial.print("level=");
  Serial.println(level);
  // TODO 5: พิมพ์บรรทัดเต็ม แล้ว delay(1000)
  //   "b=1 c=27.00 d=1 level=255"
}
