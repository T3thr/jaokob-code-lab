#include <stdio.h>

void swap(int *p, int *q) {
    int hold = *p;
    *p = *q;
    *q = hold;
}

int main(void) {
    int a = 0, b = 0;
    scanf("%d %d", &a, &b);
    swap(&a, &b);
    printf("a = %d, b = %d\n", a, b);
    return 0;
}
