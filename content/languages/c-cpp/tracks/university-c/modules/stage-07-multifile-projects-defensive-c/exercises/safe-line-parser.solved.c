#include <stdio.h>
#include <string.h>

#define MAX_VAL 1000

int parse_uint(const char *s, int *out) {
    if (s == NULL || out == NULL || s[0] == '\0') {
        return -1;
    }
    int acc = 0;
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] < '0' || s[i] > '9') {
            return -1;
        }
        int digit = s[i] - '0';
        if (acc > (MAX_VAL - digit) / 10) {
            return -1;
        }
        acc = acc * 10 + digit;
    }
    *out = acc;
    return 0;
}

int main(void) {
    char buf[32];
    if (fgets(buf, sizeof(buf), stdin) == NULL) {
        printf("INVALID\n");
        return 0;
    }
    int len = (int)strlen(buf);
    while (len > 0 && (buf[len - 1] == '\n' || buf[len - 1] == '\r')) {
        buf[len - 1] = '\0';
        len--;
    }
    int value = 0;
    if (parse_uint(buf, &value) == 0) {
        printf("VAL %d\n", value);
    } else {
        printf("INVALID\n");
    }
    return 0;
}
