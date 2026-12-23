/*
 * Stage 4 · ตาราง struct + memcpy แบบตรวจขอบ + Callback คุม LED 4 ดวง · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-4led-shift.diagram.json)
 *
 * PACKETS[] จำลองข้อมูลดิบที่จะมาจากวิทยุใน Stage 7: ไบต์กับความยาว ซึ่งเชื่อถือไม่ได้
 * loop() ส่งเข้า onReceive() ทีละแพ็กเก็ต ผ่านการตรวจแล้วจึงเปลี่ยนไฟ แล้ว Callback เป็นคนรายงาน
 * กด BTN1 เพื่อดับไฟทุกดวง
 */
const int BUTTON_PIN = 4; // BTN1 ลง GND (Active-Low)

struct Output {
  uint8_t pin;      // offset 0 ขนาด 1 + padding 3
  const char *name; // offset 4 ขนาด 4
  bool on;          // offset 8 ขนาด 1 + padding 3 รวมแถวละ 12 ไบต์
};

struct Output OUTPUTS[] = {
    {26, "LED2", false},
    {27, "LED3", false},
    {25, "LED4", false},
    {33, "LED5", false},
};
const int OUTPUT_COUNT = sizeof(OUTPUTS) / sizeof(OUTPUTS[0]);

struct Command {
  uint8_t index; // แถวใน OUTPUTS
  uint8_t on;    // 1 = ติด, 0 = ดับ
};

const int PACKET_COUNT = 5;
const uint8_t PACKETS[PACKET_COUNT][3] = {{0, 1, 0}, {3, 1, 0}, {2, 0, 0}, {9, 1, 0}, {1, 1, 7}};
const int PACKET_LENGTHS[PACKET_COUNT] = {2, 2, 1, 2, 3}; // ถูก ถูก สั้นไป แถว 9 ไม่มี ยาวไป

void (*changeHandler)(int, bool) = NULL; // ใครอยากรู้ว่าไฟเปลี่ยน มาฝากฟังก์ชันไว้ที่นี่
int nextPacket = 0;

void setOutput(int index, bool on) {
  if (index < 0 || index >= OUTPUT_COUNT || OUTPUTS[index].on == on) return;
  OUTPUTS[index].on = on;
  digitalWrite(OUTPUTS[index].pin, on ? HIGH : LOW);
  if (changeHandler != NULL) changeHandler(index, on);
}

void printChange(int index, bool on) {
  Serial.print(OUTPUTS[index].name);
  Serial.println(on ? " ON" : " OFF");
}

void onReceive(const uint8_t *data, int len) {
  struct Command command;
  if (len != sizeof(command)) { // ตรวจความยาวก่อนคัดลอกเสมอ
    Serial.print("Drop len=");
    Serial.println(len);
    return;
  }
  memcpy(&command, data, sizeof(command));
  if (command.index >= OUTPUT_COUNT) { // ความยาวถูก แต่ค่าข้างในก็ยังต้องตรวจ
    Serial.print("Drop index=");
    Serial.println(command.index);
    return;
  }
  setOutput(command.index, command.on == 1);
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  for (int i = 0; i < OUTPUT_COUNT; i++) { // เพิ่ม LED = เพิ่มแถวในตาราง ลูปนี้ไม่ต้องแก้
    pinMode(OUTPUTS[i].pin, OUTPUT);
    digitalWrite(OUTPUTS[i].pin, HIGH); // ทดสอบหลอดทีละดวงตอนเปิดเครื่อง
    delay(100);
    digitalWrite(OUTPUTS[i].pin, LOW);
  }
  Serial.print("rows=");
  Serial.print(OUTPUT_COUNT);
  Serial.print(" row=");
  Serial.print(sizeof(OUTPUTS[0]));
  Serial.print("B packet=");
  Serial.print(sizeof(struct Command));
  Serial.println("B");
  changeHandler = printChange; // ฝากที่อยู่ของฟังก์ชัน ไม่มีวงเล็บต่อท้าย
}

void loop() {
  if (!digitalRead(BUTTON_PIN)) {
    for (int i = 0; i < OUTPUT_COUNT; i++) setOutput(i, false);
    return;
  }
  if (nextPacket < PACKET_COUNT) {
    onReceive(PACKETS[nextPacket], PACKET_LENGTHS[nextPacket]);
    nextPacket++;
  }
}
