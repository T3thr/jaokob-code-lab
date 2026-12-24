/*
 * ป้อน 4 แล้ว 10 20 30 40 ต้องได้
 *   40 30 20 10
 * จำนวนต้องอยู่ในช่วง 1 ถึง 100
 */
#include <stdio.h>
#include <stdlib.h>

#define MAX_COUNT 100

void printBackwards(const int *data, int n) {
    /* TODO 1: ถ้าพิมพ์ช่องแรกก่อนจะได้ลำดับเดิม
       ลองเรียกตัวเองกับของที่เหลือก่อนแล้วค่อยพิมพ์ */
    for (int i = 0; i < n; i++) {
        printf("%d ", data[i]);
    }
}

int main(void) {
    int count = 0;
    if (scanf("%d", &count) != 1 || count < 1 || count > MAX_COUNT) {
        printf("Need 1 to %d numbers\n", MAX_COUNT);
        return 1;
    }

    int *data = malloc(count * sizeof(int));
    if (data == NULL) {
        printf("Out of memory\n");
        return 1;
    }
    for (int i = 0; i < count; i++) {
        if (scanf("%d", &data[i]) != 1) {
            printf("Input error\n");
            return 1;   /* TODO 2 */
        }
    }

    printBackwards(data, count);
    printf("\n");
    free(data);
    return 0;
}
