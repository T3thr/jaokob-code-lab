#include <stdio.h>
#include "stats.h"

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1) {
        return 0;
    }
    int a[4] = {0, 0, 0, 0};
    if (n > 4) {
        n = 4;
    }
    for (int i = 0; i < n; i++) {
        if (scanf("%d", &a[i]) != 1) {
            printf("ERR\n");
            return 0;
        }
    }
    int total = 0;
    if (sum_bounded(a, n, &total) == 0) {
        printf("OK %d\n", total);
    } else {
        printf("ERR\n");
    }
    return 0;
}
