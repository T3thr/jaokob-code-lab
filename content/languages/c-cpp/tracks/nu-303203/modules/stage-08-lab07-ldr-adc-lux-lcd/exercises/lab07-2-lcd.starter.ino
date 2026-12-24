/*
 * การทดลองที่ 7-2 ตามสมุดหน้า 74 และ 75
 * มีสามจุดที่ควรแก้: ป้ายที่บอกหน่วยผิด สูตรที่พังเมื่อแรงดันเป็น 0 และจอที่ว่างตอนจบรอบ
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
  // TODO 1: กัน volt_LDR ที่ต่ำกว่า 0.01 V
  illuminance = (42.0 * pow(volt_LDR, -3.15));
}

void LCD_display() {
  lcd.setCursor(0, 0);
  lcd.print("::: LDR Status :::");
  lcd.setCursor(0, 1);
  lcd.print("Analog Volt = ");
  lcd.setCursor(14, 1);
  lcd.print(volt_LDR);
  lcd.setCursor(0, 2);
  lcd.print("Digital Volt = "); // TODO 2: ค่านี้ไม่ใช่โวลต์ เปลี่ยนเป็น Raw ADC
  lcd.setCursor(15, 2);
  lcd.print(data_LDR);
  lcd.setCursor(0, 3);
  lcd.print("Illuminance = ");
  lcd.setCursor(14, 3);
  lcd.print(illuminance);
  delay(5000);
  lcd.clear(); // TODO 3: ย้ายไปไว้ก่อนเขียนจอ
}

void Serial_display() {
  Serial.print("Digital Voltage = "); // TODO 2 (ต่อ)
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
