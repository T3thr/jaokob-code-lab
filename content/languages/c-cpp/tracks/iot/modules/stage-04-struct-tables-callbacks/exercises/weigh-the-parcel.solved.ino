/*
 * ชั่งพัสดุก่อนแกะ · เฉลย
 */
struct Command {
  uint8_t index;
  uint8_t on;
};
const uint8_t FULL[] = {2, 1};
const uint8_t SHORT[] = {3};

void onReceive(const uint8_t *data, int len) {
  struct Command command;
  if (len != sizeof(command)) { // ต้องมาก่อน memcpy เพราะคัดลอกแล้วแก้ไม่ทัน
    Serial.print("Drop len=");
    Serial.println(len);
    return;
  }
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
