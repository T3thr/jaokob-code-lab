/*
 * ปุ่มเร่งและผ่อน: แป้น + เพิ่มความเร็ว 20% แป้น - ลด 20% แป้น 0 หยุด
 * ความเร็วต้องอยู่ในช่วง 0 ถึง 100 เสมอ และจอต้องไม่มีเลขเก่าค้าง
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;
LiquidCrystal_I2C lcd(0x27, 20, 4);
int percent = 0;

void setSpeed(int wanted) {
  percent = wanted; // TODO 1: จำกัดช่วงด้วย constrain
  ledcWrite(ENA_PIN, map(percent, 0, 100, 0, 1023));
  lcd.setCursor(0, 0);
  lcd.print("Speed ");
  lcd.print(percent); // TODO 2: จาก 100% ลงมา 80% จอขึ้นว่า 80%% ทำให้ช่องกว้างเท่ากันเสมอ
  lcd.print("%");
  Serial.print("speed ");
  Serial.print(percent);
  Serial.println("%");
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  ledcAttach(ENA_PIN, 5000, 10);
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    if (key == '+') setSpeed(percent + 20);
    // TODO 3: แป้น - และแป้น 0
  }
}
