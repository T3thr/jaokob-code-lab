#include <stdio.h>

void splitMinutes(int total, int *outHours, int *outMinutes);

int main(void) {
    int total = 0;
    int hours = 0;
    int minutes = 0;
    if (scanf("%d", &total) != 1) {
        printf("Input error\n");
        return 1;
    }

    splitMinutes(total, &hours, &minutes);
    printf("%d h %d min\n", hours, minutes);
    return 0;
}

void splitMinutes(int total, int *outHours, int *outMinutes) {
    *outHours = total / 60;
    *outMinutes = total % 60;
}
