#include <stdio.h>

int add(int a, int b) {
    return a + b;
}

int main(void) {
    int x = 0, y = 0;
    char again = 'n';

    do {
        printf("Input Number 1  : ");
        if (scanf("%d", &x) != 1) return 1;
        printf("Input Number 2  : ");
        if (scanf("%d", &y) != 1) return 1;
        printf(" %d + %d  =  %d\n", x, y, add(x, y));
        printf("Again? (Y/N) : ");
        if (scanf(" %c", &again) != 1) break;
    } while (again != 'n' && again != 'N');
    return 0;
}
