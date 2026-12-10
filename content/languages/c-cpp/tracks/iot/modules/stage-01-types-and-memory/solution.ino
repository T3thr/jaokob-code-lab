/*
 * Stage 1 · Types & Memory: พิสูจน์ sizeof(struct_message) == 44 จาก LAB 5 · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-led-btn.diagram.json)
 *
 * setup(): รายงานขนาดชนิดข้อมูลบน Xtensa LX6 (ILP32) และ padding ของ struct_message
 * loop(): อัปเดตแพ็กเก็ตจำลองทีละ 1 วินาที ให้เห็น uint8_t วนรอบ 255 → 0 และ bool คุม LED1
 */
typedef struct struct_message { // แพ็กเก็ต ESP-NOW ของ LAB 5 (ฝั่งส่งและฝั่งรับต้องตรงกันทุกไบต์)
  char a[32];                   // ข้อความ 32 ไบต์ (offset 0)
  int b;                        // จำนวนเต็ม 4 ไบต์ (offset 32)
  float c;                      // ทศนิยม 4 ไบต์ (offset 36)
  bool d;                       // จริง/เท็จ 1 ไบต์ (offset 40) แล้วเติม padding อีก 3 ไบต์
} struct_message;

const int LED_PIN = 23;                              // LED1 + 220 Ω
struct_message myData = {"node-1", 0, 26.5f, false}; // ค่าเริ่มต้นของแพ็กเก็ต
uint8_t level = 254;                                 // 1 ไบต์ เก็บได้ 0 ถึง 255
const int PACKET_ID_LIMIT = 1000000;                 // ตัวนับแพ็กเก็ตวนกลับเองที่หนึ่งล้าน ไม่มีวันเข้าใกล้ขอบ int

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);

  Serial.print("sizeof(uint8_t) = ");
  Serial.println(sizeof(uint8_t));
  Serial.print("sizeof(int) = ");
  Serial.println(sizeof(int));
  Serial.print("sizeof(float) = ");
  Serial.println(sizeof(float));
  Serial.print("sizeof(double) = ");
  Serial.println(sizeof(double));
  Serial.print("sizeof(bool) = ");
  Serial.println(sizeof(bool));

  // ผลรวมขนาดฟิลด์ทีละตัว เทียบกับขนาดจริงทั้งก้อน: ส่วนต่างคือ padding
  size_t fieldSum = sizeof(myData.a) + sizeof(myData.b) + sizeof(myData.c) + sizeof(myData.d);
  Serial.print("fields = ");
  Serial.println(fieldSum);
  Serial.print("sizeof(struct_message) = ");
  Serial.println(sizeof(struct_message));
  Serial.print("padding = ");
  Serial.println(sizeof(struct_message) - fieldSum);
  Serial.print("node = ");
  Serial.println(myData.a);
}

void loop() {
  level = level + 1;               // บวกกันแบบ int ก่อน (255 + 1 = 256) แล้วตอนเก็บกลับ uint8_t ค่าถูกลดแบบโมดูโล 256 เหลือ 0
  myData.b = myData.b % PACKET_ID_LIMIT + 1; // ตัวนับแพ็กเก็ต 1 ถึง 1000000: int ล้นเป็น UB จึงวนกลับเองด้วย %
  myData.c = myData.c + 0.5f;      // อุณหภูมิจำลอง
  myData.d = !myData.d;            // สลับ true/false ทุกรอบ
  digitalWrite(LED_PIN, myData.d); // true แปลงเป็น 1 = HIGH, false เป็น 0 = LOW

  Serial.print("b=");
  Serial.print(myData.b);
  Serial.print(" c=");
  Serial.print(myData.c);
  Serial.print(" d=");
  Serial.print(myData.d);
  Serial.print(" level=");
  Serial.println(level);
  delay(1000);
}
