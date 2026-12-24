/*
 * แบบฝึกหัดท้ายการทดลองที่ 2 ข้อ 2
 *   Enter Number: 12
 *   Dec
 *   Enter Number: 21
 *   Please enter number between 1 to 12
 *
 * ชื่อย่อ: Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec
 */
#include <stdio.h>

int main(void) {
    int month = 0;
    printf("Enter Number: ");
    scanf("%d", &month);

    switch (month) {
        case 1: printf("Jan"); break;
        case 2: printf("Feb"); break;
        /* TODO 1: เติมให้ครบถึงเดือน 12 */

        /* TODO 2: เลขอื่นทั้งหมดให้ไปที่ default */
    }
    return 0;
}
