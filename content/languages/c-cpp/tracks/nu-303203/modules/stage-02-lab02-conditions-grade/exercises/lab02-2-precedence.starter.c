/*
 * การทดลองที่ 2-2 ตามสมุดหน้า 22
 * ลองป้อน D แล้ว 9 แล้ว 0 โปรแกรมจะหารด้วยศูนย์ ทั้งที่มี b!=0 เขียนไว้แล้ว
 * เติมวงเล็บหนึ่งคู่ในบรรทัดสุดท้ายของบันได ให้กันได้ทั้ง D และ d
 */
#include "stdio.h"
#include "conio.h"
main ()
{
        int a,b;
        char ch;
        printf("Do you want to:\n");
        printf("Add, Subtract, Multiply, or Divide ?\n");
        printf("Enter first letter: ");
        ch = getch();
        printf("%c\n",ch);
        printf("Enter first number: ");
        scanf("%d",&a);
        printf("Enter second number: ");
        scanf("%d",&b);
        if((ch=='A')||(ch=='a')) printf("%d",a+b);
        else if((ch=='S')||(ch=='s')) printf("%d",a-b);
        else if((ch=='M')||(ch=='m')) printf("%d",a*b);
        else if((ch=='D')||(ch=='d') && b!=0) printf("%d",a/b);
        getch();
}
