#include <stdio.h>

int main(void) {
    int n = 0;
    int result = scanf("%d", &n);

    while (result != EOF) {
        if (result == 1 && n >= 1 && n <= 9) {
            printf("Got %d\n", n);
            return 0;
        }
        if (result == 1) {
            printf("Out of range\n");
        } else {
            printf("Not a number\n");
        }

        int ch = getchar();
        while (ch != '\n' && ch != EOF) {
            ch = getchar();
        }
        result = scanf("%d", &n);
    }
    printf("No more input\n");
    return 1;
}
