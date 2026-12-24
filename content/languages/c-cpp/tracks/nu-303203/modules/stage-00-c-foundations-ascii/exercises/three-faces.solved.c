#include <stdio.h>

int main(void) {
    int code = getchar();
    printf("%c = %d = 0x%X\n", code, code, code);
    return 0;
}
