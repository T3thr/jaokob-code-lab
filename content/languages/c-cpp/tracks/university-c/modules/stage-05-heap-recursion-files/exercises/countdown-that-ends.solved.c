#include <stdio.h>

void countdown(int n) {
    if (n <= 0) {
        printf("Go\n");
        return;
    }
    printf("%d ", n);
    countdown(n - 1);
}

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1) {
        printf("Input error\n");
        return 1;
    }
    countdown(n);
    return 0;
}
