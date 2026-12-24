/*
 * ป้อนเลขสองหลัก เช่น 95 โปรแกรมต้องตอบ
 *   95 min = 1 h 35 min
 * getchar() ให้รหัส ASCII ของหลักมาทีละตัว ยังไม่ใช่ค่าของตัวเลข
 */
#include <stdio.h>

int main(void) {
    int tens = getchar();
    int ones = getchar();

    /* TODO 1: เปลี่ยนรหัสเป็นค่า แล้วประกอบเป็นเลขสองหลัก
       ลองรันก่อนแก้ แล้วดูว่า '9' + '5' ได้เท่าไร */
    int minutes = tens + ones;

    /* TODO 2: แยกเป็นชั่วโมงกับนาทีที่เหลือ ด้วย / และ % */
    printf("%d min = %d h %d min\n", minutes, 0, 0);
    return 0;
}
