/*
 * ป้อน 10 20 30 5 5 5 ต้องได้
 *   Branch 1: 60
 *   Branch 2: 15
 */
#include <stdio.h>

#define BRANCHES 2
#define DAYS 3

int main(void) {
    int sales[BRANCHES][DAYS] = {{0}};

    for (int b = 0; b < BRANCHES; b++) {
        for (int day = 0; day < DAYS; day++) {
            if (scanf("%d", &sales[b][day]) != 1) {
                printf("Input error\n");
                return 1;
            }
        }
    }

    for (int b = 0; b < BRANCHES; b++) {
        int total = 0;
        /* TODO: เดินทุกวันของสาขานี้แล้วบวก */
        printf("Branch %d: %d\n", b + 1, total);
    }
    return 0;
}
