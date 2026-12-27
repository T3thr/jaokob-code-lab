// C object model for the ILP32 ABI shared by the ESP32 Xtensa LX6 and the Tier B @yowasp/clang
// wasm32-wasi target: int/long/float/pointer 4 B, double 8 B, align = size, so both tiers agree.

export type IntType = { kind: "int"; name: string; size: 1 | 2 | 4; signed: boolean };
export type FloatType = { kind: "float"; name: "float" | "double"; size: 4 | 8 };
export type ArrayType = { kind: "array"; of: CType; length: number };
export type FunctionType = { kind: "fn"; ret: CType; params: CType[] };
export type StructType = {
  kind: "struct";
  name: string;
  fields: { name: string; type: CType; offset: number }[];
  size: number;
  align: number;
};
export type UnionType = {
  kind: "union";
  name: string;
  fields: { name: string; type: CType; offset: number }[];
  size: number;
  align: number;
};
export type NetObjectKind =
  | "WiFiClient"
  | "WiFiClientSecure"
  | "HTTPClient"
  | "WebServer"
  | "PubSubClient"
  | "BlynkTimer"
  | "BlynkParam";
export type CType =
  | { kind: "void" }
  | { kind: "bool" }
  | IntType
  | FloatType
  | ArrayType
  | { kind: "pointer"; to: CType }
  | StructType
  | UnionType
  | FunctionType
  | { kind: "string" }
  | { kind: "object"; name: NetObjectKind };

const int = (name: string, size: 1 | 2 | 4, signed: boolean): IntType => ({
  kind: "int",
  name,
  size,
  signed,
});

export const T = {
  void: { kind: "void" } as CType,
  bool: { kind: "bool" } as CType,
  char: int("char", 1, true),
  int: int("int", 4, true),
  uint: int("unsigned int", 4, false),
  long: int("long", 4, true),
  ulong: int("unsigned long", 4, false),
  uchar: int("unsigned char", 1, false),
  uint8: int("uint8_t", 1, false),
  uint16: int("uint16_t", 2, false),
  sizeT: int("size_t", 4, false),
  float: { kind: "float", name: "float", size: 4 } as FloatType,
  double: { kind: "float", name: "double", size: 8 } as FloatType,
  arduinoString: { kind: "string" } as CType,
};

/** Type spellings resolved from specifier words (sorted, joined by a space) and <stdint.h> names. */
export const NAMED_TYPES: ReadonlyMap<string, CType> = new Map<string, CType>([
  ["void", T.void],
  ["bool", T.bool],
  ["_Bool", T.bool],
  ["char", T.char],
  ["char signed", int("signed char", 1, true)],
  ["char unsigned", T.uchar],
  ["short", int("short", 2, true)],
  ["int short", int("short", 2, true)],
  ["short unsigned", int("unsigned short", 2, false)],
  ["int short unsigned", int("unsigned short", 2, false)],
  ["int", T.int],
  ["signed", T.int],
  ["int signed", T.int],
  ["unsigned", T.uint],
  ["int unsigned", T.uint],
  ["long", T.long],
  ["int long", T.long],
  ["long signed", T.long],
  ["long unsigned", T.ulong],
  ["int long unsigned", T.ulong],
  ["float", T.float],
  ["double", T.double],
  ["int8_t", int("int8_t", 1, true)],
  ["uint8_t", T.uint8],
  ["int16_t", int("int16_t", 2, true)],
  ["uint16_t", T.uint16],
  ["int32_t", int("int32_t", 4, true)],
  ["uint32_t", int("uint32_t", 4, false)],
  ["size_t", T.sizeT],
]);

export function sizeOf(t: CType): number {
  switch (t.kind) {
    case "void":
    case "bool":
    case "fn":
      return 1;
    case "int":
    case "float":
      return t.size;
    case "pointer":
    case "object":
      return 4;
    case "string":
      return 12;
    case "array":
      return sizeOf(t.of) * t.length;
    case "struct":
    case "union":
      return t.size;
  }
}

export function alignOf(t: CType): number {
  if (t.kind === "array") return alignOf(t.of);
  if (t.kind === "struct" || t.kind === "union") return t.align;
  return sizeOf(t);
}

