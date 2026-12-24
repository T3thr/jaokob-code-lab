/*
 * ป้อน 7 8 8 ต้องได้
 *   Average: 7.67
 */
#include <stdio.h>

int main(void) {
    int a = 0, b = 0, c = 0;
    if (scanf("%d %d %d", &a, &b, &c) != 3) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: กล่องที่รับเป็น float แล้ว ทำไมเศษยังหาย */
    float average = (a + b + c) / 3;

    printf("Average: %.2f\n", average);
    return 0;
}
