#include <stdio.h>

int main(void) {
    int rows = 0;
    scanf("%d", &rows);

    for (int row = 1; row <= rows; row++) {
        for (int i = 0; i < row; i++) {
            printf("%c", 'A' + i);
        }
        printf("\n");
    }
    return 0;
}
