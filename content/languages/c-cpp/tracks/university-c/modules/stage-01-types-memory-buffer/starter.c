/*
 * Stage 1 · แผนที่หน่วยความจำ + ใบเสร็จร้านอาหาร · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * โค้ดนี้รันได้ แต่มีกับดัก stdin ซ่อนอยู่ 1 จุด และยังเขียนไม่ครบ
 * เปิด stdin Buffer Visualizer ดูคิวตัวอักษรระหว่างรัน แล้วตามหาจุดที่ผิด
 */
#include <stdio.h>
#include <stdbool.h>

#define VAT_RATE 0.07f
#define MAX_QUANTITY 100
#define MAX_UNIT_PRICE 10000.0f

typedef struct struct_message {
    char a[32];
    int b;
    float c;
    bool d;
} struct_message;

int main(void) {
    struct_message packet;
    int quantity = 0;
    float unitPrice = 0.0f;
    char table = '?';

    /* ส่วน A: แผนที่หน่วยความจำ */
    printf("== Memory map ==\n");
    printf("char  : %zu byte\n", sizeof(char));
    printf("int   : %zu bytes\n", sizeof(int));
    /* TODO A1: พิมพ์ขนาด float และ double ในรูปแบบเดียวกัน */
    /* TODO A2: คำนวณ fieldSum = ผลรวม sizeof ของ packet.a, packet.b, packet.c, packet.d
                แล้วพิมพ์ "struct_message: fields 41 + padding 3 = 44 bytes"
                โดยให้ทุกตัวเลขมาจาก sizeof ห้ามพิมพ์ตัวเลขตายตัว             */

    /* ส่วน B: รับข้อมูลใบเสร็จ (ให้มาแล้ว: อ่าน → ตรวจว่าอ่านสำเร็จ → ตรวจช่วง) */
    printf("Quantity: ");
    if (scanf("%d", &quantity) != 1) {
        printf("\nInput error: quantity must be a whole number\n");
        return 1;
    }
    if (quantity < 1 || quantity > MAX_QUANTITY) {
        printf("\nQuantity must be 1-%d\n", MAX_QUANTITY);
        return 1;
    }
    printf("Unit price: ");
    if (scanf("%f", &unitPrice) != 1) {
        printf("\nInput error: unit price must be a number\n");
        return 1;
    }
    if (!(unitPrice > 0.0f && unitPrice <= MAX_UNIT_PRICE)) {
        printf("\nUnit price must be above 0 and at most %.2f\n", MAX_UNIT_PRICE);
        return 1;
    }
    printf("Table: ");
    if (scanf("%c", &table) != 1) { /* กับดัก: scanf คืน 1 แต่บรรทัดนี้อ่านได้ตัวอักษรอะไรกันแน่? */
        printf("\nInput error: table is missing\n");
        return 1;
    }

    float subtotal = quantity * unitPrice;

    printf("\n== Receipt: table %c ==\n", table);
    printf("Subtotal : %.2f\n", subtotal);
    /* TODO B1: คำนวณ vat = subtotal * VAT_RATE และ total = subtotal + vat (เป็น float)
       TODO B2: totalSatang = (int)(total * 100.0f + 0.5f)
       TODO B3: พิมพ์ "VAT 7%   : ...", "Total    : ...", "Satang   : ..." ตามเฉลยรูปแบบ */
    return 0;
}
