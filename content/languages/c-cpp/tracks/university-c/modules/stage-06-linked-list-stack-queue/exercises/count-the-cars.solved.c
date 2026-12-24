#include <stdio.h>

struct Node {
    int value;
    struct Node *next;
};

int countNodes(const struct Node *node) {
    int count = 0;
    for (; node != NULL; node = node->next) {
        count++;
    }
    return count;
}

int maxValue(const struct Node *node) {
    int max = node->value;
    for (; node != NULL; node = node->next) {
        if (node->value > max) {
            max = node->value;
        }
    }
    return max;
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
