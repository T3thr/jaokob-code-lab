#include <stdio.h>

int compute_a(int x);
int compute_b(int x);

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1) {
        return 0;
    }
    printf("a=%d b=%d\n", compute_a(n), compute_b(n));
    return 0;
}
