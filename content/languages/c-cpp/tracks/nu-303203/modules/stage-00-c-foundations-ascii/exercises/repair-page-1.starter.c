#include "stdio.h"          /* ไฟล์ส่วนหัว */
int func_1 (int a);         /* ต้นแบบของฟังก์ชัน func_1 */
void func_2 ();             /* ต้นแบบของฟังก์ชัน func_2 */

main ()                     /* ฟังก์ชันหลัก */
{
    int result;             /* ประกาศตัวแปรชื่อ result */
    result = func_1 (100)   /* เรียก func_1 แล้วเก็บค่าที่คืนมา */
    printf("result = %d\n", result);
    func_2 ();              /* เรียก func_2 */
}

int func_1 (int a)          /* a ได้ค่า 100 มาจาก main */
{
    return (a + a);         /* ส่งค่ากลับไปให้ main */
}

int func_2 ()
{
    printf("func_2 was here\n");
}
