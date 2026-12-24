/*
 * จำนวนแถวที่หายไปในฟังก์ชัน · เฉลย
 */
const int READINGS[] = {10, 20, 30};
const int READING_COUNT = sizeof(READINGS) / sizeof(READINGS[0]); // นับตรงที่ยังเห็นทั้งตาราง

int total(const int *values, int count) {
  int sum = 0;
  for (int i = 0; i < count; i++) sum += values[i];
  return sum;
}

void setup() {
  Serial.begin(115200);
  Serial.print("total=");
  Serial.println(total(READINGS, READING_COUNT));
}

void loop() {}
