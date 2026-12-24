/*
 * สลับค่าสองกล่องของ main
 *   ป้อน 3 8 ต้องได้ a = 8, b = 3
 */
#include <stdio.h>

void swap(int *p, int *q) {
    /* TODO: ตอนนี้ค่าหนึ่งหายไป ต้องมีกล่องพักก่อนเขียนทับ */
    *p = *q;
    *q = *p;
}

int main(void) {
    int a = 0, b = 0;
    scanf("%d %d", &a, &b);
    swap(&a, &b);
    printf("a = %d, b = %d\n", a, b);
    return 0;
}
