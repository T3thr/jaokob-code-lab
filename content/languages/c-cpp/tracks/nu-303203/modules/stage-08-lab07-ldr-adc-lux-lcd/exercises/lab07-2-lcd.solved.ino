/*
 * การทดลองที่ 7-2 · เฉลย
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 20, 4);
int LDR = A0;
int data_LDR;
float volt_LDR;
float illuminance;

void setup() {
  Serial.begin(9600);
  lcd.begin();
  lcd.backlight();
}

void Calculate() {
  data_LDR = analogRead(LDR);
  volt_LDR = (3.3/1024)*data_LDR;
  if (volt_LDR < 0.01f) volt_LDR = 0.01f;
  illuminance = (42.0 * pow(volt_LDR, -3.15));
}

void LCD_display() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("::: LDR Status :::");
  lcd.setCursor(0, 1);
  lcd.print("Analog Volt = ");
  lcd.setCursor(14, 1);
  lcd.print(volt_LDR);
  lcd.setCursor(0, 2);
  lcd.print("Raw ADC     = ");
  lcd.setCursor(14, 2);
  lcd.print(data_LDR);
  lcd.setCursor(0, 3);
  lcd.print("Illuminance = ");
  lcd.setCursor(14, 3);
  if (illuminance > 99999) lcd.print("over"); // จอเหลือแค่ 6 ช่อง
  else lcd.print(illuminance);
  delay(5000);
}

void Serial_display() {
  Serial.print("Raw ADC = ");
  Serial.print(data_LDR);
  Serial.print(" Analog Voltage = ");
  Serial.print(volt_LDR);
  Serial.print(" Illuminance = ");
  Serial.println(illuminance);
}

void loop() {
  Calculate();
  LCD_display();
  Serial_display();
  delay(500);
}
