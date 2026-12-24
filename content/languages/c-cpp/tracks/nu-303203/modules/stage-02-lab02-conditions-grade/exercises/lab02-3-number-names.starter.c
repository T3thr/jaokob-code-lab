/*
 * การทดลองที่ 2-3 ที่มีคนตัด break ออกทุกบรรทัด (คำถามท้ายบทข้อ 1)
 * ป้อน 3 ดูก่อนว่าได้อะไร แล้วเติม break กลับให้ครบ
 */
#include "stdio.h"
#include "conio.h"
main ()
{
        int i;
        printf ("Enter a number between 1 and 4: ");
        scanf("%d",&i);
        switch(i)
        {
               case 1: printf("one");
               case 2: printf("two");
               case 3: printf("three");
               case 4: printf("four");
               default: printf("unrecognized number");
        }
        getch();
}
