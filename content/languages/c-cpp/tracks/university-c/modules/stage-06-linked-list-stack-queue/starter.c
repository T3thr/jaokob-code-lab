/*
 * Stage 6 · Linked List, Stack และ Queue · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * คำสั่ง: push N, pop, enq N, deq, find N, show, quit
 * main, newNode, push และ forEach ให้มาแล้ว
 * งานของเธอคือ 5 ฟังก์ชันที่มี TODO
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct Node {
    int value;
    struct Node *next; /* NULL = สุดสาย */
};

struct Queue {
    struct Node *head; /* หยิบออกฝั่งนี้ */
    struct Node *tail; /* ต่อเข้าฝั่งนี้ */
};

struct Node *newNode(int value);
int push(struct Node **top, int value);
int pop(struct Node **top, int *out);
int enqueue(struct Queue *q, int value);
int dequeue(struct Queue *q, int *out);
int findSteps(const struct Node *node, int value, int *steps);
void printNode(int value);
void forEach(const struct Node *node, void (*visit)(int));
int freeAll(struct Node **head);

int main(void) {
    struct Node *stack = NULL;
    struct Queue queue = {NULL, NULL};
    char command[8] = "";
    int value = 0;

    while (scanf("%7s", command) == 1 && strcmp(command, "quit") != 0) {
        if (strcmp(command, "push") == 0 || strcmp(command, "enq") == 0) {
            if (scanf("%d", &value) != 1) {
                printf("%s needs a number\n", command);
                break;
            }
            int ok = command[0] == 'p' ? push(&stack, value)
                                       : enqueue(&queue, value);
            if (!ok) {
                printf("Out of memory\n");
                break;
            }
        } else if (strcmp(command, "pop") == 0) {
            if (pop(&stack, &value)) {
                printf("pop %d\n", value);
            } else {
                printf("Stack is empty\n");
            }
        } else if (strcmp(command, "deq") == 0) {
            if (dequeue(&queue, &value)) {
                printf("deq %d\n", value);
            } else {
                printf("Queue is empty\n");
            }
        } else if (strcmp(command, "find") == 0) {
            int steps = 0;
            if (scanf("%d", &value) != 1) {
                printf("find needs a number\n");
                break;
            }
            int found = findSteps(queue.head, value, &steps);
            printf("%s %d after %d steps\n",
                   found ? "Found" : "No", value, steps);
        } else if (strcmp(command, "show") == 0) {
            printf("Stack:");
            forEach(stack, printNode);
            printf("\nQueue:");
            forEach(queue.head, printNode);
            printf("\n");
        } else {
            printf("Unknown command: %s\n", command);
        }
    }

    int freed = freeAll(&stack) + freeAll(&queue.head);
    queue.tail = NULL;
    printf("Freed %d nodes\n", freed);
    return 0;
}

struct Node *newNode(int value) {
    struct Node *node = malloc(sizeof(struct Node));
    if (node != NULL) {
        node->value = value;
        node->next = NULL;
    }
    return node;
}

/* ตัวอย่าง: เกี่ยวของเดิมก่อน แล้วค่อยย้ายหัวกอง */
int push(struct Node **top, int value) {
    struct Node *node = newNode(value);
    if (node == NULL) {
        return 0;
    }
    node->next = *top;
    *top = node;
    return 1;
}

/* TODO ขั้น 1: กองว่างคืน 0
   ไม่ว่าง: เก็บค่าลง *out ย้าย *top ไปโหนดถัดไป
   แล้ว free โหนดเดิม คืน 1
   ระวัง: ต้องอ่าน next ให้เสร็จก่อน free */
int pop(struct Node **top, int *out) {
    (void)top;
    *out = 0;
    return 0;
}

/* TODO ขั้น 2: ต่อโหนดใหม่ที่ tail แบบ O(1)
   แถวว่าง: โหนดใหม่เป็นทั้ง head และ tail */
int enqueue(struct Queue *q, int value) {
    return push(&q->head, value);
}

/* TODO ขั้น 3: หยิบหัวแถว (ใช้ pop ช่วยได้)
   ถ้าแถวว่างแล้ว tail ต้องเป็น NULL ด้วย */
int dequeue(struct Queue *q, int *out) {
    return pop(&q->head, out);
}

/* TODO ขั้น 4: เดินทีละโหนด บวก *steps ทุกโหนด
   เจอค่าคืน 1 สุดสายแล้วไม่เจอคืน 0 */
int findSteps(const struct Node *node, int value, int *steps) {
    *steps = 0;
    return node != NULL && node->value == value;
}

void printNode(int value) {
    printf(" %d", value);
}

void forEach(const struct Node *node, void (*visit)(int)) {
    for (; node != NULL; node = node->next) {
        visit(node->value);
    }
}

/* TODO ขั้น 5: คืนทุกโหนด แล้วคืนจำนวนที่ free
   ใช้ pop วนจนกองว่าง */
int freeAll(struct Node **head) {
    (void)head;
    return 0;
}
