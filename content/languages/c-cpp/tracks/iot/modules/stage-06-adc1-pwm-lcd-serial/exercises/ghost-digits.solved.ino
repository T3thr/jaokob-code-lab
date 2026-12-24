/*
 * ตัวเลขผีบนจอ · เฉลย
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);

void showPercent(int percent) {
  lcd.setCursor(4, 0);
  Serial.print("[");
  if (percent < 100) {
    lcd.print(" ");
    Serial.print(" ");
  }
  if (percent < 10) { // เลขหลักเดียวได้ช่องว่างรวมสองช่อง
    lcd.print(" ");
    Serial.print(" ");
  }
  lcd.print(percent);
  Serial.print(percent);
  lcd.print("%");
  Serial.println("%]");
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Fan");
  showPercent(100);
  showPercent(45);
  showPercent(9);
}

void loop() {}
