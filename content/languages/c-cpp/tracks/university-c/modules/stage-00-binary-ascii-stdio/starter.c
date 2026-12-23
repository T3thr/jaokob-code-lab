/*
 * Stage 0 · ใบสรุปคะแนน (Score Report) · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * ขั้น 1 และ 2 เขียนให้แล้ว ส่วนขั้น 3 ถึง 6 เป็นงานของเธอ
 * กดรันได้ทันที แต่ผลยังไม่ผ่านการตรวจ ลองดูว่าขาดอะไรบ้าง
 */
#include <stdio.h>

#define MAX_SCORE 40

int main(void) {
    char name[32] = "";
    int studentId = 0;
    float score = 0.0f;

    /* ขั้น 1 (ให้มาแล้ว): รับชื่อ รหัสนิสิต และคะแนน
       scanf คืน 1 เมื่ออ่านสำเร็จ 1 ช่อง
       ถ้าไม่ได้ 1 ให้แจ้งแล้วจบทันที */
    printf("Name: ");
    if (scanf("%31s", name) != 1) {
        printf("\nInput error: name is missing\n");
        return 1;
    }
    printf("Student ID: ");
    if (scanf("%d", &studentId) != 1) {
        printf("\nInput error: Student ID must be a whole number\n");
        return 1;
    }
    printf("Score (0-%d): ", MAX_SCORE);
    if (scanf("%f", &score) != 1) {
        printf("\nInput error: Score must be a number\n");
        return 1;
    }

    /* ขั้น 2: เว้นบรรทัดแล้วพิมพ์หัวรายงาน
       กับดัก: หัวรายงานยังไม่ขึ้นบรรทัดใหม่
       ลองรันแล้วสังเกตหน้าจอ */
    printf("\n");
    printf("===== Score Report =====");

    /* TODO ขั้น 3: พิมพ์ Name, ID และ Score
       Score มีทศนิยม 2 ตำแหน่ง ตามด้วย / MAX_SCORE
       Name    : Somchai
       ID      : 66312345
       Score   : 35.50 / 40 */

    /* TODO ขั้น 4: พิมพ์ Percent ทศนิยม 2 ตำแหน่ง
       สูตร: score * 100 / MAX_SCORE
       เครื่องหมาย % ใน printf ต้องเขียน %% สองตัว
       Percent : 88.75% */

    /* TODO ขั้น 5: พิมพ์อักษรตัวแรกของชื่อ 3 แบบ
       ใช้ %c, %d และ 0x%X
       Initial : S = 83 = 0x53 */

    /* TODO ขั้น 6: พิมพ์เส้นปิดท้าย = จำนวน 24 ตัว
       ======================== */

    return 0;
}
