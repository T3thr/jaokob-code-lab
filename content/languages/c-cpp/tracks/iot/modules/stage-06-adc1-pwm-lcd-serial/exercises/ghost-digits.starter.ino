/*
 * ตัวเลขผีบนจอ
 * พิมพ์ 100% แล้วตามด้วย 9% จอขึ้นว่า 9%0% เพราะตัวเก่ายังค้าง
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);

void showPercent(int percent) {
  lcd.setCursor(4, 0);
  Serial.print("[");
  // TODO: เลขต้องกว้าง 3 ตัวเสมอ เติมช่องว่างหน้าเลขทั้งบน lcd และ Serial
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
