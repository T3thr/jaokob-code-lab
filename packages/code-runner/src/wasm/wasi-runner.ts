// Minimal wasi_snapshot_preview1 host for one wasm32-wasi command (Tier B), in a browser Worker or Node.
// Only stdio, args, environ, clocks, random and proc_exit exist; every other WASI call returns ENOSYS.
import { MAX_STDOUT_BYTES } from "../core/port.ts";

const ERRNO_SUCCESS = 0;
const ERRNO_BADF = 8;
const ERRNO_FAULT = 21;
const ERRNO_NOSYS = 52;
const ERRNO_SPIPE = 70;
const FILETYPE_CHARACTER_DEVICE = 2;

export interface WasiRun {
  /** stdout and stderr interleaved as a terminal shows them, capped at MAX_STDOUT_BYTES. */
  stdout: string;
  truncated: boolean;
  /** stdin bytes the C library never fetched; libc reads ahead into its buffer, so this is not exact. */
  stdinRemaining: string;
  /** proc_exit status, or 0 when _start returns. */
  exitCode: number;
  /** The WebAssembly trap message (out-of-bounds access, unreachable, stack overflow), if any. */
  trap: string | null;
}

/** stdout and stderr bytes up to `limit`; past it writes are only counted, never stored. */
export function captureOutput(limit = MAX_STDOUT_BYTES) {
  const pieces: Uint8Array[] = [];
  let kept = 0;
  let truncated = false;
  return {
    write(bytes: Uint8Array) {
      const room = limit - kept;
      if (bytes.length > room) truncated = true;
      if (room <= 0 || bytes.length === 0) return;
      const piece = bytes.subarray(0, room).slice();
      pieces.push(piece);
      kept += piece.length;
    },
    get pieces() {
      return pieces.length;
    },
    get truncated() {
      return truncated;
    },
    text() {
      const out = new Uint8Array(kept);
      let at = 0;
      for (const piece of pieces) {
        out.set(piece, at);
        at += piece.length;
      }
      return new TextDecoder().decode(out);
    },
  };
}

class ProcExit {
  readonly code: number;
  constructor(code: number) {
    this.code = code;
  }
}

