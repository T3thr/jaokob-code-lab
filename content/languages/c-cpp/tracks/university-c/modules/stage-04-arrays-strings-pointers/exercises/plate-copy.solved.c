#include <stdio.h>
#include <string.h>

int main(void) {
    char typed[32] = "";
    char plate[6];
    if (scanf("%31s", typed) != 1) {
        printf("Input error\n");
        return 1;
    }

    strncpy(plate, typed, sizeof(plate) - 1);
    plate[sizeof(plate) - 1] = '\0';

    printf("[%s]\n", plate);
    return 0;
}
