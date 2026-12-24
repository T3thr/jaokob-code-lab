/*
 * ป้อน 3 ต้องได้
 *   A
 *   AB
 *   ABC
 * ลูปนอกคุมแถว ลูปในคุมตัวอักษรในแถว
 */
#include <stdio.h>

int main(void) {
    int rows = 0;
    scanf("%d", &rows);

    for (int row = 1; row <= rows; row++) {
        /* TODO: แถวที่ row ต้องพิมพ์กี่ตัว แล้วตัวที่ i คือตัวอักษรอะไร */
        printf("A");
        printf("\n");
    }
    return 0;
}
