/*
 * การทดลองที่ 1-5: รับเลขได้สูงสุดหกตัว จบด้วยเครื่องหมายดอลลาร์
 * โค้ดตามสมุดทำงานถูกเมื่อมีตัวเลขอย่างน้อยหนึ่งตัว
 * แต่ถ้าป้อนเครื่องหมายดอลลาร์ทันที จะหารด้วยศูนย์
 *
 * TODO: ถ้า number เป็น 0 ให้พิมพ์ "\n No numbers entered " แทนค่าเฉลี่ย
 */
#include "stdio.h"
#include "conio.h"

main ()
{
    float x1, x2, x3, x4, x5, x6, average;
    int number;
    x1 = x2 = x3 = x4 = x5 = x6 = 0;
    printf ("\n Enter up to six numbers terminated with a \x24");
    number = scanf ("%f%f%f%f%f%f", &x1, &x2, &x3, &x4, &x5, &x6);

    average = (x1 + x2 + x3 + x4 + x5 + x6)/number;
    printf ("\n Average of %d numbers = %f ", number, average);
    getch();
}
