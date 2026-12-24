/*
 * return ส่งกลับได้ค่าเดียว แต่งานนี้ต้องการสองค่า
 *   ป้อน 4 9 2 ต้องได้ min = 2, max = 9
 */
#include <stdio.h>

void minMax(int a, int b, int c, int *min, int *max) {
    /* TODO: เขียนผลลงที่อยู่ที่ได้รับมา ใช้วิธีเดียวกับ maximum */
    *min = a;
    *max = a;
}

int main(void) {
    int a = 0, b = 0, c = 0;
    int low = 0, high = 0;
    scanf("%d %d %d", &a, &b, &c);
    minMax(a, b, c, &low, &high);
    printf("min = %d, max = %d\n", low, high);
    return 0;
}
