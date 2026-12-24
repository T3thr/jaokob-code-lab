/*
 * ป้อน 472 ต้องได้   13
 * n % 10 ให้หลักสุดท้าย, n / 10 ตัดหลักนั้นทิ้ง
 */
#include <stdio.h>

int digitSum(int n) {
    /* TODO 1: กรณีฐาน */
    /* TODO 2: หลักสุดท้าย + ผลบวกของที่เหลือ */
    return n % 10;
}

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1 || n < 0) {
        printf("Input error\n");
        return 1;
    }
    printf("%d\n", digitSum(n));
    return 0;
}
