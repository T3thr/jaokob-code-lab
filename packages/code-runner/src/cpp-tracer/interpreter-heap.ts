import type { HeapBlockSnapshot, MemorySnapshot, RunGuard, StepNarration } from "../core/port.ts";
import { VOID_PTR } from "./builtins.ts";
import {
  type At,
  contentsOf,
  HEAP_BLOCK_COST,
  HEAP_SNAPSHOT_CELLS,
  type HeapBlock,
  MAX_HEAP_BYTES,
  type Ptr,
  scalarsIn,
  trimmed,
} from "./interpreter-helpers.ts";
import { copyInto, makeSlot, materializeUnion, type Slot, snapshotSlot, syncUnion, type Value, VOID } from "./memory.ts";
import { type CType, convert, decode, encode, sizeOf, T, typeName } from "./types.ts";

export interface HeapHost {
  fail: (code: string, message: string, at: At, guard?: RunGuard | null) => never;
  warn: (code: string, message: string, at: At) => void;
  decay: (v: Value) => Value;
  cells: (p: Ptr) => Slot[];
  narrate: (narration: StepNarration) => void;
}

/** Manages heap allocations, object lifetimes, scope teardown, union byte sync and <string.h> memory regions. */
export class HeapManager {
  readonly staticSlots = new WeakSet<Slot>();
  private readonly host: HeapHost;
  private readonly heap = new Map<Slot, HeapBlock>();
  /** Freed blocks, kept weakly for the double-free message. */
  private readonly freed = new WeakMap<Slot, { line: number; freedLine: number }>();
  /** Objects whose lifetime ended (scope exit or free) and why touching them is undefined behavior. */
  private readonly dead = new WeakMap<Slot, { code: string; message: string }>();
  private heapSeq = 0;
  private heapBytes = 0;

  constructor(host: HeapHost) {
    this.host = host;
  }

  getBlock(slot: Slot): HeapBlock | undefined {
    return this.heap.get(slot);
  }

  /** Objects of a closed scope die with it, so a pointer kept past the scope is caught as dangling. */
  endScope(scope: Map<string, Slot> | undefined): void {
    for (const [name, slot] of scope ?? []) {
      if (this.staticSlots.has(slot)) continue;
      this.kill(slot, {
        code: "dangling-pointer",
        message: `'${name}' no longer exists: its scope ended (dangling pointer, undefined behavior)`,
      });
    }
  }

  /** Kills a single local variable on backward goto re-entry so its old address becomes dangling. */
  killLocal(name: string, slot: Slot): void {
    if (this.staticSlots.has(slot)) return;
    this.kill(slot, {
      code: "dangling-pointer",
      message: `'${name}' no longer exists: its scope ended (dangling pointer, undefined behavior)`,
    });
  }

  kill(slot: Slot, reason: { code: string; message: string }): void {
    this.dead.set(slot, reason);
    for (const item of slot.items ?? []) this.kill(item, reason);
    for (const field of slot.fields?.values() ?? []) this.kill(field, reason);
  }

  live(slot: Slot, at: At): void {
    const reason = this.dead.get(slot);
    if (reason) this.host.fail(reason.code, reason.message, at);
  }

  /** Live blocks in allocation order, up to HEAP_SNAPSHOT_CELLS; nothing at all for an empty heap. */
  heapSnapshot(): Pick<MemorySnapshot, "heap" | "heapOmitted"> {
    if (this.heap.size === 0) return {};
    const heap: HeapBlockSnapshot[] = [];
    let room = HEAP_SNAPSHOT_CELLS;
    for (const [slot, block] of this.heap) {
      if (room <= 0) break;
      const cells = slot.type.kind === "array" ? scalarsIn(slot.type.of) || 1 : 1;
      const fits = Math.floor(room / cells);
      // A block with no room for one element counts as left out, never as an empty one; the first block
      // has nothing before it to blame, so it always shows, trimmed to the cap.
      if (fits < 1 && heap.length > 0) break;
      const items =
        fits < 1
          ? (slot.items?.slice(0, 1) ?? []).map((item) => trimmed(item, { cells: room }))
          : (slot.items?.slice(0, fits) ?? []);
      room -= Math.max(HEAP_BLOCK_COST, items.length * cells);
      const contents = contentsOf({ ...slot, items });
      const last = block.shown;
      if (
        last?.block.typed !== block.typed ||
        last.contents.length !== contents.length ||
        last.contents.some((value, i) => !Object.is(value, contents[i]))
      ) {
        block.shown = {
          contents,
          block: {
            label: slot.label,
            allocLine: block.line,
            bytes: block.bytes,
            typed: block.typed,
            snapshot: snapshotSlot(slot.label, { ...slot, items }),
          },
        };
      }
      if (block.shown) heap.push(block.shown.block);
    }
    const heapOmitted = this.heap.size - heap.length;
    return heapOmitted ? { heap, heapOmitted } : { heap };
  }

