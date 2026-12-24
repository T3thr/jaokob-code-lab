/*
 * การทดลองที่ 6-3 ตามสมุดหน้า 66 และ 67 เพิ่มแค่บรรทัด Serial
 * ความเร็วสูงสุดไปไม่ถึง 1023 และจบรอบแล้วจอว่างเปล่า
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 20, 4);

int ENA = D3;
int IN1 = D5;
int IN2 = D6;
int speed, duty;

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  lcd.begin();
  lcd.backlight();
}

void loop() {
  // TODO 1: ให้ได้ 0, 256, 512, 768 และ 1023 เก็บห้าค่านี้ใน array แล้ววนก็ได้
  for (speed = 0; speed < 1024; speed += 255) {
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
    analogWrite(ENA, speed);
    duty = map(speed, 0, 1023, 0, 100);
    lcd.setCursor(0, 0);
    lcd.print("::: Motor Status :::");
    lcd.setCursor(0, 1);
    lcd.print("PWM Range = ");
    lcd.setCursor(12, 1);
    lcd.print(speed);
    lcd.setCursor(0, 2);
    lcd.print("%Duty Cycle = ");
    lcd.setCursor(14, 2);
    lcd.print(duty);
    lcd.setCursor(0, 3);
    lcd.print("Direction = CW");
    Serial.print("speed=");
    Serial.print(speed);
    Serial.print(" duty=");
    Serial.println(duty);
    delay(5000);
    lcd.clear(); // TODO 2: ล้างจอก่อนเขียนหน้าใหม่ ไม่ใช่หลังเขียนเสร็จ
  }
}
