/*
 * Stage 4 · ตาราง struct + Callback · โค้ดตั้งต้น
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier1-4led-shift.diagram.json
 *
 * PACKETS[] จำลองข้อมูลดิบจากวิทยุ ซึ่งเชื่อถือไม่ได้
 * กดรันได้ทันที แต่ตารางยังไม่ครบและยังไม่มีการตรวจ
 */
const int BUTTON_PIN = 4;

struct Output {
  uint8_t pin;
  const char *name;
  bool on;
};

// TODO 1: เติมอีก 3 แถว
//   27 "LED3", 25 "LED4", 33 "LED5"
struct Output OUTPUTS[] = {
    {26, "LED2", false},
};
const int OUTPUT_COUNT = sizeof(OUTPUTS) / sizeof(OUTPUTS[0]);

struct Command {
  uint8_t index; // แถวใน OUTPUTS
  uint8_t on;    // 1 = ติด, 0 = ดับ
};

const int PACKET_COUNT = 5;
const uint8_t PACKETS[PACKET_COUNT][3] = {
    {0, 1, 0}, {3, 1, 0}, {2, 0, 0}, {9, 1, 0}, {1, 1, 7}};
const int PACKET_LENGTHS[PACKET_COUNT] = {2, 2, 1, 2, 3};

void (*changeHandler)(int, bool) = NULL;
int nextPacket = 0;

void setOutput(int index, bool on) {
  if (index < 0 || index >= OUTPUT_COUNT) return;
  if (OUTPUTS[index].on == on) return;
  OUTPUTS[index].on = on;
  digitalWrite(OUTPUTS[index].pin, on ? HIGH : LOW);
  // TODO 2: ถ้า changeHandler ไม่ใช่ NULL
  //   ให้เรียก changeHandler(index, on)
}

void printChange(int index, bool on) {
  Serial.print(OUTPUTS[index].name);
  Serial.println(on ? " ON" : " OFF");
}

void onReceive(const uint8_t *data, int len) {
  struct Command command;
  // TODO 3: ถ้า len ไม่เท่า sizeof(command)
  //   พิมพ์ "Drop len=<len>" แล้ว return
  memcpy(&command, data, sizeof(command));
  // TODO 4: ถ้า command.index เกินตาราง
  //   พิมพ์ "Drop index=<index>" แล้ว return
  setOutput(command.index, command.on == 1);
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  for (int i = 0; i < OUTPUT_COUNT; i++) {
    pinMode(OUTPUTS[i].pin, OUTPUT);
    digitalWrite(OUTPUTS[i].pin, HIGH);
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
  // TODO 5: ฝาก printChange ไว้ใน changeHandler
  //   ใช้ชื่อฟังก์ชันเฉย ๆ ไม่มีวงเล็บ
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
