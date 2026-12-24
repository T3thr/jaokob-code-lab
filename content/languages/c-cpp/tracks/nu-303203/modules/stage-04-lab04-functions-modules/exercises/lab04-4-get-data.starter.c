/*
 * การทดลองที่ 4-4 ที่มีคนลืมเครื่องหมายดอกจัน
 * getData รับค่าเข้ากล่องของตัวเอง กล่องใน main จึงยังเป็น 0
 * แก้ให้ getData รับที่อยู่ แล้วเขียนกลับมาถึงกล่องของ main
 */
#include "stdio.h"
#include "conio.h"
void getData(int a, int b);
int add(int a, int b);
void printRes(int a, int b, int sum);
main ()
{
    int a = 0, b = 0;
    int sum = 0;
    getData(a, b);
    sum = add(a,b);
    printRes(a,b,sum);
    getch();
}
void getData(int a, int b)
{   printf("Please enter two integer numbers: ");
    scanf("%d %d",&a,&b);
}
int add(int a, int b)
{   int sum;
    sum = a + b;
    return sum;
}
void printRes(int a, int b, int sum)
{
    printf("%4d + %4d = %4d\n",a, b, sum);
}
