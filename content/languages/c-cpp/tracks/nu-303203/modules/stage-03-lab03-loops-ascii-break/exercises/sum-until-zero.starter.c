/*
 * รวมตัวเลขไปเรื่อย ๆ จนกว่าผู้ใช้จะป้อน 0
 *   ป้อน 5 10 0 ต้องได้ Count: 2 และ Sum: 15
 * ตอนนี้ได้ 0 ทั้งคู่ เพราะลูปไม่ได้ทำงานเลยสักรอบ
 */
#include <stdio.h>

int main(void) {
    int value = 0, count = 0, sum = 0;

    /* TODO: เปลี่ยนเป็น do ... while ให้รับค่าก่อนแล้วค่อยตรวจ */
    while (value != 0) {
        if (scanf("%d", &value) != 1) {
            break;
        }
        if (value != 0) {
            count++;
            sum = sum + value;
        }
    }

    printf("Count: %d\nSum: %d\n", count, sum);
    return 0;
}
