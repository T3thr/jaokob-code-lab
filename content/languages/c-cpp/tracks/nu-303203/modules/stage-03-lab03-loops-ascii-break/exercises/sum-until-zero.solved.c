#include <stdio.h>

int main(void) {
    int value = 0, count = 0, sum = 0;

    do {
        if (scanf("%d", &value) != 1) {
            break;
        }
        if (value != 0) {
            count++;
            sum = sum + value;
        }
    } while (value != 0);

    printf("Count: %d\nSum: %d\n", count, sum);
    return 0;
}
