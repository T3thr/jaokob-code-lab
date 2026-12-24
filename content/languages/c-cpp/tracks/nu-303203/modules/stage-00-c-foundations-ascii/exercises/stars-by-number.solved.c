#include <stdio.h>

int main(void) {
    int count = getchar() - '0';

    if (count == 0) {
        printf("none");
    }
    for (int i = 0; i < count; i++) {
        printf("*");
    }
    printf("\n");
    return 0;
}
