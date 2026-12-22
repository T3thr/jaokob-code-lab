// Electrical Safety Guard (ADR-003 §2.1, hardware map §3.4): every finding is a structured circuit-alert event.

export type CircuitAlertCode =
  | "spi-flash-pin"
  | "strapping-pin"
  | "input-only-pin"
  | "five-volt-on-gpio"
  | "adc2-wifi-conflict"
  | "over-current"
  | "missing-series-resistor"
  | "invalid-resistance"
  | "floating-input"
  | "relay-missing-flyback"
  | "i2c-five-volt-pullup"
  | "l298n-missing-common-gnd";

export interface CircuitAlert {
  type: "circuit-alert";
  code: CircuitAlertCode;
  /** danger: can damage the board or never works; caution: works but has a known trap. */
  severity: "danger" | "caution";
  gpio: number | null;
  partId?: string;
  /** Learner-facing Thai text for the alert banner and JaoKob. */
  message: string;
}

export const SPI_FLASH_PINS: readonly number[] = [6, 7, 8, 9, 10, 11];
export const STRAPPING_PINS: readonly number[] = [0, 2, 12, 15];
export const INPUT_ONLY_PINS: readonly number[] = [34, 35, 36, 37, 38, 39];
export const ADC2_PINS: readonly number[] = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27];
export const MAX_GPIO_CURRENT_MA = 20;

export const alert = (
  code: CircuitAlertCode,
  severity: CircuitAlert["severity"],
  gpio: number | null,
  message: string,
  partId?: string,
): CircuitAlert => ({
  type: "circuit-alert",
  code,
  severity,
  gpio,
  message,
  ...(partId ? { partId } : {}),
});

/**
 * The mode the silicon actually takes for a request: SPI flash pins never latch anything (null) and
 * input-only GPIO 34–39 stay a plain INPUT, with no output driver and no pull-up.
 */
export function siliconMode(
  gpio: number,
  mode: "INPUT" | "OUTPUT" | "INPUT_PULLUP",
): "INPUT" | "OUTPUT" | "INPUT_PULLUP" | null {
  if (SPI_FLASH_PINS.includes(gpio)) return null;
  return INPUT_ONLY_PINS.includes(gpio) ? "INPUT" : mode;
}

/** Checks a pinMode() against the ESP32 pin restrictions. */
export function checkPinMode(
  gpio: number,
  mode: "INPUT" | "OUTPUT" | "INPUT_PULLUP",
): CircuitAlert[] {
  if (SPI_FLASH_PINS.includes(gpio)) {
    return [
      alert(
        "spi-flash-pin",
        "danger",
        gpio,
        `GPIO ${gpio} ต่อกับชิป SPI Flash ภายในโมดูล ห้ามนำมาใช้งาน บอร์ดจะค้างหรือรีเซ็ตวนซ้ำ`,
      ),
    ];
  }
  const alerts: CircuitAlert[] = [];
  if (INPUT_ONLY_PINS.includes(gpio) && mode !== "INPUT") {
    alerts.push(
      alert(
        "input-only-pin",
        "danger",
        gpio,
        `GPIO ${gpio} รับสัญญาณเข้าได้อย่างเดียวและไม่มีตัวต้านทาน Pull-up ภายใน จึงตั้งเป็น ${mode} ไม่ได้`,
      ),
    );
  }
  if (STRAPPING_PINS.includes(gpio)) {
    alerts.push(
      alert(
        "strapping-pin",
        "caution",
        gpio,
        `GPIO ${gpio} เป็นขา Strapping ที่ชิปอ่านค่าตอนบูต อย่าต่อวงจรที่ดึงขานี้ค้างไว้ระหว่างรีเซ็ตหรือแฟลช`,
      ),
    );
  }
  return alerts;
}