/** Lays fields out like GCC: each field on its own alignment, total rounded to the widest alignment. */
export function layoutStruct(name: string, members: { name: string; type: CType }[]): StructType {
  let offset = 0;
  let align = 1;
  const fields = members.map((member) => {
    const a = alignOf(member.type);
    offset = Math.ceil(offset / a) * a;
    const field = { ...member, offset };
    offset += sizeOf(member.type);
    align = Math.max(align, a);
    return field;
  });
  return { kind: "struct", name, fields, size: Math.ceil(offset / align) * align, align };
}

/** ISO C11 6.7.2.1: every union member starts at offset 0; size rounds max member up to max alignment. */
export function layoutUnion(name: string, members: { name: string; type: CType }[]): UnionType {
  let align = 1;
  let raw = 0;
  const fields = members.map((member) => {
    align = Math.max(align, alignOf(member.type));
    raw = Math.max(raw, sizeOf(member.type));
    return { ...member, offset: 0 };
  });
  return { kind: "union", name, fields, size: Math.ceil(raw / align) * align, align };
}

export function typeName(t: CType): string {
  switch (t.kind) {
    case "void":
      return "void";
    case "bool":
      return "bool";
    case "int":
    case "float":
      return t.name;
    case "pointer":
      return t.to.kind === "fn"
        ? `${typeName(t.to.ret)} (*)(${t.to.params.map(typeName).join(", ") || "void"})`
        : `${typeName(t.to)} *`;
    case "fn":
      return `${typeName(t.ret)} (${t.params.map(typeName).join(", ") || "void"})`;
    case "array":
      return `${typeName(t.of)}[${t.length}]`;
    case "struct":
    case "union":
      return t.name;
    case "string":
      return "String";
    case "object":
      return t.name;
  }
}

export const isArithmetic = (t: CType): boolean =>
  t.kind === "int" || t.kind === "float" || t.kind === "bool";

export const isCharType = (t: CType): boolean =>
  t.kind === "int" && t.size === 1 && t.name.endsWith("char");

/** Integer promotion: anything narrower than int becomes int. */
export function promote(t: CType): CType {
  if (t.kind === "bool" || (t.kind === "int" && t.size < 4)) return T.int;
  return t;
}

/** Usual arithmetic conversions; long and int share 4 B, and unsigned wins at equal width. */
export function usualArithmetic(a: CType, b: CType): CType {
  const x = promote(a);
  const y = promote(b);
  if (x.kind === "float" || y.kind === "float") {
    return (x.kind === "float" && x.size === 8) || (y.kind === "float" && y.size === 8)
      ? T.double
      : T.float;
  }
  const unsigned = (x.kind === "int" && !x.signed) || (y.kind === "int" && !y.signed);
  const isLong = (t: CType) => t.kind === "int" && t.name.includes("long");
  if (isLong(x) || isLong(y)) return unsigned ? T.ulong : T.long;
  if (unsigned) return x.kind === "int" && !x.signed ? x : y;
  return T.int;
}

/** Converts a mathematical value into the range of `t` the way GCC does (integers wrap modulo 2ⁿ). */
export function convert(n: number, t: CType): number {
  if (t.kind === "bool") return n !== 0 ? 1 : 0;
  if (t.kind === "float") return t.size === 4 ? Math.fround(n) : n;
  if (t.kind !== "int" || !Number.isFinite(n)) return t.kind === "int" ? 0 : n;
  const span = 2 ** (t.size * 8);
  const wrapped = ((Math.trunc(n) % span) + span) % span;
  return t.signed && wrapped >= span / 2 ? wrapped - span : wrapped;
}

/** Little-endian object representation of a scalar, as the Memory Visualizer shows it. */
export function encode(t: CType, n: number): number[] {
  const size = sizeOf(t);
  const view = new DataView(new ArrayBuffer(size));
  if (t.kind === "float") {
    if (size === 4) view.setFloat32(0, n, true);
    else view.setFloat64(0, n, true);
  } else if (size === 1)
    view.setUint8(0, convert(n, { kind: "int", name: "", size: 1, signed: false }));
  else if (size === 2)
    view.setUint16(0, convert(n, { kind: "int", name: "", size: 2, signed: false }), true);
  else view.setUint32(0, n >>> 0, true);
  return [...new Uint8Array(view.buffer)];
}

export function decode(t: CType, bytes: number[]): number {
  const view = new DataView(new Uint8Array(bytes).buffer);
  if (t.kind === "float") return t.size === 4 ? view.getFloat32(0, true) : view.getFloat64(0, true);
  const raw = bytes.reduceRight((acc, byte) => acc * 256 + byte, 0);
  return convert(raw, t);
}
