/*
 * Stage 5 · คลังคะแนนที่โตได้: Heap และ Recursion · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * อินพุตจาก stdin: คะแนน 0 ถึง 100 กี่จำนวนก็ได้ (ไม่เกิน MAX_SCORES) ปิดท้ายด้วย -1
 * เอาต์พุต: รายงานทุกครั้งที่กล่องบน Heap ขยาย แล้วสรุปจำนวน ผลรวม ค่าสูงสุด และค่าเฉลี่ย
 * ทุกทางออกของโปรแกรมต้องคืนหน่วยความจำด้วย free() ครบ
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define FIRST_CAPACITY 2
#define MAX_SCORES 32 /* จำกัดทั้งขนาด Heap และความลึกของ Recursion */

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

    closeScores(&scores); /* ทุกเส้นทางมาจบที่นี่ จึงไม่มีทางรั่ว */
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

/* จองกล่องใหม่ใหญ่เป็นสองเท่า ย้ายของ แล้วคืนกล่องเก่า
   ถ้าจองไม่สำเร็จ กล่องเดิมยังอยู่ครบและผู้เรียกยังคืนได้ */
int growScores(struct Scores *s) {
    int newCapacity = s->capacity * 2;
    int *bigger = malloc(newCapacity * sizeof(int));
    if (bigger == NULL) {
        return 0;
    }
    memcpy(bigger, s->data, s->count * sizeof(int)); /* จำนวนไบต์ ไม่ใช่จำนวนช่อง */
    free(s->data);
    s->data = bigger;
    printf("Grow %d -> %d\n", s->capacity, newCapacity);
    s->capacity = newCapacity;
    return 1;
}

void closeScores(struct Scores *s) {
    free(s->data);  /* free(NULL) ไม่ทำอะไร จึงเรียกซ้ำได้ */
    s->data = NULL; /* ไม่เหลือ Dangling Pointer ใน struct */
    s->count = 0;
    s->capacity = 0;
}

/* ผลรวมของ n ช่อง = ช่องแรก + ผลรวมของที่เหลือ */
int sumOf(const int *data, int n) {
    if (n == 0) { /* กรณีฐาน: ไม่มีอะไรให้รวม */
        return 0;
    }
    return data[0] + sumOf(data + 1, n - 1);
}

/* ต้องมีอย่างน้อย 1 ช่อง (main ตรวจ count > 0 แล้ว) */
int maxOf(const int *data, int n) {
    if (n == 1) { /* กรณีฐาน: ช่องเดียวคือค่าสูงสุดของตัวเอง */
        return data[0];
    }
    int restMax = maxOf(data + 1, n - 1);
    return data[0] > restMax ? data[0] : restMax;
}
