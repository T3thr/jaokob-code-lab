import type { VariableSnapshot } from "../core/port.ts";
import { type CType, encode, isCharType, sizeOf, typeName } from "./types.ts";

/** One C object. Scalars keep `n`; arrays keep `items`; structs keep `fields` in declaration order. */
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
  }
  return slot;
}

/** Copies a struct or scalar value into an existing slot (assignment and pass-by-value). */
export function copyInto(target: Slot, source: Slot): void {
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
  if (type.kind === "struct") {
    const children = type.fields.map((f) =>
      snapshotSlot(f.name, slot.fields?.get(f.name) as Slot, f.offset),
    );
    return {
      ...base,
      value: `{${children.map((c) => c.value).join(", ")}}`,
      bytes: null,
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
