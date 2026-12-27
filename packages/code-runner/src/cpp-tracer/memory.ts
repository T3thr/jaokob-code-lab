import type { VariableSnapshot } from "../core/port.ts";
import { type CType, decode, encode, isCharType, sizeOf, typeName } from "./types.ts";

/** One C object. Scalars keep `n`; arrays keep `items`; structs/unions keep `fields` in declaration order. */
export interface Slot {
  type: CType;
  label: string;
  n: number;
  init: boolean;
  isConst: boolean;
  items: Slot[] | null;
  fields: Map<string, Slot> | null;
  /** Target of a pointer object; null with `init` set is a NULL pointer, without it a wild one. */
  ref: { base: Slot; index: number | null } | null;
  /** Value held by an Arduino String slot. */
  str?: string;
  /** Shared Little-Endian backing bytes and per-byte init flags for a union object. */
  unionBytes?: Uint8Array;
  unionInit?: Uint8Array;
  /** Nearest enclosing union object and byte offset within it. */
  unionOwner?: { root: Slot; offset: number };
}

/**
 * `ptr` addresses base itself (index null) or base.items[index] (array element; index may be one
 * past the end). A null base is the NULL pointer.
 */
export type Value =
  | { k: "num"; type: CType; n: number }
  | { k: "ptr"; type: CType; base: Slot | null; index: number | null }
  | { k: "agg"; type: CType; slot: Slot }
  | { k: "strval"; type: CType; value: string }
  | { k: "void" };

export const VOID: Value = { k: "void" };

function attachUnionOwner(slot: Slot, root: Slot, offset: number): void {
  slot.unionOwner = { root, offset };
  // A nested union keeps its own descendants anchored to itself; syncUnion propagates upward.
  if (slot.type.kind === "union") return;
  if (slot.type.kind === "array" && slot.items) {
    const elemSize = sizeOf(slot.type.of);
    slot.items.forEach((item, i) => {
      attachUnionOwner(item, root, offset + i * elemSize);
    });
  } else if (slot.type.kind === "struct" && slot.fields) {
    for (const f of slot.type.fields) {
      const child = slot.fields.get(f.name);
      if (child) attachUnionOwner(child, root, offset + f.offset);
    }
  }
}

function writeSlotToUnion(slot: Slot, bytes: Uint8Array, init: Uint8Array, offset: number): void {
  if (slot.type.kind === "union" && slot.unionBytes && slot.unionInit) {
    bytes.set(slot.unionBytes, offset);
    init.set(slot.unionInit, offset);
    return;
  }
  if (slot.type.kind === "array" && slot.items) {
    const elemSize = sizeOf(slot.type.of);
    slot.items.forEach((item, i) => {
      writeSlotToUnion(item, bytes, init, offset + i * elemSize);
    });
    return;
  }
  if (slot.type.kind === "struct" && slot.fields) {
    for (const f of slot.type.fields) {
      const child = slot.fields.get(f.name);
      if (child) writeSlotToUnion(child, bytes, init, offset + f.offset);
    }
    return;
  }
  if (slot.type.kind === "int" || slot.type.kind === "float" || slot.type.kind === "bool") {
    const sz = sizeOf(slot.type);
    if (slot.init) {
      encode(slot.type, slot.n).forEach((b, k) => {
        bytes[offset + k] = b;
        init[offset + k] = 1;
      });
    } else {
      init.fill(0, offset, offset + sz);
    }
    return;
  }
  if (slot.type.kind === "pointer") {
    const sz = sizeOf(slot.type);
    if (slot.init && !slot.ref) {
      bytes.fill(0, offset, offset + sz);
      init.fill(1, offset, offset + sz);
    } else {
      init.fill(0, offset, offset + sz);
    }
  }
}

