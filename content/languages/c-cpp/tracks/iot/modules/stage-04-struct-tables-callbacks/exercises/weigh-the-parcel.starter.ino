/*
 * ชั่งพัสดุก่อนแกะ
 * แพ็กเก็ตที่สองมาแค่ 1 ไบต์ ต้องทิ้งก่อนคัดลอก
 */
struct Command {
  uint8_t index;
  uint8_t on;
};
const uint8_t FULL[] = {2, 1};
const uint8_t SHORT[] = {3};

void onReceive(const uint8_t *data, int len) {
  struct Command command;
  // TODO: ถ้า len ไม่เท่ากับ sizeof(command) ให้พิมพ์ "Drop len=<len>" แล้ว return
  memcpy(&command, data, sizeof(command));
  Serial.print("index=");
  Serial.print(command.index);
  Serial.print(" on=");
  Serial.println(command.on);
}

void setup() {
  Serial.begin(115200);
  onReceive(FULL, sizeof(FULL));
  onReceive(SHORT, sizeof(SHORT));
}

void loop() {}
