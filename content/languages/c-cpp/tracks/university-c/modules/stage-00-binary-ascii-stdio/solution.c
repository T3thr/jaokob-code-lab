/*
 * Stage 0 · ใบสรุปคะแนน (Score Report) · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * อินพุตจาก stdin 3 บรรทัด:
 *   1) ชื่อภาษาอังกฤษ 1 คำ (ไม่มีช่องว่าง)
 *   2) รหัสนิสิต (จำนวนเต็ม)
 *   3) คะแนนเต็ม 40 (มีทศนิยมได้)
 * เอาต์พุตออก stdout: ใบสรุปผลตามรูปแบบตายตัว
 * ถ้าอ่านบรรทัดใดไม่สำเร็จ (อินพุตหมดหรือชนิดไม่ตรง) พิมพ์ Input error แล้วจบด้วยค่า 1
 */
#include <stdio.h> /* ประกาศ printf และ scanf ให้คอมไพเลอร์รู้จัก */

#define MAX_SCORE 40 /* preprocessor แทนทุกคำว่า MAX_SCORE ด้วย 40 ก่อนคอมไพล์ */

int main(void) {
    char name[32] = "";  /* กล่อง 32 ไบต์: ตัวอักษรได้ 31 ตัว + '\0' ปิดท้าย เริ่มเป็นสตริงว่าง */
    int studentId = 0;   /* จำนวนเต็ม 4 ไบต์ ตั้งค่าเริ่มต้นไว้ ไม่ปล่อยให้ค่าไม่แน่นอน */
    float score = 0.0f;  /* ทศนิยมแบบ IEEE-754 ขนาด 4 ไบต์ */

    /* ขั้น 1: รับข้อมูล (scanf ต้องรู้ "ที่อยู่" ของกล่อง จึงใส่ & หน้าชื่อตัวแปร)
       scanf คืนจำนวนช่องที่อ่านสำเร็จ: ต้องได้ 1 ทุกครั้งก่อนจะใช้ค่าในกล่องนั้น */
    printf("Name: ");
    if (scanf("%31s", name) != 1) { /* ชื่ออาร์เรย์คือที่อยู่อยู่แล้ว และ 31 กันพิมพ์ล้นกล่อง */
        printf("\nInput error: name is missing\n");
        return 1; /* ค่าที่ไม่ใช่ 0 บอกระบบปฏิบัติการว่าโปรแกรมจบเพราะอินพุตผิด */
    }
    printf("Student ID: ");
    if (scanf("%d", &studentId) != 1) { /* เช่นชื่อสองคำ: คำที่สองค้างใน stdin แล้ว %d อ่านไม่ได้ */
        printf("\nInput error: Student ID must be a whole number\n");
        return 1;
    }
    printf("Score (0-%d): ", MAX_SCORE);
    if (scanf("%f", &score) != 1) {
        printf("\nInput error: Score must be a number\n");
        return 1;
    }

    /* ขั้น 2: หัวรายงาน (ขึ้นบรรทัดใหม่ทุกครั้งด้วย \n) */
    printf("\n");
    printf("===== Score Report =====\n");

    /* ขั้น 3: เนื้อรายงาน */
    printf("Name    : %s\n", name);
    printf("ID      : %d\n", studentId);
    printf("Score   : %.2f / %d\n", score, MAX_SCORE);

    /* ขั้น 4: ร้อยละ (float * int / int ได้ float เสมอ จึงไม่ตัดเศษทิ้ง) */
    printf("Percent : %.2f%%\n", score * 100 / MAX_SCORE);

    /* ขั้น 5: อักษรตัวแรกคือเลข ASCII ตัวเดียวกัน แค่พิมพ์ด้วยรหัสรูปแบบต่างกัน */
    printf("Initial : %c = %d = 0x%X\n", name[0], name[0], name[0]);

    /* ขั้น 6: เส้นปิดท้าย */
    printf("========================\n");
    return 0;
}
