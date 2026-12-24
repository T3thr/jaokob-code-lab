/*
 * ป้อน 10 20 25 # ต้องได้
 *   Average of 3 = 18.33
 * ป้อน # อย่างเดียว ต้องได้
 *   No numbers
 */
#include <stdio.h>

int main(void) {
    float t1 = 0, t2 = 0, t3 = 0, t4 = 0;

    /* TODO 1: เก็บค่าที่ scanf คืนไว้ใน count */
    int count = 4;
    scanf("%f%f%f%f", &t1, &t2, &t3, &t4);

    /* TODO 2: ถ้า count น้อยกว่า 1
       ให้พิมพ์ No numbers แล้วจบ */

    float average = (t1 + t2 + t3 + t4) / count;
    printf("Average of %d = %.2f\n", count, average);
    return 0;
}
