#include <stdio.h>

int main(void) {
    char name[32] = "";
    scanf("%31s", name);

    printf("Hello, %s!\n", name);
    printf("First letter: %c (%d)\n", name[0], name[0]);
    return 0;
}
