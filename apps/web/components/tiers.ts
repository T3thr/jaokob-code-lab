/** The three Mastery Tiers in learner words, shared by the home page and the Studio goal switch. */
export const MASTERY_TIERS = [
  {
    tier: 1,
    label: "พื้นฐาน",
    hintTh: "เขียนโค้ดให้ผ่านชุดตรวจ แล้วอธิบายได้ว่าแต่ละบรรทัดทำอะไร",
  },
  {
    tier: 2,
    label: "ลงลึก",
    hintTh: "รับมือกรณีขอบ (edge case) ได้ และมองออกว่าค่าในหน่วยความจำเปลี่ยนไปอย่างไร",
  },
  {
    tier: 3,
    label: "มืออาชีพ",
    hintTh: "เทียบแนวคิดเดียวกันข้ามภาษา แล้วอธิบายกลับให้เจ้ากบฟังจนผ่านเกณฑ์",
  },
] as const;

export type MasteryTier = (typeof MASTERY_TIERS)[number]["tier"];
