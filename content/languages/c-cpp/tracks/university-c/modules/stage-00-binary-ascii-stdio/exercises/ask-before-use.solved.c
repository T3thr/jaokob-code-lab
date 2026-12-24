#include <stdio.h>

int main(void) {
    int hours = 0;

    if (scanf("%d", &hours) != 1) {
        printf("Input error\n");
        return 1;
    }

    printf("%d h = %d min\n", hours, hours * 60);
    return 0;
}
