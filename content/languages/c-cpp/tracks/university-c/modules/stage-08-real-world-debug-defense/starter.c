#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "audit.h"

int main(void) {
    char raw_tag[32];
    char safe_tag[TAG_CAP];
    int n = 0;

    if (fgets(raw_tag, sizeof(raw_tag), stdin) == NULL) {
        printf("ERR invalid\n");
        return 0;
    }
    audit_strip_newline(raw_tag);
    if (raw_tag[0] == '\0') {
        printf("ERR invalid\n");
        return 0;
    }
    audit_copy_tag(safe_tag, sizeof(safe_tag), raw_tag);

    if (scanf("%d", &n) != 1 || n <= 0 || n > MAX_SAMPLES) {
        printf("ERR invalid\n");
        return 0;
    }
    int *vals = (int *)malloc((size_t)n * sizeof(int));
    if (vals == NULL) {
        printf("ERR invalid\n");
        return 0;
    }

    int sum = 0;
    /* บั๊ก 1: ลูปเกินขอบไป 1 รอบ (off-by-one) */
    for (int i = 0; i <= n; i++) {
        if (scanf("%d", &vals[i]) != 1 || vals[i] < 0) {
            /* บั๊ก 2: ลืมคืน vals ก่อนออกจากฟังก์ชัน (memory leak) */
            printf("ERR invalid\n");
            return 0;
        }
        int next = 0;
        if (audit_safe_add(sum, vals[i], &next) != 0) {
            printf("ERR overflow\n");
            return 0;
        }
        sum = next;
    }

    int avg = sum / n;
    free(vals);
    vals = NULL;
    printf("TAG=%s sum=%d avg=%d freed=1\n", safe_tag, sum, avg);
    return 0;
}
