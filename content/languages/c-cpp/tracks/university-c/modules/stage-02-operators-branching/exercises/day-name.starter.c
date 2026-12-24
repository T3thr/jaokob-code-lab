/*
 * 1 ถึง 5 เป็นชื่อวัน, 6 กับ 7 ได้ Weekend
 * เลขอื่นได้ No such day
 */
#include <stdio.h>

int main(void) {
    int day = 0;
    if (scanf("%d", &day) != 1) {
        printf("Input error\n");
        return 1;
    }

    switch (day) {
        case 1: printf("Mon\n"); break;
        case 2: printf("Tue\n"); break;
        case 3: printf("Wed\n");   /* TODO 1 */
        case 4: printf("Thu\n"); break;
        case 5: printf("Fri\n"); break;
        /* TODO 2: เพิ่มป้ายของวันที่ 6 และ 7 */
        default: printf("No such day\n");
    }
    return 0;
}
