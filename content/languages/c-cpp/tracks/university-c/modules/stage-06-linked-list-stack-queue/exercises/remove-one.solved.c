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
    node->next = *top;
    *top = node;
    return 1;
}

void removeValue(struct Node **head, int value) {
    struct Node **link = head;
    while (*link != NULL && (*link)->value != value) {
        link = &(*link)->next;
    }
    struct Node *node = *link;
    if (node != NULL) {
        *link = node->next;
        free(node);
    }
}

int main(void) {
    struct Node *list = NULL;
    int target = 0;
    if (scanf("%d", &target) != 1) {
        printf("Input error\n");
        return 1;
    }
    for (int i = 3; i >= 1; i--) {
        push(&list, i);
    }

    removeValue(&list, target);

    while (list != NULL) {
        struct Node *node = list;
        printf("%d ", node->value);
        list = node->next;
        free(node);
    }
    printf("\n");
    return 0;
}