  allocate(bytes: number, zeroed: boolean, at: At): Value {
    this.host.narrate({
      actorFrom: "cpu",
      actorTo: "heap",
      busKind: "memory",
      op: "heap-alloc",
      packetLabel: `${bytes}B`,
    });
    const none: Value = { k: "ptr", type: VOID_PTR, base: null, index: null };
    if (bytes === 0) {
      this.host.warn(
        "malloc-zero",
        "allocating 0 bytes gives a pointer you may not dereference; the tracer returns NULL",
        at,
      );
      return none;
    }
    if (this.heapBytes + bytes > MAX_HEAP_BYTES) {
      this.host.warn(
        "heap-exhausted",
        `allocating ${bytes} bytes would pass the ${MAX_HEAP_BYTES}-byte tracer heap, so it returns NULL (always check the result against NULL)`,
        at,
      );
      return none;
    }
    const label = `heap#${++this.heapSeq}`;
    const slot = makeSlot({ kind: "array", of: T.uchar, length: bytes }, label, zeroed);
    this.heap.set(slot, { bytes, line: at.line, zeroed, typed: false });
    this.heapBytes += bytes;
    return { k: "ptr", type: VOID_PTR, base: slot, index: 0 };
  }

  /** A heap block becomes an array of the first pointee type that claims it (int *p = malloc(...)). */
  typeBlock(slot: Slot, block: HeapBlock, target: CType, at: At): void {
    const size = sizeOf(target);
    const count = Math.floor(block.bytes / size);
    if (count < 1)
      this.host.fail(
        "heap-too-small",
        `the ${block.bytes}-byte block from line ${block.line} is too small for one '${typeName(target)}' (${size} bytes)`,
        at,
      );
    if (block.bytes % size)
      this.host.warn(
        "heap-size",
        `${block.bytes} bytes is not a whole number of '${typeName(target)}' (${size} bytes each); ${count} fit`,
        at,
      );
    // Bytes memset/memcpy already put into the untyped block carry over into the typed elements.
    const written = (slot.items ?? []).map((cell) => (cell.init ? cell.n & 0xff : null));
    const typed = makeSlot({ kind: "array", of: target, length: count }, slot.label, block.zeroed);
    slot.type = typed.type;
    slot.items = typed.items;
    block.typed = true;
    if (written.some((byte) => byte !== null))
      this.writeBytes(this.leaves([slot]).leaves, written, at);
  }

  release(v: Value | undefined, at: At): void {
    this.host.narrate({
      actorFrom: "cpu",
      actorTo: "heap",
      busKind: "memory",
      op: "heap-free",
      packetLabel: "free",
    });
    const p = this.host.decay(v ?? VOID);
    if (p.k !== "ptr") this.host.fail("invalid-free", "free() needs a pointer", at);
    if (!p.base) return; // free(NULL) does nothing (C11 7.22.3.3).
    const block = this.heap.get(p.base);
    if (!block) {
      const gone = this.freed.get(p.base);
      if (gone)
        this.host.fail(
          "double-free",
          `double free of the block allocated on line ${gone.line}, already freed on line ${gone.freedLine} (undefined behavior; the real board aborts)`,
          at,
        );
      this.host.fail(
        "invalid-free",
        `free() of '${p.base.label}', which malloc/calloc did not return (undefined behavior; the real board aborts)`,
        at,
      );
    }
    if ((p.index ?? 0) !== 0)
      this.host.fail(
        "invalid-free",
        "free() needs the exact pointer malloc returned, not one moved by pointer arithmetic",
        at,
      );
    this.heap.delete(p.base);
    this.freed.set(p.base, { line: block.line, freedLine: at.line });
    this.heapBytes -= block.bytes;
    this.kill(p.base, {
      code: "use-after-free",
      message: `'${p.base.label}' (allocated on line ${block.line}) was freed on line ${at.line} (use after free, undefined behavior)`,
    });
  }

