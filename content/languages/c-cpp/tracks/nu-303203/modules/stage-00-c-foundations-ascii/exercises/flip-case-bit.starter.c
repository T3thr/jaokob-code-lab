/*
 * สลับตัวพิมพ์ใหญ่กับเล็กด้วยตัวดำเนินการระดับบิตตัวเดียว
 *   S  →  s        q  →  Q
 * ห้ามใช้ if และห้ามบวกหรือลบ 32
 */
#include <stdio.h>

int main(void) {
    int code = getchar();
    int flipped = code;      /* TODO: แก้บรรทัดนี้บรรทัดเดียว */
    printf("%c -> %c\n", code, flipped);
    return 0;
}
