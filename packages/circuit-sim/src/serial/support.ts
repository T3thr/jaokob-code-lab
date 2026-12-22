/** First Chromium with Web Serial on by default. */
const MIN_CHROMIUM = 89;

export type SerialSupport =
  | { supported: true }
  | {
      supported: false;
      reason: "insecure-context" | "mobile" | "not-chromium" | "old-chromium" | "blocked";
      messageTh: string;
    };

/** What the check reads from the browser; tests pass their own. */
export interface SerialEnvironment {
  isSecureContext?: boolean;
  navigator?: {
    userAgent?: string;
    userAgentData?: { mobile?: boolean; brands?: readonly { brand: string; version: string }[] };
    serial?: unknown;
  };
}

const no = (
  reason: Extract<SerialSupport, { supported: false }>["reason"],
  messageTh: string,
): SerialSupport => ({ supported: false, reason, messageTh });

/** Web Serial needs desktop Chromium 89+ on HTTPS or localhost. Call it in the browser, after hydration. */
export function checkWebSerialSupport(env: SerialEnvironment = globalThis): SerialSupport {
  const { userAgent = "", userAgentData, serial } = env.navigator ?? {};
  if (!env.isSecureContext)
    return no("insecure-context", "ต่อบอร์ดจริงได้เฉพาะตอนเปิดหน้านี้ผ่าน HTTPS หรือ localhost");
  if (userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/.test(userAgent))
    return no("mobile", "มือถือและแท็บเล็ตต่อบอร์ดผ่าน USB จากหน้านี้ไม่ได้ ให้เปิดด้วย Chrome หรือ Edge บนคอมพิวเตอร์");
  const version = Number(
    userAgentData?.brands?.find(({ brand }) => brand === "Chromium")?.version ??
      /\bChrom(?:e|ium)\/(\d+)/.exec(userAgent)?.[1],
  );
  if (!Number.isFinite(version))
    return no(
      "not-chromium",
      "Safari, Firefox และเบราว์เซอร์อื่นที่ไม่ใช่ Chromium ต่อบอร์ดจริงจากหน้านี้ไม่ได้ ให้เปิดด้วย Chrome หรือ Edge บนคอมพิวเตอร์",
    );
  if (version < MIN_CHROMIUM)
    return no(
      "old-chromium",
      `เบราว์เซอร์นี้เป็นรุ่น ${version} แต่ Web Serial ต้องใช้รุ่น ${MIN_CHROMIUM} ขึ้นไป ให้อัปเดตก่อน`,
    );
  if (!serial)
    return no("blocked", "เบราว์เซอร์นี้ปิด Web Serial ไว้ ให้ตรวจการตั้งค่าหรือนโยบายขององค์กร");
  return { supported: true };
}
