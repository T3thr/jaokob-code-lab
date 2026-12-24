/*
 * แบบฝึกหัดท้ายการทดลองที่ 4 ข้อ 1
 * บวกเลขสองตัวแล้วถามว่าจะทำต่อไหม ทำไปจนกว่าจะตอบ n หรือ N
 *
 *   Input Number 1  : 2
 *   Input Number 2  : 3
 *    2 + 3  =  5
 *   Again? (Y/N) : y
 */
#include <stdio.h>

int add(int a, int b) {
    return a + b;
}

int main(void) {
    int x = 0, y = 0;
    char again = 'n';

    /* TODO: ตอนนี้ทำแค่รอบเดียว ครอบทั้งก้อนด้วยลูป
       และแก้ให้อ่านคำตอบด้วย scanf(" %c", &again) */
    printf("Input Number 1  : ");
    if (scanf("%d", &x) != 1) return 1;
    printf("Input Number 2  : ");
    if (scanf("%d", &y) != 1) return 1;
    printf(" %d + %d  =  %d\n", x, y, add(x, y));
    printf("Again? (Y/N) : ");
    return 0;
}
