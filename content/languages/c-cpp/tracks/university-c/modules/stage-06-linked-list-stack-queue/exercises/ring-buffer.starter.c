/*
 * ป้อน 1 2 3 4 0 5 0 ต้องได้
 *   full
 *   out 1
 *   out 2
 *   left 2
 */
#include <stdio.h>

#define SIZE 3

struct Ring {
    int slot[SIZE];
    int head;
    int count;
};

int put(struct Ring *r, int value) {
    /* TODO 1: เต็มเมื่อ count เท่ากับ SIZE */
    /* TODO 2: ช่องท้ายแถวต้องวนด้วย % SIZE */
    if (r->head + r->count >= SIZE) {
        return 0;
    }
    r->slot[r->head + r->count] = value;
    r->count++;
    return 1;
}

int take(struct Ring *r, int *out) {
    if (r->count == 0) {
        return 0;
    }
    *out = r->slot[r->head];
    r->head = (r->head + 1) % SIZE;
    r->count--;
    return 1;
}

int main(void) {
    struct Ring ring = {{0}, 0, 0};
    int value = 0;
    while (scanf("%d", &value) == 1) {
        if (value != 0) {
            if (!put(&ring, value)) {
                printf("full\n");
            }
        } else if (take(&ring, &value)) {
            printf("out %d\n", value);
        } else {
            printf("empty\n");
        }
    }
    printf("left %d\n", ring.count);
    return 0;
}
