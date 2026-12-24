#include <stdio.h>

int main(void) {
    char name[32] = "";
    if (scanf("%31s", name) != 1) {
        return 1;
    }

    int gap = 'a' - 'A';

    printf("%c -> %c\n", name[0], name[0] + gap);
    printf("%d + %d = %d\n", name[0], gap, name[0] + gap);
    return 0;
}
