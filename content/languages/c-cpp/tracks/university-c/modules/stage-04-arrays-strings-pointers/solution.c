/*
 * Stage 4 · สมุดคะแนนห้องเรียน: อาร์เรย์ สตริง พอยน์เตอร์ และ struct · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * อินพุตจาก stdin:
 *   บรรทัดแรก: จำนวนนิสิต 1 ถึง MAX_STUDENTS
 *   บรรทัดถัดไป คนละ 1 บรรทัด: ชื่อ คะแนนกลางภาค คะแนนปลายภาค
 * เอาต์พุต: ตารางคะแนน ค่าเฉลี่ยรายวิชา และคนที่ได้คะแนนรวมสูงสุด
 * ตัดชื่อที่ยาวเกิน 7 ตัวอักษรให้พอดีกล่อง โดยยังมี '\0' ปิดท้ายเสมอ
 */
#include <stdio.h>
#include <string.h>

#define MAX_STUDENTS 4
#define NAME_SIZE 8 /* ตัวอักษรได้ 7 ตัว + '\0' */
#define EXAMS 2     /* ช่อง 0 = กลางภาค, ช่อง 1 = ปลายภาค */

struct Student {
    char name[NAME_SIZE]; /* offset 0  ขนาด 8 ไบต์ */
    int score[EXAMS];     /* offset 8  ขนาด 8 ไบต์ */
    int total;            /* offset 16 ขนาด 4 ไบต์ รวมทั้งก้อน 20 ไบต์ */
};

int getScores(int *outMid, int *outFinal);
void setName(struct Student *s, const char *src);
int sumScores(const int *first, int count);
const struct Student *findTop(const struct Student *list, int count);

int main(void) {
    struct Student room[MAX_STUDENTS];
    char typed[32] = "";
    int count = 0;

    memset(room, 0, sizeof(room)); /* ล้างทั้ง 4 แถว 80 ไบต์ ไม่ให้มีค่าไม่แน่นอนค้าง */
    printf("Students (1-%d): ", MAX_STUDENTS);
    if (scanf("%d", &count) != 1 || count < 1 || count > MAX_STUDENTS) {
        printf("\nInput error: need 1 to %d students\n", MAX_STUDENTS);
        return 1; /* หยุดก่อนที่ count จะพาเราเขียนเลยขอบ room */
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

    /* room[i].score[e] คือตาราง 2 มิติ: แถวเป็นนิสิต คอลัมน์เป็นการสอบ */
    for (int e = 0; e < EXAMS; e++) {
        int sum = 0;
        for (int i = 0; i < count; i++) {
            sum += room[i].score[e];
        }
        printf("Average %s: %.2f\n", e == 0 ? "mid" : "final", (float)sum / count);
    }

    const struct Student *top = findTop(room, count);
    printf("Top: %s (%d)\n", top->name, top->total);
    return 0;
}

/* รับที่อยู่ของกล่องผู้เรียก จึงเขียนค่ากลับไปได้มากกว่าหนึ่งค่า (แนวเดียวกับ getData ใน Lab04-4) */
int getScores(int *outMid, int *outFinal) {
    if (outMid == NULL || outFinal == NULL) {
        return 0;
    }
    return scanf("%d %d", outMid, outFinal) == 2; /* outMid เป็นที่อยู่อยู่แล้ว ไม่ต้องมี & */
}

void setName(struct Student *s, const char *src) {
    strncpy(s->name, src, NAME_SIZE - 1); /* คัดลอกไม่เกิน 7 ไบต์ */
    s->name[NAME_SIZE - 1] = '\0';        /* strncpy ไม่ปิดท้ายให้เมื่อชื่อยาวเกิน */
}

/* เดินด้วยพอยน์เตอร์: p + 1 เลื่อนไป sizeof(int) = 4 ไบต์ */
int sumScores(const int *first, int count) {
    int sum = 0;
    for (const int *p = first; p < first + count; p++) {
        sum += *p;
    }
    return sum;
}

/* คืนที่อยู่ของแถวที่ชนะ คะแนนเท่ากันให้คนที่มาก่อน */
const struct Student *findTop(const struct Student *list, int count) {
    const struct Student *best = list;
    for (int i = 1; i < count; i++) {
        if (list[i].total > best->total) {
            best = &list[i];
        }
    }
    return best;
}
