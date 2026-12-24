#include <stdio.h>

int main(void) {
    int shift = 0;
    char c = ' ';
    scanf("%d", &shift);

    while (scanf(" %c", &c) == 1) {
        if (c >= 'A' && c <= 'Z') {
            c = 'A' + (c - 'A' + shift) % 26;
        }
        printf("%c", c);
    }
    printf("\n");
    return 0;
}
