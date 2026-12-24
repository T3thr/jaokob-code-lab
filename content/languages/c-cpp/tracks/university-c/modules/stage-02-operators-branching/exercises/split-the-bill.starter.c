/*
 * ป้อน 500 3 ต้องได้   Each pays 166, left 2
 * ป้อน 500 0 ต้องได้   Need at least one person
 */
#include <stdio.h>

int main(void) {
    int total = 0, people = 0;
    if (scanf("%d %d", &total, &people) != 2) {
        printf("Input error\n");
        return 1;
    }

    /* TODO 1: กันจำนวนคนที่หารไม่ได้ */

    /* TODO 2: ใช้ / และ % แทนเลข 0 สองตัว */
    printf("Each pays %d, left %d\n", 0, 0);
    return 0;
}
