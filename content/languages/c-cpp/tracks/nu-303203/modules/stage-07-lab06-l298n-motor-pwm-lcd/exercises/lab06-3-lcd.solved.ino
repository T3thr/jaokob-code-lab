/*
 * การทดลองที่ 6-3 · เฉลย
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 20, 4);

int ENA = D3;
int IN1 = D5;
int IN2 = D6;
int levels[] = {0, 256, 512, 768, 1023}; // ลงท้ายที่ค่าสูงสุดจริง

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  lcd.begin();
  lcd.backlight();
}

void loop() {
  for (int i = 0; i < 5; i++) {
    int speed = levels[i];
    int duty = map(speed, 0, 1023, 0, 100);
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
    analogWrite(ENA, speed);
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("::: Motor Status :::");
    lcd.setCursor(0, 1);
    lcd.print("PWM Range = ");
    lcd.print(speed); // พิมพ์ต่อจากเคอร์เซอร์เดิมได้เลย
    lcd.setCursor(0, 2);
    lcd.print("%Duty Cycle = ");
    lcd.print(duty);
    lcd.setCursor(0, 3);
    lcd.print("Direction = CW");
    Serial.print("speed=");
    Serial.print(speed);
    Serial.print(" duty=");
    Serial.println(duty);
    delay(5000);
  }
}
