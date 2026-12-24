#include <stdio.h>

int main(void) {
    int value = 0;
    int sum = 0;
    int count = 0;

    while (scanf("%d", &value) == 1 && value != -1) {
        sum += value;
        count++;
    }

    printf("%d numbers, sum %d\n", count, sum);
    return 0;
}
