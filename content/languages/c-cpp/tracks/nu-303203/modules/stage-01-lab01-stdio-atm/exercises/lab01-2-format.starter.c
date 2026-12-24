/*
 * การทดลองที่ 1-2: สองบรรทัดสุดท้ายยังพิมพ์ทศนิยม 6 ตำแหน่ง
 * แก้รหัสรูปแบบให้ได้
 *   The total is <เครื่องหมายดอลลาร์>  12.50     (กว้าง 6 ทศนิยม 2)
 *   The total is <เครื่องหมายดอลลาร์> 12.500     (กว้าง 6 ทศนิยม 3)
 * \x24 คือรหัส ASCII ฐานสิบหกของเครื่องหมายดอลลาร์
 */
#include "stdio.h"
#include "conio.h"

main ()
{
    int x,y;
    x = 5;
    y = 6;
    printf("%d\n",x);
    printf("%c\n",x);
    printf("%d  %d\n",x,y);
    printf("%d\n",125);
    printf("%c\n",125);
    printf("The total is \x24 %f\n",12.5);
    printf("The total is \x24 %f\n",12.5);
    getch();
}
