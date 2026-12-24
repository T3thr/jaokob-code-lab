#include <stdio.h>

int main(void) {
    char op = '?';
    int a = 0, b = 0;
    if (scanf(" %c %d %d", &op, &a, &b) != 3) {
        printf("Input error\n");
        return 1;
    }

    if ((op == 'D' || op == 'd') && b != 0) {
        printf("%d\n", a / b);
    } else {
        printf("Cannot do that\n");
    }
    return 0;
}
