#include <stdio.h>

int main(void) {
    int code = getchar();
    int flipped = code ^ 0x20;   /* 0x20 = 0010 0000 พลิกบิต 5 บิตเดียว */
    printf("%c -> %c\n", code, flipped);
    return 0;
}
