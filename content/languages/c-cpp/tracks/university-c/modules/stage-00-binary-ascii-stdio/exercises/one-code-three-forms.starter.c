/*
 * ต้องการผลแบบนี้
 *   N = 78 = 0x4E
 *   U = 85 = 0x55
 * ค่าในกล่องถูกแล้ว ผิดแค่วิธีแสดงผล
 */
#include <stdio.h>

int main(void) {
    char first = 'N';
    char second = 'U';

    /* TODO: แก้เฉพาะรหัสหลังเครื่องหมาย % */
    printf("%d = %d = 0x%d\n", first, first, first);
    printf("%d = %d = 0x%d\n", second, second, second);
    return 0;
}
