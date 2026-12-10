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
  | "floating-input";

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
