/*
 * ป้อนเลขโดดหนึ่งตัว แล้วพิมพ์ดาวตามจำนวนนั้น
 *   3  →  ***
 *   0  →  none
 */
#include <stdio.h>

int main(void) {
    int count = getchar() - '0';

    /* TODO 1: ถ้า count เป็น 0 ให้พิมพ์ none แทน */

    /* TODO 2: ตอนนี้วนแค่รอบเดียวเสมอ แก้เงื่อนไขให้วนครบ count รอบ */
    for (int i = 0; i < 1; i++) {
        printf("*");
    }
    printf("\n");
    return 0;
}
