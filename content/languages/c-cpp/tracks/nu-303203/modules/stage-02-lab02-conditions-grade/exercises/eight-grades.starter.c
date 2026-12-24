/*
 * เกณฑ์ 8 ระดับที่มหาวิทยาลัยไทยใช้กันมาก
 *   A 80   B+ 75   B 70   C+ 65   C 60   D+ 55   D 50   ต่ำกว่านั้น F
 * โจทย์: ใช้ switch เท่านั้น ห้ามใช้ else if
 * คำใบ้: ทุกเกณฑ์ห่างกัน 5 คะแนนเท่ากันหมด
 */
#include <stdio.h>

int main(void) {
    int score = 0;
    printf("Score: ");
    scanf("%d", &score);
    if (score < 0 || score > 100) {
        printf("Score must be 0 - 100\n");
        return 0;
    }

    /* TODO: หาตัวเลขที่จะเอาไป switch แล้ววางป้าย case ให้ครบ */
    switch (score) {
        default: printf("F\n");
    }
    return 0;
}
