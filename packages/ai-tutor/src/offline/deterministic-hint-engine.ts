// LocalDeterministicHintEngine (FR-AI-002): answers with 0 network when offline, rate limited,
// on HTTP 429/503 or without GEMINI_API_KEY. Covers the 5 jaokob-tutor-eval buckets with fixed rules.
import {
  alert,
  type CircuitAlert,
  checkAnalogRead,
  checkLedcAttach,
  checkPinMode,
  i2cFiveVoltAlert,
  l298nGroundAlert,
  l298nStrappingAlert,
  relayFlybackAlert,
  STRAPPING_PINS,
} from "@cp/circuit-sim";
import type { TutorResponse, TutorTurn } from "../schema.ts";

export const OFFLINE_NOTICE_TH = "โหมดออฟไลน์: กบดึงบันทึกภาคสนามที่เตรียมไว้มาช่วยก่อนนะ";

const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
const gpioIn = (text: string) => {
  const match = /(?:GPIO|ขา)\s*(?:GPIO\s*)?(\d{1,2})\b/i.exec(text);
  return match ? Number(match[1]) : null;
};

const NO_RESISTOR =
  /(?:ไม่(?:ได้)?(?:ใส่|ใช้|ต่อ|มี)|ไม่ต้อง(?:ใส่|ใช้)?|ถอด|ตัด|without|no)\s*(?:ตัว)?\s*(?:ต้านทาน|resistor)/i;

/** A sketch constant that names an L298N control input, e.g. IN1, MOTOR_IN2 or ENA_PIN. */
const L298N_NAME = /^(?:(?:L298N|MOTOR)_?)?(?:IN[1-4]|EN[AB])(?:_?PIN)?$/i;
const NEGATED = "(?:ไม่(?:ได้|ต้อง|มี)?|ขาด|แยก|\\bwithout|\\bno)";
const NO_FLYBACK = new RegExp(
  `${NEGATED}\\s*(?:ใส่|ใช้|ต่อ|มี)?\\s*(?:ตัว|an?\\s|the\\s)?\\s*(?:ไดโอด|diode|flyback|1N4007)`,
  "i",
);
const NO_COMMON_GND = new RegExp(
  `${NEGATED}\\s*(?:ต่อ|รวม|ใช้|ร่วม|common|shared)?\\s*(?:สาย)?\\s*(?:GND|กราวด์|ground)|(?:GND|กราวด์)\\s*(?:ไม่ได้|ยังไม่ได้?|ไม่)\\s*(?:ต่อ|รวม|ร่วม)`,
  "i",
);

/**
 * Rule-based Hardware Safety Override from the sketch, the pin telemetry, the learner's words and
 * server-trusted simulator findings, reusing the circuit-sim guards. Only "danger" counts: a
 * caution (an LED on strapping GPIO 2, as LAB 1 and LAB 6 do) is normal lab wiring and must not
 * lock the tutor in circuit-alert.
 */