function readSlotFromUnion(
  slot: Slot,
  bytes: Uint8Array,
  init: Uint8Array,
  offset: number,
  skip?: Slot,
): void {
  if (slot === skip) return;
  if (slot.type.kind === "union" && slot.unionBytes && slot.unionInit) {
    const sz = slot.unionBytes.length;
    slot.unionBytes.set(bytes.subarray(offset, offset + sz));
    slot.unionInit.set(init.subarray(offset, offset + sz));
    materializeUnion(slot);
    return;
  }
  if (slot.type.kind === "array" && slot.items) {
    const elemSize = sizeOf(slot.type.of);
    slot.items.forEach((item, i) => {
      readSlotFromUnion(item, bytes, init, offset + i * elemSize, skip);
    });
    slot.init = slot.items.some((item) => item.init);
    return;
  }
  if (slot.type.kind === "struct" && slot.fields) {
    for (const f of slot.type.fields) {
      const child = slot.fields.get(f.name);
      if (child) readSlotFromUnion(child, bytes, init, offset + f.offset, skip);
    }
    slot.init = [...slot.fields.values()].some((f) => f.init);
    return;
  }
  if (slot.type.kind === "int" || slot.type.kind === "float" || slot.type.kind === "bool") {
    const sz = sizeOf(slot.type);
    let allInit = true;
    for (let k = 0; k < sz; k++) {
      if (init[offset + k] !== 1) {
        allInit = false;
        break;
      }
    }
    if (allInit) {
      slot.n = decode(slot.type, [...bytes.subarray(offset, offset + sz)]);
      slot.init = true;
    } else {
      slot.init = false;
    }
    return;
  }
  if (slot.type.kind === "pointer") {
    const sz = sizeOf(slot.type);
    let allInit = true;
    let allZero = true;
    for (let k = 0; k < sz; k++) {
      if (init[offset + k] !== 1) allInit = false;
      if (bytes[offset + k] !== 0) allZero = false;
    }
    if (!allInit) {
      slot.ref = null;
      slot.init = false;
    } else if (allZero) {
      slot.ref = null;
      slot.init = true;
    } else {
      slot.ref = null;
      slot.init = false;
    }
  }
}

/** Updates every member view of a union from its shared Little-Endian backing bytes. */
export function materializeUnion(unionSlot: Slot, skip?: Slot): void {
  if (!unionSlot.unionBytes || !unionSlot.unionInit || !unionSlot.fields) return;
  for (const field of unionSlot.fields.values()) {
    readSlotFromUnion(field, unionSlot.unionBytes, unionSlot.unionInit, 0, skip);
  }
  unionSlot.init = unionSlot.unionInit.some((flag) => flag === 1);
}

/** Propagates a write made through any member back to its enclosing union(s) and sibling views. */
export function syncUnion(slot: Slot): void {
  const owner = slot.unionOwner;
  if (!owner?.root.unionBytes || !owner.root.unionInit) return;
  writeSlotToUnion(slot, owner.root.unionBytes, owner.root.unionInit, owner.offset);
  materializeUnion(owner.root, slot);
  syncUnion(owner.root);
}

/** Globals start zeroed (C11 6.7.9p10); locals start indeterminate. */
export function makeSlot(type: CType, label: string, zeroed: boolean, isConst = false): Slot {
  const slot: Slot = {
    type,
    label,
    n: 0,
    init: zeroed,
    isConst,
    items: null,
    fields: null,
    ref: null,
  };
  if (type.kind === "array") {
    slot.items = Array.from({ length: Math.max(type.length, 0) }, (_, i) =>
      makeSlot(type.of, `${label}[${i}]`, zeroed, isConst),
    );
  } else if (type.kind === "struct") {
    slot.fields = new Map(
      type.fields.map((f) => [f.name, makeSlot(f.type, `${label}.${f.name}`, zeroed, isConst)]),
    );
  } else if (type.kind === "union") {
    slot.unionBytes = new Uint8Array(type.size);
    slot.unionInit = new Uint8Array(type.size).fill(zeroed ? 1 : 0);
    slot.fields = new Map(
      type.fields.map((f) => {
        const child = makeSlot(f.type, `${label}.${f.name}`, zeroed, isConst);
        attachUnionOwner(child, slot, 0);
        return [f.name, child];
      }),
    );
  }
  return slot;
}

/** Copies a struct, union or scalar value into an existing slot (assignment and pass-by-value). */
export function copyInto(target: Slot, source: Slot): void {
  if (
    target.type.kind === "union" &&
    source.type.kind === "union" &&
    target.unionBytes &&
    target.unionInit &&
    source.unionBytes &&
    source.unionInit
  ) {
    target.unionBytes.set(source.unionBytes);
    target.unionInit.set(source.unionInit);
    materializeUnion(target);
    for (const [name, field] of target.fields ?? []) {
      const from = source.fields?.get(name);
      if (from && field.type.kind === "pointer" && from.init && from.ref) {
        field.ref = from.ref;
        field.init = true;
      }
    }
    syncUnion(target);
    return;
  }
  target.n = source.n;
  target.init = source.init;
  target.ref = source.ref;
  if (source.str !== undefined) target.str = source.str;
  target.items?.forEach((item, i) => {
    const from = source.items?.[i];
    if (from) copyInto(item, from);
  });
  for (const [name, field] of target.fields ?? []) {
    const from = source.fields?.get(name);
    if (from) copyInto(field, from);
  }
  syncUnion(target);
}

