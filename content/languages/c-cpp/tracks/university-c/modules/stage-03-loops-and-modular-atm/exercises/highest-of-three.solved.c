#include <stdio.h>

int highest(int a, int b, int c);

int main(void) {
    int a = 0, b = 0, c = 0;
    if (scanf("%d %d %d", &a, &b, &c) != 3) {
        printf("Input error\n");
        return 1;
    }
    printf("Highest: %d\n", highest(a, b, c));
    return 0;
}

int highest(int a, int b, int c) {
    int max = a;
    if (b > max) max = b;
    if (c > max) max = c;
    return max;
}
