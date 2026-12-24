#include <stdio.h>

#define PRICE 80
#define MAX_TICKETS 6

int main(void) {
    int tickets = 0;

    if (scanf("%d", &tickets) != 1) {
        printf("Input error\n");
        return 1;
    }
    if (tickets < 1 || tickets > MAX_TICKETS) {
        printf("Choose 1-%d tickets\n", MAX_TICKETS);
        return 1;
    }

    printf("Pay %d baht\n", tickets * PRICE);
    return 0;
}
