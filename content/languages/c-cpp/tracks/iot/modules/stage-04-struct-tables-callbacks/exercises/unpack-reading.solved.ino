/*
 * แกะค่าวัดจากไบต์ดิบ · เฉลย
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
  memcpy(&got, radio, sizeof(got)); // ถามขนาดปลายทาง ไม่นับเอง
  Serial.print("id=");
  Serial.print(got.id);
  Serial.print(" celsius=");
  Serial.println(got.celsius);
}

void loop() {}
