#include <stdint.h>
#include <stdio.h>

int main(void) {
    int n = 0;

    printf("char     : %zu\n", sizeof(char));
    printf("n        : %zu\n", sizeof(n));
    printf("double   : %zu\n", sizeof(double));
    printf("uint32_t : %zu\n", sizeof(uint32_t));
    return 0;
}
