/*
 * จำนวนแถวที่หายไปในฟังก์ชัน
 * ค่าสามค่ารวมกันต้องได้ 60 แต่ฟังก์ชันบวกแค่ตัวแรก
 */
const int READINGS[] = {10, 20, 30};

int total(const int *values) {
  int count = sizeof(values) / sizeof(values[0]); // TODO: ในนี้ values เป็นแค่ที่อยู่
  int sum = 0;
  for (int i = 0; i < count; i++) sum += values[i];
  return sum;
}

void setup() {
  Serial.begin(115200);
  Serial.print("total=");
  Serial.println(total(READINGS));
}

void loop() {}
