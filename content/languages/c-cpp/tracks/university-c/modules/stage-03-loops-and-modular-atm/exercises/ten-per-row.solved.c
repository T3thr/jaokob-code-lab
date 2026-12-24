#include <stdio.h>

int main(void) {
    int count = 0;

    for (int code = 32; code <= 126; code++) {
        printf("%c ", code);
        count++;
        if (count % 10 == 0) {
            printf("\n");
        }
    }
    printf("\nTotal %d\n", count);
    return 0;
}
