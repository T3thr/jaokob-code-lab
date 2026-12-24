/*
 * ต้องการผลแบบนี้
 *   4 nodes, max 42
 *   0 nodes
 */
#include <stdio.h>

struct Node {
    int value;
    struct Node *next;
};

/* TODO 1: เดินจนสุดสายแล้วคืนจำนวนโหนด */
int countNodes(const struct Node *node) {
    return node != NULL;
}

/* TODO 2: มีอย่างน้อย 1 โหนดเสมอ เริ่มจากค่าแรก */
int maxValue(const struct Node *node) {
    return node->value;
}

int main(void) {
    struct Node d = {7, NULL};
    struct Node c = {42, &d};
    struct Node b = {-3, &c};
    struct Node a = {15, &b};

    printf("%d nodes, max %d\n", countNodes(&a), maxValue(&a));
    printf("%d nodes\n", countNodes(NULL));
    return 0;
}
