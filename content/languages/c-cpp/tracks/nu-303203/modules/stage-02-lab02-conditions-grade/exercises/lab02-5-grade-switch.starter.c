/*
 * การทดลองที่ 2-5 ตามสมุดหน้า 25 มีสองเรื่องต้องแก้
 *   1. ข้อความผลลัพธ์มีขีด - เกินมาข้างหน้า
 *   2. ป้อน 110 แล้วได้ F ทั้งที่ไม่ใช่คะแนนจริง
 *      ให้พิมพ์ Score must be 0 - 100 แล้วไม่ตัดเกรด
 */
#include "stdio.h"
#include "conio.h"
main ()
{
        int score,temp;
        char grade;
        printf("Enter the test score (0 - 100) : ");
        scanf("%d",&score);
        temp = score / 10;
        switch (temp)
        {
                case 10:
                case 9:  grade = 'A';
                         break;
                case 8:  grade = 'B';
                         break;
                case 7:  grade = 'C';
                         break;
                case 6:  grade = 'D';
                         break;
                default: grade = 'F';
        }
        printf("-The grade is : %c\n",grade);
        getch();
}
