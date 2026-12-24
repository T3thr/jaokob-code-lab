/*
 * ป้อน 2024 ต้องได้   February 2024 has 29 days
 * ป้อน 1900 ต้องได้   February 1900 has 28 days
 */
#include <stdio.h>

int main(void) {
    int year = 0;
    if (scanf("%d", &year) != 1) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: เติมกฎของ 100 และ 400 ด้วย && และ || */
    int isLeap = year % 4 == 0;

    if (isLeap) {
        printf("February %d has 29 days\n", year);
    } else {
        printf("February %d has 28 days\n", year);
    }
    return 0;
}
