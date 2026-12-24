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
        for (int day = 0; day < DAYS; day++) {
            total += sales[b][day];
        }
        printf("Branch %d: %d\n", b + 1, total);
    }
    return 0;
}
