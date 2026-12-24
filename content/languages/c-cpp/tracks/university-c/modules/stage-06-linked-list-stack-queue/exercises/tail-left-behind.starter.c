/*
 * ต้องการผลแบบนี้
 *   out 5
 *   out 6
 *   out 7
 */
#include <stdio.h>
#include <stdlib.h>

struct Node {
    int value;
    struct Node *next;
};

struct Queue {
    struct Node *head;
    struct Node *tail;
};

void enqueue(struct Queue *q, int value) {
    struct Node *node = malloc(sizeof(struct Node));
    if (node == NULL) {
        return;
    }
    node->value = value;
    node->next = NULL;
    if (q->tail == NULL) {
        q->head = node;
    } else {
        q->tail->next = node;
    }
    q->tail = node;
}

void dequeue(struct Queue *q) {
    struct Node *node = q->head;
    if (node == NULL) {
        return;
    }
    printf("out %d\n", node->value);
    q->head = node->next;
    /* TODO: ถ้าแถวว่างแล้ว tail ควรชี้ไปไหน */
    free(node);
}

int main(void) {
    struct Queue q = {NULL, NULL};
    enqueue(&q, 5);
    dequeue(&q);
    enqueue(&q, 6);
    enqueue(&q, 7);
    dequeue(&q);
    dequeue(&q);
    return 0;
}
