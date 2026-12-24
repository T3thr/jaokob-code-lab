#include <stdio.h>
#include <stdlib.h>

struct Node {
    int value;
    struct Node *next;
};

int freeAll(struct Node **head) {
    int count = 0;
    while (*head != NULL) {
        struct Node *node = *head;
        *head = node->next;
        free(node);
        count++;
    }
    return count;
}

int main(void) {
    struct Node *list = NULL;
    int size = 0;
    if (scanf("%d", &size) != 1 || size < 0 || size > 50) {
        printf("Need 0 to 50\n");
        return 1;
    }
    for (int i = 0; i < size; i++) {
        struct Node *node = malloc(sizeof(struct Node));
        if (node == NULL) {
            break;
        }
        node->value = i;
        node->next = list;
        list = node;
    }
    printf("Freed %d nodes\n", freeAll(&list));
    return 0;
}
