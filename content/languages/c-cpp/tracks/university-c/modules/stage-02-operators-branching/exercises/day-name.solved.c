#include <stdio.h>

int main(void) {
    int day = 0;
    if (scanf("%d", &day) != 1) {
        printf("Input error\n");
        return 1;
    }

    switch (day) {
        case 1: printf("Mon\n"); break;
        case 2: printf("Tue\n"); break;
        case 3: printf("Wed\n"); break;
        case 4: printf("Thu\n"); break;
        case 5: printf("Fri\n"); break;
        case 6:
        case 7: printf("Weekend\n"); break;
        default: printf("No such day\n");
    }
    return 0;
}
