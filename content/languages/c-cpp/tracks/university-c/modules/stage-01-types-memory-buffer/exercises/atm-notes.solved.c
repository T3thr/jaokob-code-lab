#include <stdio.h>

int main(void) {
    int amount = 0;
    if (scanf("%d", &amount) != 1) {
        printf("Input error\n");
        return 1;
    }

    int rest = amount;
    printf("1000 x %d\n", rest / 1000);
    rest = rest % 1000;
    printf("500 x %d\n", rest / 500);
    rest = rest % 500;
    printf("100 x %d\n", rest / 100);
    rest = rest % 100;

    printf("Left %d\n", rest);
    return 0;
}
