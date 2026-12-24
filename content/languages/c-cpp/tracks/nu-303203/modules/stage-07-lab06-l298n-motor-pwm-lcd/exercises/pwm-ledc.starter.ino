/*
 * ย้าย analogWrite มาเป็น LEDC ของ ESP32
 * สั่ง 50% แต่ตัวแปลภาษาเตือนว่า duty เกินสเกล ดูตัวเลขสามตัวใน ledcAttach
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void setSpeed(int percent) {
  int duty = map(percent, 0, 100, 0, 1023);
  ledcWrite(ENA_PIN, duty);
  Serial.print(percent);
  Serial.print("% duty=");
  Serial.println(duty);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  ledcAttach(ENA_PIN, 5000, 8); // TODO: duty สูงสุด 1023 ต้องใช้กี่บิต
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
  setSpeed(100);
  delay(2000);
  setSpeed(50);
}

void loop() {}