export async function runWasi(
  wasm: Uint8Array,
  options: { stdin?: string; args?: string[] } = {},
): Promise<WasiRun> {
  const module = await WebAssembly.compile(wasm as Uint8Array<ArrayBuffer>);
  let memory: WebAssembly.Memory | undefined;
  const view = () => new DataView((memory as WebAssembly.Memory).buffer);
  const heap = () => new Uint8Array((memory as WebAssembly.Memory).buffer);
  const encoder = new TextEncoder();
  const stdin = encoder.encode(options.stdin ?? "");
  let stdinPos = 0;
  const output = captureOutput();
  const args = (options.args ?? ["main.wasm"]).map((arg) => encoder.encode(`${arg}\0`));

  /** Whether [at, at + len) lies inside linear memory (pointers arrive as signed i32). */
  const fits = (at: number, len: number) => (at >>> 0) + len <= heap().byteLength;

  /**
   * Calls `visit` on each iovec buffer (ptr, len pairs of u32) and stores the byte total at `outPtr`.
   * Every range is checked before a byte moves, so a bad pointer is EFAULT, not a host trap.
   */
  const eachIovec = (
    iovs: number,
    count: number,
    outPtr: number,
    visit: (at: number, len: number) => number,
  ) => {
    if (!fits(iovs, count * 8) || !fits(outPtr, 4)) return ERRNO_FAULT;
    const ranges: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const at = view().getUint32((iovs >>> 0) + i * 8, true);
      const len = view().getUint32((iovs >>> 0) + i * 8 + 4, true);
      if (!fits(at, len)) return ERRNO_FAULT;
      ranges.push([at, len]);
    }
    let total = 0;
    for (const [at, len] of ranges) {
      const done = visit(at, len);
      total += done;
      if (done < len) break;
    }
    view().setUint32(outPtr >>> 0, total, true);
    return ERRNO_SUCCESS;
  };

  const wasi: Record<string, (...params: never[]) => number> = {
    args_sizes_get(countPtr: number, sizePtr: number) {
      view().setUint32(countPtr, args.length, true);
      view().setUint32(
        sizePtr,
        args.reduce((sum, arg) => sum + arg.length, 0),
        true,
      );
      return ERRNO_SUCCESS;
    },
    args_get(argvPtr: number, bufPtr: number) {
      let at = bufPtr;
      args.forEach((arg, i) => {
        view().setUint32(argvPtr + i * 4, at, true);
        heap().set(arg, at);
        at += arg.length;
      });
      return ERRNO_SUCCESS;
    },
    environ_sizes_get(countPtr: number, sizePtr: number) {
      view().setUint32(countPtr, 0, true);
      view().setUint32(sizePtr, 0, true);
      return ERRNO_SUCCESS;
    },
    environ_get: () => ERRNO_SUCCESS,
    clock_time_get(id: number, _precision: bigint, timePtr: number) {
      // id 0 is the wall clock; the monotonic and CPU-time clocks count from page load.
      const ms = id === 0 ? Date.now() : performance.now();
      view().setBigUint64(timePtr, BigInt(Math.round(ms * 1e6)), true);
      return ERRNO_SUCCESS;
    },
    fd_write(fd: number, iovs: number, count: number, writtenPtr: number) {
      if (fd !== 1 && fd !== 2) return ERRNO_BADF;
      return eachIovec(iovs, count, writtenPtr, (at, len) => {
        output.write(heap().subarray(at, at + len));
        // Report every byte as written so the program carries on past the cap.
        return len;
      });
    },
    fd_read(fd: number, iovs: number, count: number, readPtr: number) {
      if (fd !== 0) return ERRNO_BADF;
      return eachIovec(iovs, count, readPtr, (at, len) => {
        const part = stdin.subarray(stdinPos, stdinPos + len);
        heap().set(part, at);
        stdinPos += part.length;
        return part.length;
      });
    },
    fd_close: (fd: number) => (fd <= 2 ? ERRNO_SUCCESS : ERRNO_BADF),
    fd_fdstat_get(fd: number, statPtr: number) {
      if (fd > 2) return ERRNO_BADF;
      // fdstat: u8 filetype, u16 flags, u64 rights base, u64 rights inheriting.
      view().setUint8(statPtr, FILETYPE_CHARACTER_DEVICE);
      view().setUint16(statPtr + 2, 0, true);
      view().setBigUint64(statPtr + 8, 0xffff_ffff_ffff_ffffn, true);
      view().setBigUint64(statPtr + 16, 0xffff_ffff_ffff_ffffn, true);
      return ERRNO_SUCCESS;
    },
    fd_seek: (fd: number) => (fd <= 2 ? ERRNO_SPIPE : ERRNO_BADF),
    // No preopened directories: libc stops scanning at the first EBADF.
    fd_prestat_get: () => ERRNO_BADF,
    fd_prestat_dir_name: () => ERRNO_BADF,
    proc_exit(code: number) {
      throw new ProcExit(code);
    },
    random_get(bufPtr: number, len: number) {
      // getRandomValues fills at most 65 536 bytes per call.
      for (let at = 0; at < len; at += 65_536)
        crypto.getRandomValues(heap().subarray(bufPtr + at, bufPtr + Math.min(len, at + 65_536)));
      return ERRNO_SUCCESS;
    },
  };
  for (const { module: from, name } of WebAssembly.Module.imports(module))
    if (from === "wasi_snapshot_preview1" && !(name in wasi)) wasi[name] = () => ERRNO_NOSYS;

  const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi });
  memory = instance.exports.memory as WebAssembly.Memory;
  let exitCode = 0;
  let trap: string | null = null;
  try {
    (instance.exports._start as () => void)();
  } catch (error) {
    if (error instanceof ProcExit) exitCode = error.code;
    else if (error instanceof WebAssembly.RuntimeError || error instanceof RangeError)
      trap = error.message;
    else throw error;
  }
  return {
    stdout: output.text(),
    truncated: output.truncated,
    stdinRemaining: new TextDecoder().decode(stdin.subarray(stdinPos)),
    exitCode,
    trap,
  };
}
