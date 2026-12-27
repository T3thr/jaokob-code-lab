import type { CType } from "./types.ts";

interface At {
  line: number;
  col: number;
  file?: string;
}

export type Expr = At &
  (
    | { kind: "num"; value: number; type: CType }
    | { kind: "str"; value: string }
    | { kind: "ident"; name: string }
    | { kind: "unary"; op: "-" | "+" | "!" | "~" | "&" | "*"; operand: Expr }
    | { kind: "update"; op: "++" | "--"; prefix: boolean; operand: Expr }
    | { kind: "binary"; op: string; left: Expr; right: Expr }
    | { kind: "assign"; op: string; target: Expr; value: Expr }
    | { kind: "ternary"; cond: Expr; then: Expr; otherwise: Expr }
    /** `callee` names a function, builtin or object method ("Serial.print"); `target` is the callee
     *  expression when it may be a function pointer (`cb(x)` through a variable, `ops[i](a, b)`). */
    | { kind: "call"; callee: string; args: Expr[]; target?: Expr }
    | { kind: "index"; target: Expr; index: Expr }
    | { kind: "member"; target: Expr; field: string }
    | { kind: "cast"; type: CType; operand: Expr }
    | { kind: "sizeofType"; type: CType }
    | { kind: "sizeofExpr"; operand: Expr }
  );

export type Initializer = Expr | (At & { kind: "initList"; items: Initializer[] });

export interface VarDecl extends At {
  name: string;
  type: CType;
  isConst: boolean;
  /** A `static` local keeps one zero-initialized object across calls; file-scope static stays TU-local. */
  isStatic?: boolean;
  /** An `extern` declaration refers to a definition in another translation unit. */
  isExtern?: boolean;
  /** Optional constructor arguments on Arduino/IoT objects, e.g. `WebServer server(80);`. */
  ctorArgs?: Expr[];
  /** Array length written as an expression (`int a[N]`); resolved when the declaration runs. */
  lengthExpr?: Expr;
  init?: Initializer;
}

export type Stmt = At &
  (
    | { kind: "block"; body: Stmt[] }
    | { kind: "decl"; decls: VarDecl[] }
    | { kind: "expr"; expr: Expr }
    | { kind: "if"; cond: Expr; then: Stmt; otherwise?: Stmt }
    | { kind: "while"; cond: Expr; body: Stmt }
    | { kind: "doWhile"; body: Stmt; cond: Expr; condLine: number; condCol: number }
    | { kind: "for"; init?: Stmt; cond?: Expr; update?: Expr; body: Stmt }
    | { kind: "switch"; expr: Expr; body: Stmt[] }
    | { kind: "case"; value: Expr }
    | { kind: "default" }
    | { kind: "break" }
    | { kind: "continue" }
    | { kind: "label"; name: string; stmt: Stmt }
    | { kind: "goto"; label: string }
    | { kind: "return"; value?: Expr }
    | { kind: "empty" }
  );

export interface Param {
  name: string;
  type: CType;
}

export interface FunctionDef extends At {
  name: string;
  returnType: CType;
  params: Param[];
  isStatic?: boolean;
  /** null for a prototype that was never defined. */
  body: Stmt[] | null;
  endLine: number;
  /** First prototype or definition line; C requires it before any call. */
  declLine: number;
}

/** A global `LiquidCrystal_I2C lcd(0x27, 16, 2);` object (Arduino sketches only). */
export interface LcdDevice extends At {
  address: number;
  columns: number;
  rows: number;
}

export interface Program {
  functions: Map<string, FunctionDef>;
  globals: VarDecl[];
  lcds: Map<string, LcdDevice>;
  /** Virtual pin (0..15) → synthetic function name registered via BLYNK_WRITE(Vx). */
  blynkHandlers: Map<number, string>;
}
