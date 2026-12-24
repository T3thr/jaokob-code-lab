/*
 * การทดลองที่ 2-4 ที่เรียงประตูกลับหัว
 * ป้อน 95 แล้วได้ D ทั้งที่ควรได้ A
 * สลับลำดับเงื่อนไขให้ถูก ไม่ต้องเพิ่มเงื่อนไขใหม่
 */
#include "stdio.h"
#include "conio.h"
main ()
{
        int  score;
        char grade;
        printf("Enter the test score (0 - 100) : ");
        scanf("%d",&score);
        if (score >= 60)
               grade = 'D';
        else if (score >= 70)
               grade = 'C';
        else if (score >= 80)
               grade = 'B';
        else if (score >= 90)
               grade = 'A';
        else
               grade = 'F';
        printf("The grade is : %c\n",grade);
        getch();
}
