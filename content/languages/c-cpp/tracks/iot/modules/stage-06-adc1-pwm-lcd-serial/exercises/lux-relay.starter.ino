/*
 * แสงสั่งรีเลย์
 * รีเลย์ 1 ทำงานเมื่อมากกว่า 20 ถึง 100 ลักซ์ หรือมากกว่า 200 ส่วน LED2 แทนรีเลย์ 2 ทำงานเมื่อเกิน 100
 */
const int LDR_PIN = 35;
const int RELAY1_PIN = 16; // Active-Low
const int LAMP2_PIN = 26;

float readLux() {
  float volts = analogRead(LDR_PIN) * 3.3 / 4095;
  if (volts < 0.01) volts = 0.01; // กัน pow(0, -3.15) ที่ได้ค่าอนันต์
  return 42.0 * pow(volts, -3.15);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY1_PIN, OUTPUT);
  digitalWrite(RELAY1_PIN, HIGH);
  pinMode(LAMP2_PIN, OUTPUT);
}

void loop() {
  float lux = readLux();
  bool relay1 = lux > 20;  // TODO: ช่วง 100 ถึง 200 รีเลย์ 1 ต้องพัก
  bool relay2 = lux > 100;
  digitalWrite(RELAY1_PIN, relay1 ? LOW : HIGH);
  digitalWrite(LAMP2_PIN, relay2 ? HIGH : LOW);
  Serial.print("lux=");
  Serial.print(lux);
  Serial.print(relay1 ? " R1=ON" : " R1=OFF");
  Serial.println(relay2 ? " R2=ON" : " R2=OFF");
  delay(500);
}
