/*
 * มิเตอร์แสงที่สั่งรีเลย์สองตัว
 * แบบฝึกหัดท้ายการทดลองที่ 7 (ตารางที่ 7.1) บน ESP32
 *
 * เลื่อนแถบ LDR บนบอร์ดจำลอง แล้วดู Serial จอ LCD และรีเลย์เปลี่ยนตาม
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
  // TODO 1: อ่าน SAMPLES ครั้ง แล้วคืนค่าเฉลี่ย
  return analogRead(pin);
}

float toLux(float volt_LDR) {
  // TODO 2: แสงจ้ามากแรงดันอาจเป็น 0 กันไว้ก่อนยกกำลังลบ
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
  float volts = raw * 3.3 / 1024; // TODO 3: ตัวหารนี้เป็นของบอร์ดไหน
  float lux = toLux(volts);

  // TODO 4: เขียนเงื่อนไขของรีเลย์ทั้งสองตัวตามตารางที่ 7.1
  bool one = false;
  bool two = false;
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
