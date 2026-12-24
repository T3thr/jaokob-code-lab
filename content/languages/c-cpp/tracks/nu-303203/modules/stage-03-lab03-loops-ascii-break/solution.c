/*
 * แปลงตัวพิมพ์ใหญ่เป็นตัวพิมพ์เล็กจนกว่าจะสั่งหยุด · เฉลย
 * แบบฝึกหัดท้ายการทดลองที่ 3 ข้อ 1
 */
#include <stdio.h>

int main(void) {
    char letter = ' ';
    char answer = 'y';

    do {
        printf("Please enter a character (A-Z) :\n");
        if (scanf(" %c", &letter) != 1) {
            break;   /* อินพุตหมด ออกจากลูปทันที */
        }
        printf("Input character is: %c\n", letter);

        if (letter >= 'A' && letter <= 'Z') {
            printf("Output character is: %c\n", letter + ('a' - 'A'));
        } else {
            printf("Not an uppercase letter (A-Z)\n");
        }

        printf("Do you want to continue? (Y/N) :");
        if (scanf(" %c", &answer) != 1) {
            break;
        }
        printf("\n");
    } while (answer != 'n' && answer != 'N');
    return 0;
}
