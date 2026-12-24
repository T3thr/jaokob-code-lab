/*
 * ป้อน 1 2 3 ต้องได้
 *   3 2 1
 */
#include <stdio.h>
#include <stdlib.h>

struct Node {
    int value;
    struct Node *next;
};

int push(struct Node **top, int value) {
    struct Node *node = malloc(sizeof(struct Node));
    if (node == NULL) {
        return 0;
    }
    node->value = value;
    node->next = NULL;
    *top = node;         /* TODO: ย้ายหัวกองเร็วไปหรือเปล่า */
    return 1;
}

int main(void) {
    struct Node *stack = NULL;
    int value = 0;
    while (scanf("%d", &value) == 1 && push(&stack, value)) {
    }

    while (stack != NULL) {
        struct Node *node = stack;
        printf("%d ", node->value);
        stack = node->next;
        free(node);
    }
    printf("\n");
    return 0;
}
