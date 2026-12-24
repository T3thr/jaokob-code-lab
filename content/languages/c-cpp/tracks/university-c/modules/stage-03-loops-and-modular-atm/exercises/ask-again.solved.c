#include <stdio.h>

int main(void) {
    int a = 0, b = 0;
    char again = 'n';

    do {
        if (scanf("%d %d", &a, &b) != 2) {
            printf("Input error\n");
            return 1;
        }
        printf("%d x %d = %d\n", a, b, a * b);

        if (scanf(" %c", &again) != 1) {
            again = 'n';
        }
    } while (again != 'n' && again != 'N');

    printf("Bye\n");
    return 0;
}
