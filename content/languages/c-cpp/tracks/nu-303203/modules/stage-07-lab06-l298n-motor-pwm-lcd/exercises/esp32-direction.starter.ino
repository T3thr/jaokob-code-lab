/*
 * ย้ายการทดลองที่ 6-1 มาลงขาที่ปลอดภัยของ ESP32
 * จังหวะที่สามควรหมุนทวนเข็ม แต่ตอนนี้มอเตอร์เบรกอยู่กับที่
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18; // โมดูลถอดจัมเปอร์ ENA แล้ว จึงต้องสั่ง HIGH เอง

void drive(const char *name, int in1, int in2, int ms) {
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
  Serial.print(name);
  Serial.print(" IN1=");
  Serial.print(digitalRead(IN1_PIN));
  Serial.print(" IN2=");
  Serial.println(digitalRead(IN2_PIN));
  delay(ms);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  pinMode(ENA_PIN, OUTPUT);
  digitalWrite(ENA_PIN, HIGH);
}

void loop() {
  drive("CW", HIGH, LOW, 5000);
  drive("STOP", LOW, LOW, 1000);
  drive("CCW", HIGH, HIGH, 5000); // TODO: ดูแถวทวนเข็มในตารางของ L298N
}
