#include <stdio.h>

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1 || n < 0 || n > 50) {
        printf("Need 0 to 50\n");
        return 1;
    }

    int withTail = 0;
    int withoutTail = 0;
    for (int i = 0; i < n; i++) {
        withTail++;
        for (int step = 0; step < i; step++) {
            withoutTail++;
        }
    }

    printf("with tail    %d\n", withTail);
    printf("without tail %d\n", withoutTail);
    return 0;
}
