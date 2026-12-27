#include <stdio.h>
#include "counter.h"

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1) {
        return 0;
    }
    for (int i = 0; i < n; i++) {
        record_hit();
    }
    printf("hits=%d\n", g_hits);
    return 0;
}