  reportLeaks(): void {
    const byLine = new Map<number, { bytes: number; count: number }>();
    for (const block of this.heap.values()) {
      const leak = byLine.get(block.line) ?? { bytes: 0, count: 0 };
      leak.bytes += block.bytes;
      leak.count++;
      byLine.set(block.line, leak);
    }
    for (const [line, { bytes, count }] of byLine)
      this.host.warn(
        "memory-leak",
        `${bytes} bytes from ${count} allocation${count > 1 ? "s" : ""} on line ${line} were never freed (memory leak)`,
        { line, col: 1 },
      );
  }

  /** The bytes of a NUL-terminated string (at most `limit`); running off the object without a '\0' aborts. */
  cString(
    v: Value | undefined,
    at: At,
    fn: string,
    limit = Number.POSITIVE_INFINITY,
  ): string {
    if (v?.k === "strval") {
      const enc = new TextEncoder().encode(v.value);
      return String.fromCharCode(...enc).slice(0, limit);
    }
    const p = this.host.decay(v ?? VOID);
    if (p.k !== "ptr") return this.host.fail("not-string", `${fn}() needs a char pointer or array`, at);
    if (!p.base)
      return this.host.fail(
        "null-dereference",
        `${fn}() was given a NULL pointer (undefined behavior)`,
        at,
      );
    this.live(p.base, at);
    const cells = this.host.cells(p);
    let out = "";
    for (const cell of cells) {
      if (out.length >= limit) return out;
      const byte = cell.n & 0xff;
      if (byte === 0) return out;
      out += String.fromCharCode(byte);
    }
    if (out.length >= limit) return out;
    return this.host.fail(
      "missing-nul",
      `'${p.base.label}' has no '\\0' before its end, so ${fn}() reads past it (undefined behavior)`,
      at,
    );
  }

  /** The char objects a destination pointer reaches; NULL, freed and out-of-scope targets abort. */
  destination(v: Value | undefined, at: At): { p: Ptr; cells: Slot[] } {
    const p = this.host.decay(v ?? VOID);
    if (p.k !== "ptr" || !p.base)
      return this.host.fail("null-dereference", "the destination is not a valid char pointer", at);
    this.live(p.base, at);
    return { p, cells: this.host.cells(p) };
  }

  checkRoom(p: Ptr, needed: number, room: number, at: At): void {
    if (needed > room)
      this.host.fail(
        "buffer-overflow",
        `writing ${needed} bytes (including '\\0') into '${p.base?.label}', which has room for ${room} (buffer overflow; use a bigger array or strncpy with sizeof)`,
        at,
      );
  }

  /** Writes bytes into a char array at `offset` from the pointer, refusing to overflow it. */
  writeChars(v: Value | undefined, offset: number, bytes: string, at: At): Value {
    const { p, cells } = this.destination(v, at);
    this.checkRoom(p, offset + bytes.length, cells.length, at);
    [...bytes].forEach((ch, k) => {
      const cell = cells[offset + k] as Slot;
      if (cell.isConst) this.host.fail("read-only", `cannot write into read-only '${cell.label}'`, at);
      cell.n = convert(ch.charCodeAt(0), cell.type);
      cell.init = true;
      syncUnion(cell);
    });
    return p;
  }

