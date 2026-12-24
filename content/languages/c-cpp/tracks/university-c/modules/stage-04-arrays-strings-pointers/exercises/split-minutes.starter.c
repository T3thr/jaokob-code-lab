/*
 * ป้อน 135 ต้องได้   2 h 15 min
 */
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
    int h = total / 60;
    int m = total % 60;
    /* TODO: ให้ค่า h กับ m ไปถึงกล่องของ main */
    outHours = &h;
    outMinutes = &m;
}
