/*
 * การทดลองที่ 3-3 ย้ายมาใช้ getchar() ของมาตรฐาน ISO C
 * ป้อน 3 Enter 4 Enter n Enter โปรแกรมไม่หยุดที่ n แต่ถามเลขตัวแรกอีกรอบ
 * เพราะ getchar() หยิบ Enter ที่ค้างอยู่ไปแทน
 *
 * TODO: แก้บรรทัดที่อ่าน quit ให้ข้าม Enter ที่ค้างอยู่ก่อน
 */
#include <stdio.h>

int main(void) {
    int x1 = 0, x2 = 0;
    char quit = ' ';

    for (;;) {
        printf("Please enter the first number:");
        if (scanf("%d", &x1) != 1) break;
        printf("Please enter the second number:");
        if (scanf("%d", &x2) != 1) break;
        printf("The answer is: %d \n", x1 + x2);

        printf("Do you want to continue? (Y/N):");
        quit = getchar();
        printf("%c\n", quit);
        if (quit == 'n' || quit == 'N') break;
        printf("\n");
    }
    return 0;
}