  /** The scalar, union and pointer objects covering `n` bytes from a pointer, with their byte offsets. */
  region(
    v: Value | undefined,
    n: number,
    at: At,
    fn: string,
  ): { slot: Slot; offset: number }[] {
    const p = this.host.decay(v ?? VOID);
    if (p.k !== "ptr") return this.host.fail("not-pointer", `${fn}() needs a pointer`, at);
    if (!p.base)
      return this.host.fail(
        "null-dereference",
        `${fn}() was given a NULL pointer (undefined behavior)`,
        at,
      );
    this.live(p.base, at);
    const { leaves, total } = this.leaves(
      p.base.items && p.index === null ? [p.base] : this.host.cells(p),
    );
    if (n > total)
      this.host.fail(
        "buffer-overflow",
        `${fn}() touches ${n} bytes from '${p.base.label}', which has ${total} (buffer overflow; compare the length with sizeof first)`,
        at,
      );
    return leaves.filter((leaf) => leaf.offset < n);
  }

  /** The scalar, union and pointer objects inside `objects` laid end to end, with their byte offsets. */
  leaves(objects: Slot[]): { leaves: { slot: Slot; offset: number }[]; total: number } {
    const leaves: { slot: Slot; offset: number }[] = [];
    let total = 0;
    const walk = (slot: Slot, offset: number) => {
      const { type } = slot;
      if (type.kind === "array")
        for (const [i, item] of (slot.items ?? []).entries())
          walk(item, offset + i * sizeOf(type.of));
      else if (type.kind === "struct")
        for (const f of type.fields) walk(slot.fields?.get(f.name) as Slot, offset + f.offset);
      else leaves.push({ slot, offset });
    };
    for (const object of objects) {
      walk(object, total);
      total += sizeOf(object.type);
    }
    return { leaves, total };
  }

  /** Object bytes of a region; null marks an indeterminate byte or a pointer's address. */
  readBytes(leaves: { slot: Slot; offset: number }[], n: number): (number | null)[] {
    const bytes = new Array<number | null>(n).fill(null);
    for (const { slot, offset } of leaves) {
      if (slot.type.kind === "union" && slot.unionBytes && slot.unionInit) {
        for (let k = 0; k < slot.unionBytes.length; k++) {
          if (slot.unionInit[k] === 1 && offset + k < n) bytes[offset + k] = slot.unionBytes[k] ?? 0;
        }
        continue;
      }
      if (!slot.init || slot.type.kind === "pointer") continue;
      encode(slot.type, slot.n).forEach((byte, k) => {
        if (offset + k < n) bytes[offset + k] = byte;
      });
    }
    return bytes;
  }

  /** Stores bytes over a region; a pointer is only copied whole from a pointer at the same offset. */
  writeBytes(
    leaves: { slot: Slot; offset: number }[],
    bytes: (number | null)[],
    at: At,
    from: { slot: Slot; offset: number }[] = [],
  ): void {
    for (const { slot, offset } of leaves) {
      this.live(slot, at);
      if (slot.isConst) this.host.fail("read-only", `cannot write into read-only '${slot.label}'`, at);
      if (slot.type.kind === "union" && slot.unionBytes && slot.unionInit) {
        for (let k = 0; k < slot.unionBytes.length && offset + k < bytes.length; k++) {
          const b = bytes[offset + k];
          if (b === null || b === undefined) slot.unionInit[k] = 0;
          else {
            slot.unionBytes[k] = b & 0xff;
            slot.unionInit[k] = 1;
          }
        }
        materializeUnion(slot);
        syncUnion(slot);
        continue;
      }
      const size = sizeOf(slot.type);
      const part = bytes.slice(offset, offset + size);
      if (slot.type.kind === "pointer") {
        const source = from.find(
          (leaf) => leaf.offset === offset && leaf.slot.type.kind === "pointer",
        );
        if (source && part.length === size) copyInto(slot, source.slot);
        else if (part.length === size && part.every((b) => b === 0)) {
          slot.ref = null;
          slot.init = true;
        } else {
          slot.ref = null;
          slot.init = false;
        }
        syncUnion(slot);
        continue;
      }
      const current = slot.init
        ? encode(slot.type, slot.n)
        : new Array<number | null>(size).fill(null);
      const merged = current.map((byte, k) => (k < part.length ? (part[k] ?? null) : byte));
      if (merged.every((b) => b !== null)) {
        slot.n = decode(slot.type, merged as number[]);
        slot.init = true;
      } else slot.init = false;
      syncUnion(slot);
    }
  }
}
