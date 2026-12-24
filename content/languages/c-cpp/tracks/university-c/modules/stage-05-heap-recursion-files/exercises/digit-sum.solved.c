#include <stdio.h>

int digitSum(int n) {
    if (n == 0) {
        return 0;
    }
    return n % 10 + digitSum(n / 10);
}

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1 || n < 0) {
        printf("Input error\n");
        return 1;
    }
    printf("%d\n", digitSum(n));
    return 0;
}
