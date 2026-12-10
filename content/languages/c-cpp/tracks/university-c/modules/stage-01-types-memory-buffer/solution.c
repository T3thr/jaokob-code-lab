/*
 * Stage 1 · แผนที่หน่วยความจำ + ใบเสร็จร้านอาหาร · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * ส่วน A: พิสูจน์ขนาดชนิดข้อมูลด้วย sizeof และ padding ของ struct_message (LAB 5)
 * ส่วน B: อ่าน stdin 3 บรรทัด (จำนวนจาน, ราคาต่อจาน, โต๊ะ) แล้วออกใบเสร็จรวม VAT 7%
 *         ตรวจทั้ง "อ่านสำเร็จไหม" และ "อยู่ในช่วงไหม" ก่อนคำนวณ เพื่อให้ cast เป็น int ไม่มีวันเกินช่วง
 */
#include <stdio.h>
#include <stdbool.h> /* ภาษา C11 ต้องใช้ไฟล์นี้จึงจะมีชนิด bool */

#define VAT_RATE 0.07f /* ตัว f ท้ายเลขทำให้ค่าคงที่นี้เป็น float ไม่ใช่ double */
#define MAX_QUANTITY 100 /* เพดานจำนวนจานต่อใบเสร็จ */
#define MAX_UNIT_PRICE 10000.0f /* เพดานราคาต่อจาน (บาท): ยอดสูงสุด 100 × 10000 × 1.07 = 107,000,000 สตางค์ ยังต่ำกว่าเพดาน int */

typedef struct struct_message { /* แพ็กเก็ต ESP-NOW จาก LAB 5 */
    char a[32];
    int b;
    float c;
    bool d;
} struct_message;

int main(void) {
    struct_message packet; /* ใช้วัดขนาดเท่านั้น sizeof ไม่อ่านค่าในกล่อง */
    int quantity = 0;      /* ทุกกล่องที่ scanf จะเขียนต้องมีค่าเริ่มต้น เผื่อ scanf อ่านไม่สำเร็จ */
    float unitPrice = 0.0f;
    char table = '?';

    /* ส่วน A: แผนที่หน่วยความจำ (sizeof คืนค่าชนิด size_t จึงพิมพ์ด้วย %zu) */
    size_t fieldSum = sizeof(packet.a) + sizeof(packet.b) + sizeof(packet.c) + sizeof(packet.d);
    printf("== Memory map ==\n");
    printf("char  : %zu byte\n", sizeof(char));
    printf("int   : %zu bytes\n", sizeof(int));
    printf("float : %zu bytes\n", sizeof(float));
    printf("double: %zu bytes\n", sizeof(double));
    printf("struct_message: fields %zu + padding %zu = %zu bytes\n",
           fieldSum, sizeof(struct_message) - fieldSum, sizeof(struct_message));

    /* ส่วน B: รับข้อมูลใบเสร็จ (อ่าน → ตรวจว่าอ่านสำเร็จ → ตรวจช่วง แล้วจึงใช้ค่า) */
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
    if (!(unitPrice > 0.0f && unitPrice <= MAX_UNIT_PRICE)) { /* เขียนแบบปฏิเสธช่วงที่ถูก จึงจับ NaN ได้ด้วย */
        printf("\nUnit price must be above 0 and at most %.2f\n", MAX_UNIT_PRICE);
        return 1;
    }
    printf("Table: ");
    if (scanf(" %c", &table) != 1) { /* ช่องว่างหน้า %c สั่งให้ข้าม '\n' และช่องว่างที่ค้างใน stdin */
        printf("\nInput error: table is missing\n");
        return 1;
    }

    float subtotal = quantity * unitPrice;          /* int * float → float */
    float vat = subtotal * VAT_RATE;                /* float * float → float */
    float total = subtotal + vat;
    int totalSatang = (int)(total * 100.0f + 0.5f); /* ปัดเป็นสตางค์ แล้ว cast ตัดเศษทิ้ง (ช่วงถูกจำกัดไว้แล้วข้างบน) */

    printf("\n== Receipt: table %c ==\n", table);
    printf("Subtotal : %.2f\n", subtotal);
    printf("VAT 7%%   : %.2f\n", vat);
    printf("Total    : %.2f\n", total);
    printf("Satang   : %d\n", totalSatang);
    return 0;
}
