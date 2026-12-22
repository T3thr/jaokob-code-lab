export const MAX_SERIAL_LINES = 500;
export const MAX_SERIAL_BYTES = 64 * 1024;
/** A stream with no newline (wrong baud, binary data) is cut into lines this long. */
const MAX_LINE_CHARS = 1024;

export interface LineBuffer {
  push(text: string): void;
  clear(): void;
  /** Oldest first; the last entry is the unfinished line, if there is one. */
  lines(): string[];
  /** True once older output has been dropped to stay inside the limits. */
  readonly truncated: boolean;
}

const encoder = new TextEncoder();
const bytesOf = (text: string) => encoder.encode(text).length;

/** Serial output kept to the newest 500 lines and 64 KiB, however fast or malformed the stream is. */
export function createLineBuffer(): LineBuffer {
  let done: { text: string; bytes: number }[] = [];
  let bytes = 0;
  let tail = "";
  let truncated = false;

  const add = (text: string) => {
    const line = { text, bytes: bytesOf(text) + 1 };
    done.push(line);
    bytes += line.bytes;
  };
  const trim = () => {
    const open = tail ? 1 : 0;
    const budget = MAX_SERIAL_BYTES - bytesOf(tail);
    let drop = 0;
    while (drop < done.length && (done.length - drop + open > MAX_SERIAL_LINES || bytes > budget)) {
      bytes -= done[drop]?.bytes ?? 0;
      drop++;
    }
    if (drop) {
      done = done.slice(drop);
      truncated = true;
    }
  };

  return {
    push(text) {
      // One oversized chunk cannot leave more than the byte limit behind, so skip the rest up front.
      const recent = text.slice(-MAX_SERIAL_BYTES);
      if (recent.length < text.length) truncated = true;
      const parts = (tail + recent).split("\n");
      tail = parts.pop() ?? "";
      for (const part of parts) add(part.replace(/\r$/, ""));
      while (tail.length > MAX_LINE_CHARS) {
        add(tail.slice(0, MAX_LINE_CHARS));
        tail = tail.slice(MAX_LINE_CHARS);
      }
      trim();
    },
    clear() {
      done = [];
      bytes = 0;
      tail = "";
      truncated = false;
    },
    lines: () => [...done.map((line) => line.text), ...(tail ? [tail.replace(/\r$/, "")] : [])],
    get truncated() {
      return truncated;
    },
  };
}