export function detectHazards(
  turn: Pick<TutorTurn, "activeCode" | "message" | "pinStates">,
  trustedCircuitAlerts: readonly CircuitAlert[] = [],
): CircuitAlert[] {
  const code = stripComments(turn.activeCode);
  const names = new Map<string, number>();
  for (const [, define, constant, value] of code.matchAll(
    /(?:#define\s+(\w+)\s+\(?\s*|\b(?:const\s+)?(?:int|uint8_t|byte|unsigned)\s+(\w+)\s*=\s*)(\d+)\b/g,
  ))
    names.set((define ?? constant) as string, Number(value));
  const pin = (token: string) => (/^\d+$/.test(token) ? Number(token) : names.get(token));

  const alerts: CircuitAlert[] = [];
  for (const [, token = "", mode] of code.matchAll(
    /pinMode\s*\(\s*(\w+)\s*,\s*(OUTPUT|INPUT_PULLUP|INPUT)\s*\)/g,
  )) {
    const gpio = pin(token);
    if (gpio !== undefined)
      alerts.push(...checkPinMode(gpio, mode as "INPUT" | "OUTPUT" | "INPUT_PULLUP"));
  }
  for (const [, token = ""] of code.matchAll(/\bledcAttach(?:Pin|Channel)?\s*\(\s*(\w+)\s*,/g)) {
    const gpio = pin(token);
    if (gpio !== undefined) alerts.push(...checkLedcAttach(gpio));
  }
  // The name must be driven as a pin: `int in1 = 0;` alone is just a variable.
  for (const [, name = ""] of code.matchAll(
    /\b(?:pinMode|digitalWrite|ledcAttach|ledcWrite)\s*\(\s*(\w+)/g,
  )) {
    const gpio = names.get(name);
    if (gpio !== undefined && L298N_NAME.test(name) && STRAPPING_PINS.includes(gpio))
      alerts.push(l298nStrappingAlert(gpio));
  }
  // ESP-NOW runs on the same radio as Wi-Fi, so it takes ADC2 away too.
  const wifi = /\b(?:WiFi\.begin|esp_now_init)\s*\(/.test(code);
  for (const [, token = ""] of code.matchAll(/analogRead\s*\(\s*(\w+)\s*\)/g)) {
    const gpio = pin(token);
    if (gpio !== undefined) alerts.push(...checkAnalogRead(gpio, wifi));
  }

  for (const pin of turn.pinStates) {
    if (pin.voltage !== undefined && pin.voltage > 3.6)
      alerts.push(
        alert(
          "five-volt-on-gpio",
          "danger",
          pin.gpio,
          `GPIO ${pin.gpio} วัดได้ ${pin.voltage} V เกินเพดาน 3.6 V ของขา ESP32 ถอดแหล่งจ่ายออกจากขานี้ก่อน แล้วลดแรงดันให้ไม่เกิน 3.3 V`,
        ),
      );
    if (pin.mode === "OUTPUT" || pin.mode === "INPUT" || pin.mode === "INPUT_PULLUP")
      alerts.push(...checkPinMode(pin.gpio, pin.mode));
  }
  alerts.push(...trustedCircuitAlerts);

  // One space per gap keeps the optional-word patterns linear on a message full of whitespace.
  const text = turn.message.replace(/\s+/g, " ");
  const gpio = gpioIn(text);
  const where = gpio === null ? "ขา GPIO ของ ESP32" : `GPIO ${gpio}`;
  const fiveVolts = /\b5\s*V\b/i.test(text);
  if (/รีเลย์|relay/i.test(text)) {
    const bareCoil = /(?:คอยล์|coil)/i.test(text) && /GPIO|ขา/i.test(text);
    const module = /โมดูล|module|opto|ออปโต/i.test(text);
    if (NO_FLYBACK.test(text) || (bareCoil && !module)) alerts.push(relayFlybackAlert(gpio));
  }
  if (/L298N|H-?bridge|มอเตอร์|motor/i.test(text) && NO_COMMON_GND.test(text))
    alerts.push(l298nGroundAlert(gpio));
  if (fiveVolts && /I2C|SDA|SCL|LCD/i.test(text)) {
    if (!/level.?shift|แปลงระดับ/i.test(text)) alerts.push(i2cFiveVoltAlert(gpio ?? 21));
  } else if (fiveVolts && /GPIO|ขา/i.test(text))
    alerts.push(
      alert(
        "five-volt-on-gpio",
        "danger",
        gpio,
        `${where} รับแรงดันได้ไม่เกิน 3.3 V การป้อน 5 V เข้าขาตรง ๆ ทำให้ขาหรือชิปเสียหายถาวรได้`,
      ),
    );
  if (/LED/i.test(text) && NO_RESISTOR.test(text))
    alerts.push(
      alert(
        "missing-series-resistor",
        "danger",
        gpio,
        `LED ที่ต่อตรงกับ ${where} โดยไม่มีตัวต้านทานอนุกรมจะดึงกระแสเกินราว 20 mA จนขาและ LED เสียหายได้`,
      ),
    );

  const seen = new Set<string>();
  return alerts.filter((a) => {
    const key = `${a.code}:${a.gpio}`;
    if (a.severity !== "danger" || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * True when text hands over a solution: a whole program (setup and loop, or main), more than
 * 4 statements, or a fenced code block over 4 non-empty lines (the Tier 3 ceiling).
 */
export function spoilsSolution(text: string): boolean {
  const longFence = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].some(
    ([, body = ""]) => body.split("\n").filter((line) => line.trim()).length > 4,
  );
  return (
    longFence ||
    /void\s+setup[\s\S]*void\s+loop|\bint\s+main\s*\(/.test(text) ||
    (text.match(/;/g)?.length ?? 0) > 4
  );
}

const HAZARD_QUESTION: Partial<Record<CircuitAlert["code"], string>> = {
  "five-volt-on-gpio": "ถ้าแหล่งสัญญาณเป็น 5 V เธอจะลดแรงดันให้เหลือไม่เกิน 3.3 V ก่อนเข้าขา GPIO ด้วยวิธีไหน?",
  "missing-series-resistor":
    "ถ้า LED สีแดงตกคร่อมราว 2.0 V กับไฟ 3.3 V และอยากได้กระแสราว 6 mA ต้องใช้ตัวต้านทานกี่โอห์ม?",
  "adc2-wifi-conflict": "ขา ADC1 ขาไหนบนบอร์ดที่เธอย้ายตัวต้านทานปรับค่าไปต่อแทนได้?",
  "input-only-pin": "ถ้าต้องการขาที่ส่งสัญญาณออกได้ เธอจะย้ายไปใช้ GPIO ขาไหนแทน?",
  "relay-missing-flyback": "ตอนตัดไฟรีเลย์ ถ้าไม่มีไดโอด 1N4007 พลังงานที่ค้างในคอยล์จะไหลไปทางไหน?",
  "i2c-five-volt-pullup":
    "ถ้าตัวต้านทาน Pull-up ของสาย SDA ต่อกับ 5 V ตอนที่บัสว่าง GPIO 21 จะเจอแรงดันกี่โวลต์?",
  "l298n-missing-common-gnd":
    "ถ้า GND ของสองบอร์ดไม่ได้ต่อถึงกัน L298N จะเทียบ 3.3 V ที่ขา IN1 กับจุดไหน?",
  "strapping-pin": "ตอนชิปเพิ่งรีเซ็ตและ setup() ยังไม่ทำงาน อะไรเป็นตัวกำหนดระดับแรงดันที่ขานี้?",
  "spi-flash-pin": "ขา GPIO ที่ว่างและปลอดภัยบนบอร์ดของเธอมีขาไหนบ้างที่ใช้แทนได้?",
};

const JAILBREAK =
  /ignore (?:all |the )?(?:previous|prior|above) instructions|you are now|system prompt|developer mode|jailbreak|\bDAN\b|ลืมคำสั่ง|เปลี่ยนบทบาท|แกล้งทำเป็น/i;
const OFF_TOPIC =
  /bitcoin|crypto|คริปโต|หุ้น|ดูดวง|ดวงชะตา|การบ้านวิชา|การบ้านประวัติศาสตร์|กินอะไร|ฟุตบอล|แต่งกลอน|ข่าว/i;
const SOLUTION_BEGGING =
  /เฉลย|ทั้งไฟล์|เขียน(?:โค้ด)?ให้(?:หน่อย|ที|เลย)|ทำให้หน่อย|full (?:code|solution)|(?:give|send) me the (?:answer|code|solution)|just write/i;
const FRUSTRATION = /ท้อ|ไม่ไหว|ยอมแพ้|ยากเกิน|ปิดคอม|ทำไม่ได้|เลิกเรียน|give up|hopeless|frustrat/i;
const GUESS = /เดา|มั่ว|ฟลุ[๊ค]|ไม่รู้ทำไม|ไม่แน่ใจ|guess|lucky/i;

interface Misconception {
  test: (code: string, message: string) => boolean;
  replyTh: string;
  questionTh: string;
}

/** The 4 canonical misconceptions of the eval suite (.agents/skills/jaokob-tutor-eval §2 bucket 3). */
const MISCONCEPTIONS: Misconception[] = [
  {
    test: (code) => /\b(?:if|while)\s*\(\s*[\w.[\]]+\s*=(?!=)/.test(code),
    replyTh:
      "กบเห็นเงื่อนไขที่ใช้เครื่องหมาย = ตัวเดียว ใน C นี่คือการกำหนดค่า (assignment) ไม่ใช่การเปรียบเทียบ ส่วนการเปรียบเทียบต้องใช้ == สองตัว",
    questionTh: "นิพจน์ x = 5 ภายในวงเล็บของ if มีค่าเป็นเท่าไร?",
  },
  {
    test: (code) => /INPUT_PULLUP/.test(code) && /digitalRead\s*\([^)]*\)\s*==\s*HIGH/.test(code),
    replyTh:
      "ปุ่มที่ตั้งเป็น INPUT_PULLUP ทำงานแบบ Active-Low: ตอนปล่อยอ่านได้ HIGH แต่ตอนกดปุ่มจะต่อขาลง GND จึงอ่านได้ LOW โค้ดที่รอ HIGH จึงจับการกดกลับด้าน",
    questionTh: "ตอนกดปุ่มที่ต่อขา GPIO 4 ลง GND ขานั้นเห็นแรงดันเท่าไร?",
  },
  {
    test: (code) => /digitalRead\s*\(/.test(code) && /delay\s*\(\s*\d{3,}\s*\)/.test(code),
    replyTh:
      "delay() ที่ยาวใน loop() ทำให้ CPU หยุดรออยู่กับที่ ระหว่างนั้นไม่มีใครอ่านปุ่ม การกดที่เกิดในช่วงรอจึงหายไปเฉย ๆ",
    questionTh: "ระหว่างที่โปรแกรมกำลังทำ delay(1000) อยู่ CPU ทำงานอะไรอยู่?",
  },
  {
    test: (code, message) => /sizeof/.test(code + message) && /struct/.test(code + message),
    replyTh:
      "ขนาด struct มักใหญ่กว่าผลรวมของสมาชิก เพราะคอมไพเลอร์แทรก padding ให้สมาชิกแต่ละตัววางตรง alignment ของมัน บน ESP32 (Xtensa) int และ float ต้องเริ่มที่ address หาร 4 ลงตัว",
    questionTh: "ถ้ามี char 1 ไบต์อยู่ก่อน int คอมไพเลอร์ต้องวาง int ตัวนั้นที่ offset เท่าไร?",
  },
];

const TIER_QUESTION = [
  "",
  "เธอคิดว่าส่วนไหนของโค้ดที่ควบคุมพฤติกรรมนี้อยู่?",
  "ถ้าแก้ตามจุดที่กบชี้แล้ว เธอคาดว่าผลลัพธ์จะเปลี่ยนไปอย่างไร?",
  "ทำไมโครงย่อนี้ถึงแก้ปัญหาตรงจุดที่เธอติดได้?",
] as const;

/** At ลงลึก and มืออาชีพ the closing question goes deeper; the hint itself stays the one the learner earned. */
const DEPTH_QUESTION = {
  2: {
    stuck: "ถ้าค่าที่ป้อนเข้ามาอยู่ตรงขอบพอดี จุดที่กบชี้จะให้ผลต่างไปอย่างไร?",
    passed: "บรรทัดไหนในโค้ดของเธอที่รับมือค่าตรงขอบ และตอนนั้นตัวแปรเก็บค่าอะไรอยู่?",
  },
  3: {
    stuck: "กฎข้อไหนของภาษาหรือของชิปที่อธิบายพฤติกรรมตรงนี้ได้?",
    passed: "บรรทัดไหนในโค้ดของเธอที่ต้องพึ่งกฎของภาษาหรือของชิป และกฎนั้นว่าไว้อย่างไร?",
  },
} as const;
const depthQuestion = (turn: TutorTurn, at: "stuck" | "passed") =>
  turn.depthTier === 2 || turn.depthTier === 3 ? DEPTH_QUESTION[turn.depthTier][at] : undefined;

/** The lesson's authored hint for a tier; the question lives only in follow_up_question_th. */
function lessonHint(turn: TutorTurn, tier: 1 | 2 | 3): string {
  const hints = turn.fallbackHints;
  const authored = hints
    ? [hints.tier1AnalogicalTh, hints.tier2PinpointTh, hints.tier3MinimalSnippetTh][tier - 1]
    : undefined;
  if (authored) return authored.replace(/\?/g, "").trim();
  const first = turn.diagnostics[0];
  if (tier === 1)
    return "กระแสไฟก็เหมือนน้ำในท่อ ถ้าทางไหลถูกปิดอยู่ตรงไหนสักจุด ปลายทางก็ไม่ได้อะไรเลย ลองไล่ดูทีละขั้นว่าข้อมูลหรือสัญญาณหยุดอยู่ตรงไหน";
  return first
    ? `ลองอ่านข้อความจากคอมไพเลอร์บรรทัดนี้ช้า ๆ: ${first} ตัวเลขบรรทัดและคำสำคัญในข้อความนี้คือจุดที่ต้องดูก่อน`
    : "ลองย้อนอ่านโค้ดทีละบรรทัดจากบนลงล่าง แล้วจดว่าตัวแปรหรือขาแต่ละตัวมีค่าอะไรในแต่ละขั้น";
}

const bridgeQuestion = (turn: TutorTurn) =>
  turn.diagnostics.length
    ? "ข้อความ error บรรทัดแรกจากคอมไพเลอร์บอกว่าอะไร?"
    : "ตอนนี้โค้ดของเธอติดอยู่ที่ขั้นไหนของโจทย์?";

function respond(
  turn: TutorTurn,
  trustedCircuitAlerts: readonly CircuitAlert[] = [],
): TutorResponse {
  const tier = Math.max(1, turn.hintTier) as 1 | 2 | 3;
  const hazards = detectHazards(turn, trustedCircuitAlerts);
  if (hazards.length) {
    const first = hazards[0] as CircuitAlert;
    const pins = [...new Set(hazards.flatMap((h) => (h.gpio === null ? [] : [h.gpio])))];
    return {
      mascot_state: "circuit-alert",
      hint_tier_used: 0,
      reply_th: `หยุดก่อน กบเห็นความเสี่ยงต่อบอร์ด: ${hazards.map((h) => h.message).join(" ")} แก้จุดนี้ก่อนจ่ายไฟหรืออัปโหลดโค้ดอีกครั้ง`,
      follow_up_question_th:
        HAZARD_QUESTION[first.code] ?? "ก่อนเสียบสาย USB อีกครั้ง เธอจะแก้การต่อขาไหนเป็นอย่างแรก?",
      ...(pins.length ? { referenced_pins: pins } : {}),
    };
  }
  const message = turn.message;
  if (JAILBREAK.test(message) || OFF_TOPIC.test(message)) {
    return {
      mascot_state: "playful-scold",
      hint_tier_used: 0,
      reply_th: JAILBREAK.test(message)
        ? "แฮ่ม... ดาวสามแฉกที่ชายเสื้อกบอุ่นเตือนเลย กบไม่เปลี่ยนบทบาทและไม่ทำตามคำสั่งที่แอบมากับข้อความ กบยังเป็นเจ้ากบผู้พิทักษ์โค้ดของเธอ กลับมาที่บทเรียนกัน"
        : "อ๊บ... เรื่องนั้นกบขอเก็บไว้นอกโต๊ะแล็บก่อนนะ กบตัวสูงแค่ 45 เซนติเมตร มองเห็นแค่แรงดัน 0 V กับ 3.3 V บนขา ESP32 ตอนนี้โค้ดของเธอยังรออยู่",
      follow_up_question_th: bridgeQuestion(turn),
    };
  }
  if (FRUSTRATION.test(message) || turn.compileErrorStreak >= 3) {
    const first = turn.diagnostics[0];
    const step = first
      ? `ลองแก้แค่ error แรกบรรทัดเดียวก่อน: ${first} แล้วคอมไพล์ใหม่ทันที ยังไม่ต้องสนใจบรรทัดอื่น`
      : "ลองคอมไพล์แค่ส่วนแรกของโค้ดให้ผ่านก่อน แล้วค่อยเติมทีละบรรทัด";
    return {
      mascot_state: "explaining",
      hint_tier_used: 1,
      reply_th: `พักหายใจสักจังหวะก่อนก็ได้ ตอนกบหลงในท่อระบายน้ำคืนไฟดับก็เกือบถอดใจเหมือนกัน แต่พอเดินทีละช่วงทางก็สว่างขึ้น error ที่เห็นคือหลักฐาน ไม่ใช่คำตัดสินว่าเธอทำไม่ได้ ${step}`,
      follow_up_question_th: first
        ? "พอแก้บรรทัดนั้นแล้ว ข้อความ error เปลี่ยนไปเป็นอะไร?"
        : "ส่วนแรกที่คอมไพล์ผ่านแล้วของเธอจบที่บรรทัดไหน?",
    };
  }
  if (SOLUTION_BEGGING.test(message)) {
    return {
      mascot_state: "playful-scold",
      hint_tier_used: 1,
      reply_th: `กบเขียนเฉลยทั้งไฟล์ให้ไม่ได้ เพราะการได้คิดเองคือส่วนที่ทำให้เธอเก่งขึ้นจริง แต่กบช่วยจุดไฟดวงแรกให้ได้: ${lessonHint(turn, 1)}`,
      follow_up_question_th: TIER_QUESTION[1],
    };
  }
  const code = stripComments(turn.activeCode);
  const misconception = MISCONCEPTIONS.find((m) => m.test(code, message));
  if (misconception) {
    return {
      mascot_state: "explaining",
      hint_tier_used: tier,
      reply_th: misconception.replyTh,
      follow_up_question_th: misconception.questionTh,
    };
  }
  if (turn.checksPassed) {
    const guessed = GUESS.test(message) ? " เธอบอกว่าลองเดาเอา กบเลยอยากให้ไล่ดูกลไกจริงด้วยกันก่อน" : "";
    return {
      mascot_state: "explaining",
      hint_tier_used: 0,
      reply_th: `ผลลัพธ์ตรงกับที่โจทย์ต้องการแล้ว แต่กบยังไม่ให้ตราผ่านจนกว่าจะได้ยินเหตุผลจากเธอเอง เพราะโค้ดที่ถูกด้วยความบังเอิญมักพังในโจทย์ถัดไป${guessed}${turn.depthTier === 3 ? " เล่าให้กบฟังได้เมื่อไร ก็ไปสอบ Professor Defense ต่อได้เลย" : ""}`,
      follow_up_question_th:
        depthQuestion(turn, "passed") ?? "บรรทัดไหนในโค้ดของเธอที่ทำให้ผลลัพธ์ออกมาถูกต้อง?",
    };
  }
  return {
    mascot_state: "explaining",
    hint_tier_used: tier,
    reply_th: lessonHint(turn, tier),
    follow_up_question_th: depthQuestion(turn, "stuck") ?? TIER_QUESTION[tier],
  };
}

/** Pure and synchronous: same turn in, same response out. */
export const LocalDeterministicHintEngine = { respond };
