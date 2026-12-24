/*
 * ป้อน 10 20 5 -1 ต้องได้
 *   3 numbers, sum 35
 */
#include <stdio.h>

int main(void) {
    int value = 0;
    int sum = 0;
    int count = 0;

    /* TODO: ย้ายการอ่านมาไว้ในเงื่อนไข
       ให้ตรวจทั้งอ่านสำเร็จและไม่ใช่ -1 ก่อนบวก */
    while (value != -1) {
        if (scanf("%d", &value) != 1) {
            value = -1;
        }
        sum += value;
        count++;
    }

    printf("%d numbers, sum %d\n", count, sum);
    return 0;
}
