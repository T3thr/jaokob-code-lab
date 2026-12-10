import type { CType } from "./types.ts";

interface At {
  line: number;
  col: number;
}

export type Expr = At &
  (
    | { kind: "num"; value: number; type: CType }
    | { kind: "str"; value: string }
    | { kind: "ident"; name: string }
    | { kind: "unary"; op: "-" | "+" | "!" | "~" | "&"; operand: Expr }
    | { kind: "update"; op: "++" | "--"; prefix: boolean; operand: Expr }
    | { kind: "binary"; op: string; left: Expr; right: Expr }
    | { kind: "assign"; op: string; target: Expr; value: Expr }
    | { kind: "ternary"; cond: Expr; then: Expr; otherwise: Expr }
    | { kind: "call"; callee: string; args: Expr[] }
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
    | { kind: "doWhile"; body: Stmt; cond: Expr; condLine: number }
    | { kind: "for"; init?: Stmt; cond?: Expr; update?: Expr; body: Stmt }
    | { kind: "switch"; expr: Expr; body: Stmt[] }
    | { kind: "case"; value: Expr }
    | { kind: "default" }
    | { kind: "break" }
    | { kind: "continue" }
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
  /** null for a prototype that was never defined. */
  body: Stmt[] | null;
  endLine: number;
  /** First prototype or definition line; C requires it before any call. */
  declLine: number;
}

export interface Program {
  functions: Map<string, FunctionDef>;
  globals: VarDecl[];
}
