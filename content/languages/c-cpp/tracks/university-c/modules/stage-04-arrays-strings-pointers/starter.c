/*
 * Stage 4 · สมุดคะแนนห้องเรียน · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * main ให้มาครบแล้ว งานของเธอคือ 4 ฟังก์ชันด้านล่าง
 * กดรันได้ทันที แต่ผลยังไม่ผ่านการตรวจ
 */
#include <stdio.h>
#include <string.h>

#define MAX_STUDENTS 4
#define NAME_SIZE 8 /* ตัวอักษรได้ 7 ตัว + '\0' */
#define EXAMS 2     /* ช่อง 0 = กลางภาค, ช่อง 1 = ปลายภาค */

struct Student {
    char name[NAME_SIZE];
    int score[EXAMS];
    int total;
};

int getScores(int *outMid, int *outFinal);
void setName(struct Student *s, const char *src);
int sumScores(const int *first, int count);
const struct Student *findTop(const struct Student *list, int count);

int main(void) {
    struct Student room[MAX_STUDENTS];
    char typed[32] = "";
    int count = 0;

    memset(room, 0, sizeof(room));
    printf("Students (1-%d): ", MAX_STUDENTS);
    if (scanf("%d", &count) != 1 || count < 1 || count > MAX_STUDENTS) {
        printf("\nInput error: need 1 to %d students\n", MAX_STUDENTS);
        return 1;
    }

    for (int i = 0; i < count; i++) {
        printf("Name Mid Final: ");
        if (scanf("%31s", typed) != 1 ||
            getScores(&room[i].score[0], &room[i].score[1]) == 0) {
            printf("\nInput error: row %d is incomplete\n", i + 1);
            return 1;
        }
        setName(&room[i], typed);
        room[i].total = sumScores(room[i].score, EXAMS);
    }

    printf("\nNo Name    Mid Fin Total\n");
    for (int i = 0; i < count; i++) {
        printf("%-2d %-7s %3d %3d %5d\n", i + 1, room[i].name,
               room[i].score[0], room[i].score[1], room[i].total);
    }

    for (int e = 0; e < EXAMS; e++) {
        int sum = 0;
        for (int i = 0; i < count; i++) {
            sum += room[i].score[e];
        }
        printf("Average %s: %.2f\n",
               e == 0 ? "mid" : "final", (float)sum / count);
    }

    const struct Student *top = findTop(room, count);
    printf("Top: %s (%d)\n", top->name, top->total);
    return 0;
}

/* TODO ขั้น 1: คืน 1 เมื่ออ่านได้ครบ 2 ค่า ไม่ครบคืน 0
   กับดัก: ตอนนี้อ่านลงสำเนา กล่องของ main ไม่เปลี่ยน
   ต้องเขียนลงที่อยู่ outMid และ outFinal โดยตรง */
int getScores(int *outMid, int *outFinal) {
    int mid = *outMid;
    int final = *outFinal;
    return scanf("%d %d", &mid, &final) == 2;
}

/* TODO ขั้น 2: คัดลอก src ลง s->name ไม่เกิน 7 ไบต์
   แล้วปิดท้ายด้วย '\0' เองเสมอ
   ตอนนี้เก็บได้แค่ตัวอักษรแรก */
void setName(struct Student *s, const char *src) {
    s->name[0] = src[0];
    s->name[1] = '\0';
}

/* TODO ขั้น 3: เดินด้วยพอยน์เตอร์ตั้งแต่ first
   จนถึงก่อน first + count แล้วบวกค่าที่ชี้อยู่ */
int sumScores(const int *first, int count) {
    return count > 0 ? *first : 0;
}

/* TODO ขั้น 4: คืนที่อยู่ของแถวที่ total มากที่สุด
   คะแนนเท่ากันให้คนที่มาก่อน */
const struct Student *findTop(const struct Student *list, int count) {
    return count > 0 ? list : NULL;
}
