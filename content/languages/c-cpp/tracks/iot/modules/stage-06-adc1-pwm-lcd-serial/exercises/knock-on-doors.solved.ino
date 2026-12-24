/*
 * เคาะหาเลขที่ของจอ · เฉลย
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
    if (Wire.endTransmission() == 0) { // 0 = มีอุปกรณ์ตอบ ACK
      Serial.print("0x");
      Serial.println(address, HEX);
      found++;
    }
  }
  Serial.print("found ");
  Serial.println(found);
}

void loop() {}
