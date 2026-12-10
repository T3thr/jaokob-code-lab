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
       ทุก scanf ต้องคืน 1 (อ่านสำเร็จ 1 ช่อง) ก่อนใช้ค่า ถ้าไม่ใช่ให้แจ้งแล้วจบทันที */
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
       กับดัก: บรรทัดหัวรายงานยังไม่มีอักขระขึ้นบรรทัดใหม่ รันแล้วสังเกตหน้าจอ */
    printf("\n");
    printf("===== Score Report =====");

    /* TODO ขั้น 3: พิมพ์ Name, ID และ Score (ทศนิยม 2 ตำแหน่ง ตามด้วย / MAX_SCORE)
       รูปแบบ:  Name    : Somchai
                ID      : 66312345
                Score   : 35.50 / 40                                          */

    /* TODO ขั้น 4: พิมพ์ Percent = score * 100 / MAX_SCORE ทศนิยม 2 ตำแหน่ง
       ตามด้วยเครื่องหมายเปอร์เซ็นต์ (ใน printf ต้องเขียนเป็น %% สองตัว)       */

    /* TODO ขั้น 5: พิมพ์อักษรตัวแรกของชื่อ 3 แบบ: %c, %d และ 0x%X
       รูปแบบ:  Initial : S = 83 = 0x53                                       */

    /* TODO ขั้น 6: พิมพ์เส้นปิดท้าย ======================== (24 ตัว) */

    return 0;
}
