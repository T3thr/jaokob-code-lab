#include <stdio.h>
#include <stdint.h>

int main(void) {
    uint8_t u = 255;
    u = (uint8_t)(u + 1);
    printf("unsigned_wrap=%u\n", (unsigned)u);
    return 0;
}
