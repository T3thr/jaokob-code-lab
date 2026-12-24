/*
 * แกะค่าวัดจากไบต์ดิบ
 * radio[] คือไบต์ที่วิทยุส่งมา 8 ไบต์ ข้างในคือ id กับ celsius
 */
struct Reading {
  int id;
  float celsius;
};
uint8_t radio[sizeof(struct Reading)];

void fakeRadio() { // เล่นเป็นฝั่งส่ง
  struct Reading sent = {7, 27.5f};
  memcpy(radio, &sent, sizeof(sent));
}

void setup() {
  Serial.begin(115200);
  fakeRadio();
  struct Reading got = {0, 0.0f};
  // TODO: คัดลอกมาแค่ไบต์เดียว id จึงถูกโดยบังเอิญ ส่วน celsius ยังเป็น 0
  memcpy(&got, radio, 1);
  Serial.print("id=");
  Serial.print(got.id);
  Serial.print(" celsius=");
  Serial.println(got.celsius);
}

void loop() {}
