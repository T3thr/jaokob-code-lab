#include <stdio.h>

#define MAX_SCORE 1000

int safe_add_score(int a, int b, int *out) {
    if (out == NULL || a < 0 || b < 0) {
        return -1;
    }
    if (a > MAX_SCORE - b) {
        return -1;
    }
    *out = a + b;
    return 0;
}

int main(void) {
    int a = 0;
    int b = 0;
    if (scanf("%d %d", &a, &b) != 2) {
        return 0;
    }
    int total = 0;
    if (safe_add_score(a, b, &total) == 0) {
        printf("total=%d\n", total);
    } else {
        printf("OVERFLOW\n");
    }
    return 0;
}
