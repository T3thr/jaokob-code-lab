import {
  BitFieldDiagram,
  FlowDiagram,
  MemoryLayoutDiagram,
  PinoutWiringDiagram,
  TimingDiagram,
} from "@/components/diagrams";

/** One real use of every diagram a lesson can embed, and of each layout that behaves differently. */
export function DiagramShowcase() {
  return (
    <>
      <MemoryLayoutDiagram
        title="struct ที่มีช่องเติมสองจุด"
        caption="สมาชิกสามตัวใช้จริง 6 ไบต์ แต่ sizeof ตอบ 12 เพราะ int ต้องเริ่มที่ offset ซึ่งหาร 4 ลงตัว"
        cells={[
          { label: "char section", value: "'A'", bytes: 1 },
          { label: "padding", bytes: 3, kind: "padding" },
          { label: "int score", value: "87", bytes: 4, kind: "highlight" },
          { label: "char grade", value: "'B'", bytes: 1 },
          { label: "padding", bytes: 3, kind: "padding" },
        ]}
        note="ถ้าย้าย char สองตัวมาอยู่ติดกัน ขนาดจะเหลือ 8 ไบต์"
      />
      <MemoryLayoutDiagram
        title="ตัวชี้หลังเรียก free(node)"
        caption="free คืนพื้นที่ให้ระบบ แต่ไม่ได้แก้ค่าในตัวชี้ node จึงยังจำที่อยู่เดิม"
        cells={[
          { label: "node", value: "0x3FFB1E40", offset: "0x3FFB2A10", bytes: 4, kind: "pointer" },
          { label: "head", value: "NULL", bytes: 4, kind: "null" },
          { label: "node->data", value: "คืนแล้ว", offset: "0x3FFB1E40", bytes: 4, kind: "freed" },
        ]}
      />
      <BitFieldDiagram
        title="แยก 0xA5 ทีละหลัก"
        caption="บิต 7 กับบิต 0 เปิดทั้งคู่ ค่านี้จึงเป็นเลขคี่ที่มากกว่า 127"
        bits={0xa5}
        highlightBits={[7, 0]}
        groups={[
          { from: 7, to: 4, label: "1010 = A" },
          { from: 3, to: 0, label: "0101 = 5" },
        ]}
        annotations={[
          { label: "ฐานสิบ", value: "128 + 32 + 4 + 1 = 165" },
          { label: "ปิดบิต 7", value: "0xA5 & 0x7F = 0x25" },
        ]}
      />
      <BitFieldDiagram
        title="เฟรม 16 บิตที่แบ่งเป็นสามช่อง"
        bits="0011 0100 0000 1111"
        width={16}
        highlightBits={[13, 12]}
        groups={[
          { from: 15, to: 14, label: "ช่องสำรอง" },
          { from: 13, to: 12, label: "โหมดการทำงาน" },
          { from: 11, to: 0, label: "ค่า 12 บิต = 1039" },
        ]}
      />
      <FlowDiagram
        title="กดปุ่มระหว่างที่ loop() ทำงาน"
        caption="ISR แค่ตั้งธงแล้วรีบกลับ ส่วนงานที่ใช้เวลา ให้ loop() ทำต่อ"
        steps={[
          { id: "loop", label: "loop()", detail: "ทำงานตามปกติ", kind: "start" },
          { id: "isr", label: "onPress()", detail: "pressed = true", kind: "isr" },
          { id: "check", label: "pressed เป็นจริงไหม", kind: "decision" },
          { id: "work", label: "สลับรีเลย์", detail: "แล้วล้างธง pressed" },
          { id: "end", label: "จบรอบ loop()", kind: "end" },
        ]}
        edges={[
          { from: "loop", to: "isr", label: "ปุ่มถูกกด", style: "dashed" },
          { from: "isr", to: "loop", label: "กลับที่เดิม", style: "dashed" },
          { from: "loop", to: "check" },
          { from: "check", to: "work", label: "จริง" },
          { from: "check", to: "end", label: "เท็จ" },
          { from: "work", to: "end" },
        ]}
      />
      <FlowDiagram
        title="จากไฟล์ .c ถึงโปรแกรมที่รันได้"
        direction="horizontal"
        steps={[
          { id: "source", label: "main.c", kind: "start" },
          { id: "object", label: "main.o" },
          { id: "program", label: "a.out", kind: "end" },
        ]}
        edges={[
          { from: "source", to: "object", label: "gcc" },
          { from: "object", to: "program", label: "ld" },
        ]}
      />
      <TimingDiagram
        title="กดปุ่มครั้งเดียว แต่ขาอ่านได้หลายขอบ"
        caption="หน้าสัมผัสเด้งอยู่ราว 10 ms โค้ดจึงรอให้นิ่งครบ 50 ms ก่อนเชื่อค่า"
        total={100}
        signals={[
          {
            name: "BTN1 (GPIO 4, INPUT_PULLUP)",
            levels: [
              { at: 0, high: true, label: "ปล่อย" },
              { at: 30, high: false },
              { at: 33, high: true },
              { at: 36, high: false },
              { at: 38, high: true },
              { at: 40, high: false, label: "กดค้าง" },
            ],
          },
          {
            name: "LED (GPIO 23)",
            levels: [
              { at: 0, high: false, label: "ดับ" },
              { at: 90, high: true, label: "ติด" },
            ],
          },
        ]}
        markers={[
          { at: 30, label: "BTN1 FALLING ครั้งแรก" },
          { at: 90, label: "นิ่งครบ 50 ms" },
        ]}
      />
      <PinoutWiringDiagram
        title="ต่ออุปกรณ์เข้ากับ ESP32"
        caption="ขาของ ESP32 ทำงานที่ 3.3 V และจ่ายกระแสได้น้อย โหลดหนักจึงต้องมีตัวขับคั่น"
        connections={[
          { gpio: "GPIO 23", role: "OUTPUT", component: "LED แดง", detail: "220 Ω · 5.91 mA", caution: "safe" },
          { gpio: "GPIO 4", role: "INPUT_PULLUP", component: "ปุ่มกดลง GND", detail: "Active-Low" },
          { gpio: "GPIO 34", role: "ADC1", component: "POT 10 kΩ", detail: "Input-only ห้ามเกิน 3.3 V", caution: "warn" },
          {
            gpio: "GPIO 26",
            role: "OUTPUT",
            component: "โมดูลรีเลย์",
            detail: "ห้ามต่อคอยล์เข้าขาโดยตรง",
            caution: "danger",
          },
        ]}
      />
    </>
  );
}
