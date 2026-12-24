#include <stdio.h>

int main(void) {
    int temps[5] = {29, 31, 33, 32, 30};
    int sum = 0;

    for (int i = 0; i < 5; i++) {
        printf("temps[%d] = %d\n", i, temps[i]);
        sum += temps[i];
    }
    printf("Average: %.1f\n", (float)sum / 5);
    return 0;
}