/** analogRead() on ADC2 fails while the Wi-Fi radio owns that converter. */
export function checkAnalogRead(gpio: number, wifiActive: boolean): CircuitAlert[] {
  if (!wifiActive || !ADC2_PINS.includes(gpio)) return [];
  return [
    alert(
      "adc2-wifi-conflict",
      "danger",
      gpio,
      `analogRead() บน GPIO ${gpio} (ADC2) ใช้ไม่ได้ขณะเปิด Wi-Fi ให้ย้ายไปขา ADC1 เช่น GPIO 34`,
    ),
  ];
}

/** ledcAttach() needs an output driver, which flash pins 6–11 and input-only pins 34–39 do not have. */
export function checkLedcAttach(gpio: number): CircuitAlert[] {
  if (!INPUT_ONLY_PINS.includes(gpio)) return checkPinMode(gpio, "OUTPUT");
  return [
    alert(
      "input-only-pin",
      "danger",
      gpio,
      `GPIO ${gpio} รับสัญญาณเข้าได้อย่างเดียว ledcAttach() จึงสร้าง PWM ที่ขานี้ไม่ได้ ให้ย้ายไปขาที่ส่งออกได้ เช่น GPIO 18`,
    ),
  ];
}

/** A relay coil on a bare GPIO, or one with no reverse-biased diode to absorb its turn-off spike. */
export const relayFlybackAlert = (gpio: number | null, partId?: string): CircuitAlert =>
  alert(
    "relay-missing-flyback",
    "danger",
    gpio,
    `${gpio === null ? "คอยล์รีเลย์" : `คอยล์รีเลย์ที่ GPIO ${gpio} สั่งงาน`} ยังขาดวงจรขับหรือไดโอดป้องกัน ตอนตัดกระแส คอยล์จะสร้างแรงดัน V = -L × (dI ÷ dt) ที่สูงพอจะทำให้ขา ESP32 พัง ให้ใช้โมดูลรีเลย์แบบ Opto หรือขับผ่านทรานซิสเตอร์ แล้วต่อไดโอด 1N4007 คร่อมคอยล์โดยหันแคโทดไปทางไฟบวก`,
    partId,
  );

/** The I2C bus pulled up to 5 V, by a resistor or by a 5 V-powered LCD backpack. */
export const i2cFiveVoltAlert = (gpio: number, partId?: string): CircuitAlert =>
  alert(
    "i2c-five-volt-pullup",
    "danger",
    gpio,
    `บัส I2C ที่ GPIO ${gpio} ถูกดึงขึ้น 5 V แต่ขา ESP32 รับได้ไม่เกิน 3.3 V ให้ต่อไฟเลี้ยงโมดูล LCD และตัวต้านทาน Pull-up เข้ากับ 3V3 หรือใช้วงจรแปลงระดับแรงดันคั่น`,
    partId,
  );

/** Control signals have no return path unless the L298N and the ESP32 share a ground. */
export const l298nGroundAlert = (gpio: number | null, partId?: string): CircuitAlert =>
  alert(
    "l298n-missing-common-gnd",
    "danger",
    gpio,
    "GND ของ L298N ยังไม่ได้ต่อร่วมกับ GND ของ ESP32 สัญญาณควบคุมจึงไม่มีระดับอ้างอิง มอเตอร์อาจหมุนเองหรือมีกระแสไหลย้อนเข้าขา GPIO ให้ต่อ GND ของทั้งสองบอร์ดถึงกันก่อนจ่ายไฟมอเตอร์",
    partId,
  );

/** Strapping pins float or pulse during reset, so a motor driver on one can move before setup() runs. */
export const l298nStrappingAlert = (gpio: number, partId?: string): CircuitAlert =>
  alert(
    "strapping-pin",
    "danger",
    gpio,
    `ขาควบคุม L298N ต่ออยู่กับ GPIO ${gpio} ซึ่งเป็นขา Strapping ตอนรีเซ็ตมอเตอร์อาจกระตุกหรือบอร์ดบูตไม่ขึ้น ให้ย้ายไป GPIO 17, 18 หรือ 19`,
    partId,
  );
