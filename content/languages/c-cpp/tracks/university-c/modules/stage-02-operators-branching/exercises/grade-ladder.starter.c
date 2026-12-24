/*
 * A 80, B+ 75, B 70, C+ 65, C 60, D+ 55, D 50, F
 * ป้อน 78 ต้องได้ B+
 */
#include <stdio.h>

int main(void) {
    int score = 0;
    if (scanf("%d", &score) != 1) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: ประตูบานแรกที่จริงจะรับไปเลย */
    if (score >= 50) {
        printf("D\n");
    } else if (score >= 55) {
        printf("D+\n");
    } else if (score >= 60) {
        printf("C\n");
    } else if (score >= 65) {
        printf("C+\n");
    } else if (score >= 70) {
        printf("B\n");
    } else if (score >= 75) {
        printf("B+\n");
    } else if (score >= 80) {
        printf("A\n");
    } else {
        printf("F\n");
    }
    return 0;
}
