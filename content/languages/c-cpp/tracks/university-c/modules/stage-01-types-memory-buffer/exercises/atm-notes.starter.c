/*
 * ป้อน 2870 ต้องได้
 *   1000 x 2
 *   500 x 1
 *   100 x 3
 *   Left 70
 */
#include <stdio.h>

int main(void) {
    int amount = 0;
    if (scanf("%d", &amount) != 1) {
        printf("Input error\n");
        return 1;
    }

    int rest = amount;
    printf("1000 x %d\n", rest / 1000);
    rest = rest % 1000;

    /* TODO: ทำแบบเดียวกันกับใบ 500 และใบ 100 */

    printf("Left %d\n", rest);
    return 0;
}
