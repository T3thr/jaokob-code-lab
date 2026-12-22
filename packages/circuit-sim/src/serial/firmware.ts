import type { SerialPortLike } from "./session.ts";

export const SERIAL_BAUD = 115_200;
export const MAX_FIRMWARE_BYTES = 4 * 1024 * 1024;
/** 0x10000 takes an app image (sketch.ino.bin); 0x0 takes a merged image (sketch.ino.merged.bin). */
export const FLASH_OFFSETS = [0x10000, 0x0] as const;
export type FlashOffset = (typeof FLASH_OFFSETS)[number];

const IMAGE_MAGIC = 0xe9;
/** The classic ESP32 boots from 0x1000, so a merged image is padded with 0xFF up to there. */
const BOOTLOADER_OFFSET = 0x1000;
/** Chip id field of the extended image header; 0 is the classic ESP32 on the DevKitC V4. */
const CHIP_ID_AT = 12;
const DISCONNECT_LIMIT_MS = 3_000;

/** A problem the learner can act on; `message` is Thai and safe to show. */
export class FirmwareError extends Error {}

const hexOf = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(data: Uint8Array): Promise<string> {
  // The copy gives digest() a plain ArrayBuffer whatever memory `data` views.
  return hexOf(new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(data))));
}

export interface Firmware {
  data: Uint8Array;
  offset: FlashOffset;
  /** Expected SHA-256 in hex; when given, a mismatch stops the flash. */
  sha256?: string;
}

/** Throws FirmwareError unless the image is one an ESP32-DevKitC V4 can boot from this offset. */
export async function verifyFirmware({ data, offset, sha256 }: Firmware): Promise<void> {
  if (!FLASH_OFFSETS.includes(offset)) throw new FirmwareError("ตำแหน่งแฟลชต้องเป็น 0x10000 หรือ 0x0");
  if (data.length === 0) throw new FirmwareError("ไฟล์นี้ว่างเปล่า");
  if (data.length + offset > MAX_FIRMWARE_BYTES)
    throw new FirmwareError("ไฟล์นี้ใหญ่เกินพื้นที่แฟลช 4 MiB ของบอร์ด");
  const header = offset === 0 ? BOOTLOADER_OFFSET : 0;
  if (data[header] !== IMAGE_MAGIC) {
    const other = offset === 0 ? data[0] === IMAGE_MAGIC : data[BOOTLOADER_OFFSET] === IMAGE_MAGIC;
    throw new FirmwareError(
      !other
        ? "ไฟล์นี้ไม่ใช่เฟิร์มแวร์ ESP32 (ไม่พบไบต์ 0xE9 ที่หัวไฟล์)"
        : offset === 0
          ? "ไฟล์นี้มีแค่ตัวโปรแกรม ให้เลือกตำแหน่ง 0x10000"
          : "ไฟล์นี้รวม bootloader มาด้วย ให้เลือกตำแหน่ง 0x0",
    );
  }
  const chipId = (data[header + CHIP_ID_AT] ?? 0) | ((data[header + CHIP_ID_AT + 1] ?? 0) << 8);
  if (chipId !== 0)
    throw new FirmwareError("ไฟล์นี้คอมไพล์ไว้ให้ชิปรุ่นอื่น ให้เลือกบอร์ด ESP32 Dev Module แล้วคอมไพล์ใหม่");
  if (sha256 !== undefined) {
    const expected = sha256.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(expected)) throw new FirmwareError("ค่า SHA-256 ต้องเป็นเลขฐานสิบหก 64 ตัว");
    if ((await sha256Hex(data)) !== expected)
      throw new FirmwareError("SHA-256 ของไฟล์ไม่ตรงกับค่าที่ให้มา ไฟล์อาจเสียหายหรือไม่ใช่ไฟล์เดียวกัน");
  }
}

/** Whole percent from 0 to 100, whatever a progress callback reports. */
export const flashPercent = (written: number, total: number) =>
  total > 0 && Number.isFinite(written / total)
    ? Math.min(100, Math.max(0, Math.floor((written / total) * 100)))
    : 0;

export interface FlashRequest extends Firmware {
  /** A closed port; it is closed again when the promise settles. */
  port: SerialPortLike;
  onProgress?: (percent: number) => void;
}

/**
 * Writes a pre-compiled image to the board with esptool-js, then resets it. Each block is checksummed and
 * acknowledged by the chip, but the flash is not read back. Rejects with nothing written if a check fails.
 */
export async function flashVerifiedFirmware(request: FlashRequest): Promise<{ chip: string }> {
  await verifyFirmware(request);
  const { ESPLoader, Transport } = await import("esptool-js");
  const transport = new Transport(request.port as ConstructorParameters<typeof Transport>[0], false);
  try {
    const loader = new ESPLoader({
      transport,
      baudrate: SERIAL_BAUD,
      // Equal rates skip the mid-session port reopen, which reboots some DevKitC boards.
      romBaudrate: SERIAL_BAUD,
    });
    const chip = await loader.main();
    if (loader.chip.CHIP_NAME !== "ESP32")
      throw new FirmwareError(`บอร์ดนี้ใช้ชิป ${loader.chip.CHIP_NAME} แต่แล็บนี้แฟลชให้เฉพาะ ESP32 รุ่นแรก`);
    await loader.writeFlash({
      fileArray: [{ data: request.data, address: request.offset }],
      flashMode: "keep",
      flashFreq: "keep",
      flashSize: "keep",
      eraseAll: false,
      compress: true,
      reportProgress: (_file, written, total) => request.onProgress?.(flashPercent(written, total)),
    });
    await loader.after("hard_reset");
    return { chip };
  } finally {
    // disconnect() waits for stream locks with no limit and rejects on an unplugged board; neither may
    // hide the real error or leave the caller stuck.
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      transport.disconnect().catch(() => {}),
      new Promise((resolve) => {
        timer = setTimeout(resolve, DISCONNECT_LIMIT_MS);
      }),
    ]);
    clearTimeout(timer);
  }
}
