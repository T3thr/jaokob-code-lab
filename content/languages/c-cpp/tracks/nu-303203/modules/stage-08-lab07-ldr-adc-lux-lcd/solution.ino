/*
 * มิเตอร์แสงที่สั่งรีเลย์สองตัว · เฉลย
 * แบบฝึกหัดท้ายการทดลองที่ 7 (ตารางที่ 7.1) บน ESP32
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int LDR_PIN = 35;    // ADC1 รับเข้าอย่างเดียว ยิ่งสว่างแรงดันยิ่งต่ำ
const int RELAY1_PIN = 16; // โมดูลรีเลย์ Active-Low
const int RELAY2_PIN = 26; // LED2 แทนรีเลย์ตัวที่สอง ติดเมื่อ HIGH

const int ADC_MAX = 4095; // 12 บิต
const int SAMPLES = 8;    // เฉลี่ย 8 ครั้งลดสัญญาณรบกวน

LiquidCrystal_I2C lcd(0x27, 20, 4);

int readAverage(int pin) {
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) sum += analogRead(pin);
  return sum / SAMPLES;
}

float toLux(float volt_LDR) {
  if (volt_LDR < 0.01f) volt_LDR = 0.01f; // 0 ยกกำลังลบได้ค่าอนันต์
  return 42.0 * pow(volt_LDR, -3.15);
}

void setRelays(bool one, bool two) {
  digitalWrite(RELAY1_PIN, one ? LOW : HIGH); // Active-Low
  digitalWrite(RELAY2_PIN, two ? HIGH : LOW);
}

void showLcd(int raw, float volts, float lux, bool one, bool two) {
  lcd.setCursor(11, 1);
  lcd.print(volts);
  lcd.setCursor(11, 2);
  lcd.print(raw);
  lcd.print("   "); // ทับเลขเก่าที่ยาวกว่า
  lcd.setCursor(6, 3);
  if (lux > 9999) lcd.print("over");
  else lcd.print(lux, 0);
  lcd.print("   ");
  lcd.setCursor(14, 3);
  lcd.print(one ? "R1" : "--");
  lcd.print(" ");
  lcd.print(two ? "R2" : "--");
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY1_PIN, OUTPUT);
  pinMode(RELAY2_PIN, OUTPUT);
  setRelays(false, false);

  Wire.begin(21, 22); // SDA, SCL
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("::: LDR Status :::");
  lcd.setCursor(0, 1);
  lcd.print("Volt     =");
  lcd.setCursor(0, 2);
  lcd.print("Raw ADC  =");
  lcd.setCursor(0, 3);
  lcd.print("Lux =");
}

void loop() {
  int raw = readAverage(LDR_PIN);
  float volts = raw * 3.3 / ADC_MAX;
  float lux = toLux(volts);

  bool one = (lux > 20 && lux <= 100) || lux > 200; // ตารางที่ 7.1
  bool two = lux > 100;
  setRelays(one, two);
  showLcd(raw, volts, lux, one, two);

  Serial.print("raw=");
  Serial.print(raw);
  Serial.print(" V=");
  Serial.print(volts);
  Serial.print(" lux=");
  Serial.print(lux);
  Serial.print(one ? " R1=ON" : " R1=OFF");
  Serial.println(two ? " R2=ON" : " R2=OFF");
  delay(500);
}
