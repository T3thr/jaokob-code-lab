#include <stdio.h>

int main(void) {
    int floor = 0;
    char room = '?';

    if (scanf("%d", &floor) != 1) {
        printf("Input error\n");
        return 1;
    }
    if (scanf(" %c", &room) != 1) {
        printf("Input error\n");
        return 1;
    }

    printf("Floor %d, room %c\n", floor, room);
    return 0;
}
