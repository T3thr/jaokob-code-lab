/*
 * มอเตอร์เร่งและผ่อนสลับสองทิศ พร้อมจอสถานะ
 * แบบฝึกหัดท้ายการทดลองที่ 6 ข้อ 1 (รูปที่ 6.13) บนขาที่ปลอดภัยของ ESP32
 *
 * ลำดับที่ต้องได้: CW 0 → 1023 → 0, พัก, CCW 0 → 1023 → 0, พัก แล้ววนใหม่
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

const int PWM_HZ = 5000;
const int PWM_BITS = 10;   // duty 0 ถึง 1023 เท่ากับ analogWrite ในสมุด
const int DUTY_MAX = 1023;
const int DUTY_STEP = 93;  // 11 ขั้นถึง 1023 พอดี
const int STEP_MS = 100;
const int REST_MS = 500;   // ให้มอเตอร์หยุดก่อนกลับทิศ

LiquidCrystal_I2C lcd(0x27, 20, 4);
int duty = 0;
const char *direction = "STOP";

void showStatus() {
  // TODO 1: แปลง duty 0 ถึง 1023 เป็น 0 ถึง 100 ด้วย map()
  int percent = 0;
  lcd.setCursor(12, 1);
  lcd.print(duty);
  lcd.print("   "); // ทับเลขเก่าที่ยาวกว่า
  lcd.setCursor(12, 2);
  lcd.print(percent);
  lcd.print("%  ");
  lcd.setCursor(12, 3);
  lcd.print(direction);
  lcd.print("  ");
}

void report() {
  Serial.print("t=");
  Serial.print(millis());
  Serial.print(" ");
  Serial.print(direction);
  Serial.print(" IN1=");
  Serial.print(digitalRead(IN1_PIN));
  Serial.print(" IN2=");
  Serial.print(digitalRead(IN2_PIN));
  Serial.print(" duty=");
  Serial.println(duty);
}

void setDirection(const char *name, int in1, int in2) {
  direction = name;
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
}

void rampTo(int target) {
  // TODO 2: ขาขึ้นใช้ +DUTY_STEP แล้วขาลงล่ะ
  int step = DUTY_STEP;
  while (duty < target) { // TODO 2 (ต่อ): เงื่อนไขนี้ขาลงไม่เคยเป็นจริง
    duty += step;
    ledcWrite(ENA_PIN, duty);
    showStatus();
    delay(STEP_MS);
  }
  report();
}

void runOneWay(const char *name, int in1, int in2) {
  setDirection(name, in1, in2);
  rampTo(DUTY_MAX);
  // TODO 3: ผ่อนลงจนหยุดก่อนกลับทิศ
  setDirection("STOP", LOW, LOW);
  showStatus();
  delay(REST_MS);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  // TODO 4: ผูก ENA เข้ากับวงจร PWM ด้วย ledcAttach

  Wire.begin(21, 22); // SDA, SCL
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("::: Motor Status :::");
  lcd.setCursor(0, 1);
  lcd.print("PWM Range =");
  lcd.setCursor(0, 2);
  lcd.print("DutyCycle =");
  lcd.setCursor(0, 3);
  lcd.print("Direction =");
}

void loop() {
  runOneWay("CW", HIGH, LOW);
  // TODO 5: หมุนอีกทิศ ดูตารางของ L298N
}
