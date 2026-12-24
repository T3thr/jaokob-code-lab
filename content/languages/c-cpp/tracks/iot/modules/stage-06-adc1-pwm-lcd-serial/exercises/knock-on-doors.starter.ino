/*
 * เคาะหาเลขที่ของจอ
 * ไล่เคาะทุกเลขที่ตั้งแต่ 0x20 ถึง 0x3F แล้วพิมพ์เฉพาะบ้านที่มีคนตอบ
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2); // บอร์ดจำลองต่อจอไว้ตามเลขที่ในบรรทัดนี้ ลองเปลี่ยนเป็น 0x3F ดู

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  int found = 0;
  for (int address = 0x20; address <= 0x3F; address++) {
    Wire.beginTransmission(address);
    if (Wire.endTransmission() != 0) { // TODO: เลข 0 แปลว่ามีคนตอบ
      Serial.print("0x");
      Serial.println(address, HEX);
      found++;
    }
  }
  Serial.print("found ");
  Serial.println(found);
}

void loop() {}
