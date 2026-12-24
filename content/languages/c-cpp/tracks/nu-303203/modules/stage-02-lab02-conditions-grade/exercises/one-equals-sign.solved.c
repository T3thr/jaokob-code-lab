#include <stdio.h>

int main(void) {
    int pin = 0;
    printf("PIN: ");
    scanf("%d", &pin);

    if (pin == 1234) {
        printf("Open\n");
    } else {
        printf("Wrong PIN\n");
    }
    return 0;
}
