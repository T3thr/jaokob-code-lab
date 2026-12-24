#include <stdio.h>

int main(void) {
    int a = 0, b = 0, c = 0;
    if (scanf("%d %d %d", &a, &b, &c) != 3) {
        printf("Input error\n");
        return 1;
    }

    float average = (float)(a + b + c) / 3;

    printf("Average: %.2f\n", average);
    return 0;
}
