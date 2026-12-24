#include <stdio.h>

void minMax(int a, int b, int c, int *min, int *max) {
    *min = a;
    *max = a;
    if (b < *min) *min = b;
    if (c < *min) *min = c;
    if (b > *max) *max = b;
    if (c > *max) *max = c;
}

int main(void) {
    int a = 0, b = 0, c = 0;
    int low = 0, high = 0;
    scanf("%d %d %d", &a, &b, &c);
    minMax(a, b, c, &low, &high);
    printf("min = %d, max = %d\n", low, high);
    return 0;
}
