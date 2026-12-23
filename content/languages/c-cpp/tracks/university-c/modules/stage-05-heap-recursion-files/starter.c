/*
 * Stage 5 · คลังคะแนนที่โตได้ · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * main และ openScores ให้มาแล้ว
 * งานของเธอคือ 4 ฟังก์ชันด้านล่าง
 * ตอนนี้เก็บได้แค่ 2 คะแนน และยังไม่คืนหน่วยความจำ
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define FIRST_CAPACITY 2
#define MAX_SCORES 32

struct Scores {
    int *data;    /* ที่อยู่ของกล่องบน Heap */
    int count;    /* ใช้ไปแล้วกี่ช่อง */
    int capacity; /* มีทั้งหมดกี่ช่อง */
};

int openScores(struct Scores *s);
int growScores(struct Scores *s);
void closeScores(struct Scores *s);
int sumOf(const int *data, int n);
int maxOf(const int *data, int n);

int main(void) {
    struct Scores scores = {NULL, 0, 0};
    int value = 0;
    int status = 0;

    if (!openScores(&scores)) {
        printf("Out of memory\n");
        return 1;
    }

    printf("Scores (-1 to end): \n");
    while (value != -1) {
        if (scanf("%d", &value) != 1) {
            printf("Input error: expected a number or -1\n");
            status = 1;
            break;
        }
        if (value == -1) {
            break;
        }
        if (value < 0 || value > 100) {
            printf("Skip %d\n", value);
            continue;
        }
        if (scores.count == MAX_SCORES) {
            printf("Full at %d\n", MAX_SCORES);
            break;
        }
        if (scores.count == scores.capacity && !growScores(&scores)) {
            printf("Out of memory\n");
            status = 1;
            break;
        }
        scores.data[scores.count] = value;
        scores.count++;
    }

    if (status == 0 && scores.count > 0) {
        int sum = sumOf(scores.data, scores.count);
        printf("Count: %d\n", scores.count);
        printf("Sum: %d\n", sum);
        printf("Max: %d\n", maxOf(scores.data, scores.count));
        printf("Average: %.2f\n", (float)sum / scores.count);
    } else if (status == 0) {
        printf("No scores\n");
    }

    closeScores(&scores);
    printf("Freed: %s\n", scores.data == NULL ? "yes" : "no");
    return status;
}

int openScores(struct Scores *s) {
    s->data = malloc(FIRST_CAPACITY * sizeof(int));
    if (s->data == NULL) {
        return 0;
    }
    s->count = 0;
    s->capacity = FIRST_CAPACITY;
    return 1;
}

/* TODO ขั้น 1: ขยายกล่องเป็น 2 เท่า สำเร็จคืน 1
   1) malloc กล่องใหม่ แล้วตรวจ NULL ก่อน
   2) memcpy ของเดิม (นับเป็นไบต์ ไม่ใช่ช่อง)
   3) free กล่องเก่า แล้วชี้ไปกล่องใหม่
   4) พิมพ์ "Grow 2 -> 4" และแก้ capacity */
int growScores(struct Scores *s) {
    return s->count < s->capacity;
}

/* TODO ขั้น 2: คืนกล่องด้วย free
   แล้วตั้ง data เป็น NULL และตัวเลขเป็น 0 */
void closeScores(struct Scores *s) {
    s->count = 0;
}

/* TODO ขั้น 3: ผลรวม n ช่องแบบ Recursion
   กรณีฐาน n == 0 คืน 0
   นอกนั้น ช่องแรก + sumOf ของที่เหลือ */
int sumOf(const int *data, int n) {
    return n > 0 ? data[0] : 0;
}

/* TODO ขั้น 4: ค่าสูงสุดแบบ Recursion
   กรณีฐาน n == 1 คืนช่องแรก
   นอกนั้น เทียบช่องแรกกับ maxOf ของที่เหลือ */
int maxOf(const int *data, int n) {
    return n > 0 ? data[0] : 0;
}