export function pointee(p: Extract<Value, { k: "ptr" }>): Slot | undefined {
  return p.index === null ? (p.base ?? undefined) : p.base?.items?.[p.index];
}

/** Reads a NUL-terminated byte string starting at a char pointer. */
export function readCString(p: Extract<Value, { k: "ptr" }>): string {
  if (!p.base) return "(null)";
  if (p.index === null) return String.fromCharCode(p.base.n & 0xff);
  let out = "";
  for (let i = p.index; i < (p.base.items?.length ?? 0); i++) {
    const byte = (p.base.items?.[i]?.n ?? 0) & 0xff;
    if (byte === 0) break;
    out += String.fromCharCode(byte);
  }
  return out;
}

const UTF8_DECODER = new TextDecoder();
/** Byte string (one JS char per byte) → text, so Thai string literals print correctly. */
export const decodeBytes = (bytes: string): string =>
  UTF8_DECODER.decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));

function formatNumber(type: CType, n: number): string {
  if (type.kind === "bool") return n ? "true" : "false";
  if (type.kind === "float") {
    if (Number.isNaN(n)) return "nan";
    if (!Number.isFinite(n)) return n > 0 ? "inf" : "-inf";
    return String(type.size === 4 ? Number.parseFloat(n.toPrecision(7)) : n);
  }
  if (isCharType(type)) {
    const code = n & 0xff;
    const printable =
      code >= 32 && code < 127
        ? `'${String.fromCharCode(code)}'`
        : code === 10
          ? "'\\n'"
          : code === 0
            ? "'\\0'"
            : "";
    return printable ? `${n} ${printable}` : String(n);
  }
  return String(n);
}

/** Memory Visualizer row: value, Xtensa size, little-endian bytes and, for aggregates, children with offsets. */
export function snapshotSlot(name: string, slot: Slot, offset?: number): VariableSnapshot {
  const base = {
    name,
    type: typeName(slot.type),
    size: sizeOf(slot.type),
    ...(offset === undefined ? {} : { offset }),
  };
  const type = slot.type;
  if (type.kind === "array") {
    const elemSize = sizeOf(type.of);
    const children = (slot.items ?? []).map((item, i) =>
      snapshotSlot(`[${i}]`, item, i * elemSize),
    );
    let value = `{${children.map((c) => c.value).join(", ")}}`;
    if (isCharType(type.of) && slot.items?.some((item) => item.init)) {
      const text = readCString({ k: "ptr", type, base: slot, index: 0 });
      value = JSON.stringify(decodeBytes(text));
    }
    return { ...base, value, bytes: null, children };
  }
  if (type.kind === "struct" || type.kind === "union") {
    const children = type.fields.map((f) =>
      snapshotSlot(f.name, slot.fields?.get(f.name) as Slot, f.offset),
    );
    const bytes =
      type.kind === "union" && slot.unionBytes && slot.unionInit?.every((flag) => flag === 1)
        ? [...slot.unionBytes]
        : null;
    return {
      ...base,
      value: `{${children.map((c) => c.value).join(", ")}}`,
      bytes,
      children,
    };
  }
  if (type.kind === "pointer") {
    const ref = slot.ref;
    const target = ref
      ? ref.index === null
        ? ref.base.label
        : `${ref.base.label}[${ref.index}]`
      : "";
    return { ...base, value: ref ? `&${target}` : slot.init ? "NULL" : "?", bytes: null };
  }
  if (type.kind === "string") {
    return { ...base, value: slot.init ? JSON.stringify(slot.str ?? "") : "?", bytes: null };
  }
  if (type.kind === "object") {
    return { ...base, value: `<${type.name}>`, bytes: null };
  }
  if (!slot.init) return { ...base, value: "?", bytes: null };
  return { ...base, value: formatNumber(type, slot.n), bytes: encode(type, slot.n) };
}
