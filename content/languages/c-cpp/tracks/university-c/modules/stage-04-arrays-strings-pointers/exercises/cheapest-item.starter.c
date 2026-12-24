/*
 * ป้อน 3 pen 15 ruler 10 eraser 12 ต้องได้
 *   Cheapest: ruler (10)
 */
#include <stdio.h>

#define MAX_ITEMS 5

struct Item {
    char name[16];
    int price;
};

const struct Item *cheapest(const struct Item *list, int count);

int main(void) {
    struct Item shelf[MAX_ITEMS] = {{"", 0}};
    int count = 0;
    if (scanf("%d", &count) != 1 || count < 1 || count > MAX_ITEMS) {
        printf("Need 1 to %d items\n", MAX_ITEMS);
        return 1;
    }
    for (int i = 0; i < count; i++) {
        if (scanf("%15s %d", shelf[i].name, &shelf[i].price) != 2) {
            printf("Input error\n");
            return 1;
        }
    }

    const struct Item *best = cheapest(shelf, count);
    printf("Cheapest: %s (%d)\n", best->name, best->price);
    return 0;
}

/* TODO: ตอนนี้ตอบชิ้นแรกเสมอ
   เดินดูทุกชิ้นแล้วเลื่อน best เมื่อเจอที่ถูกกว่า */
const struct Item *cheapest(const struct Item *list, int count) {
    const struct Item *best = count > 0 ? list : NULL;
    return best;
}
