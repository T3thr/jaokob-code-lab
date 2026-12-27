#include <stdio.h>
#include <string.h>
#include "validator.h"

int main(void) {
    char pin[16];
    if (fgets(pin, sizeof(pin), stdin) == NULL) {
        printf("BAD\n");
        return 0;
    }
    int len = (int)strlen(pin);
    while (len > 0 && (pin[len - 1] == '\n' || pin[len - 1] == '\r')) {
        pin[len - 1] = '\0';
        len--;
    }
    printf("%s\n", is_valid_pin(pin) ? "GOOD" : "BAD");
    return 0;
}
