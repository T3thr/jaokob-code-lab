#include <stdio.h>

int main(void) {
    int year = 0;
    if (scanf("%d", &year) != 1) {
        printf("Input error\n");
        return 1;
    }

    int isLeap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;

    if (isLeap) {
        printf("February %d has 29 days\n", year);
    } else {
        printf("February %d has 28 days\n", year);
    }
    return 0;
}
