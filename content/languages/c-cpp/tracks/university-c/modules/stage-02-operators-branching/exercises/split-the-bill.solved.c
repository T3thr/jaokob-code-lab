#include <stdio.h>

int main(void) {
    int total = 0, people = 0;
    if (scanf("%d %d", &total, &people) != 2) {
        printf("Input error\n");
        return 1;
    }

    if (people <= 0) {
        printf("Need at least one person\n");
        return 1;
    }

    printf("Each pays %d, left %d\n", total / people, total % people);
    return 0;
}
