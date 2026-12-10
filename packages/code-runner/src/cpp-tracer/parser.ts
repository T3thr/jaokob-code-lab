import type { DiagnosticItem } from "../core/port.ts";
import type { Expr, Initializer, Param, Program, Stmt, VarDecl } from "./ast.ts";
import type { Token } from "./lexer.ts";
import { type CType, layoutStruct, NAMED_TYPES, sizeOf, T, typeName } from "./types.ts";

const SPECIFIER_WORDS = new Set([
  "void",
  "char",
  "short",
  "int",
  "long",
  "float",
  "double",
  "signed",
  "unsigned",
  "bool",
  "_Bool",
]);
const QUALIFIERS = new Set(["const", "volatile"]);
// shortcut: no static/enum/union/goto/pointers; add pointers with Stage 4, static and enum with Stage 5 (FSM state and named states), union with Stage 6 (protocol frames); goto stays out unless a lesson needs it
const UNSUPPORTED = new Set([
  "static",
  "extern",
  "enum",
  "union",
  "goto",
  "register",
  "auto",
  "inline",
]);
const KEYWORDS = new Set([
  ...SPECIFIER_WORDS,
  ...QUALIFIERS,
  ...UNSUPPORTED,
  "if",
  "else",
  "switch",
  "case",
  "default",
  "for",
  "while",
  "do",
  "break",
  "continue",
  "return",
  "struct",
  "typedef",
  "sizeof",
  "true",
  "false",
]);
const ASSIGN_OPS = new Set(["=", "+=", "-=", "*=", "/=", "%=", "<<=", ">>=", "&=", "|=", "^="]);
const BINARY_PRECEDENCE: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "|": 3,
  "^": 4,
  "&": 5,
  "==": 6,
  "!=": 6,
  "<": 7,
  "<=": 7,
  ">": 7,
  ">=": 7,
  "<<": 8,
  ">>": 8,
  "+": 9,
  "-": 9,
  "*": 10,
  "/": 10,
  "%": 10,
};

/** Statement, expression and initializer nesting limit (C11 5.2.4.1 asks for at least 63 levels). */
export const MAX_NESTING = 512;

class ParseError extends Error {
  readonly diagnostic: DiagnosticItem;
  constructor(diagnostic: DiagnosticItem) {
    super(diagnostic.message);
    this.diagnostic = diagnostic;
  }
}

const describe = (token: Token) => (token.kind === "eof" ? "end of input" : `'${token.text}'`);

/**
 * Recursive-descent parser for the Stage 0–3 C subset; stops at the first syntax error, gcc style.
 * `cxx` (Arduino sketches are C++) types 'A' as char and true/false as bool, where C uses int.
 */
export function parse(
  tokens: Token[],
  diagnostics: DiagnosticItem[],
  cxx: boolean,
): Program | null {
  let pos = 0;
  const typedefs = new Map<string, CType>();
  const structs = new Map<string, CType>();
  const program: Program = { functions: new Map(), globals: [] };

  const peek = (offset = 0): Token => tokens[Math.min(pos + offset, tokens.length - 1)] as Token;
  const next = (): Token => {
    const token = peek();
    if (pos < tokens.length - 1) pos++;
    return token;
  };
  const isPunct = (text: string, token = peek()) => token.kind === "punct" && token.text === text;
  const isWord = (text: string, token = peek()) => token.kind === "ident" && token.text === text;
  const fail = (message: string, token = peek(), code = "syntax"): never => {
    throw new ParseError({ severity: "error", code, message, line: token.line, column: token.col });
  };
  // Nesting depth bounds the JS recursion of this parser, the interpreter and the AST walkers alike.
  let depth = 0;
  const descend = () => {
    if (++depth > MAX_NESTING) {
      fail(
        `code nests more than ${MAX_NESTING} levels deep (split the expression or block into smaller statements)`,
        peek(),
        "nesting-limit",
      );
    }
  };
  const nested = <T>(parseInner: () => T): T => {
    descend();
    const result = parseInner();
    depth--;
    return result;
  };
  const accept = (text: string): boolean => {
    if (isPunct(text) || isWord(text)) {
      next();
      return true;
    }
    return false;
  };
  const expect = (text: string): Token => {
    if (isPunct(text) || isWord(text)) return next();
    // gcc points a missing ';' at the end of the statement it belongs to, not at the next line.
    if (text === ";" && pos > 0) {
      const previous = tokens[pos - 1] as Token;
      fail(`expected ';' before ${describe(peek())}`, {
        ...previous,
        col: previous.col + previous.text.length,
      });
    }
    return fail(`expected '${text}' before ${describe(peek())}`);
  };
  const identifier = (what: string): Token => {
    const token = peek();
    if (token.kind !== "ident" || KEYWORDS.has(token.text))
      fail(`expected ${what} before ${describe(token)}`);
    return next();
  };

  const isTypeStart = (token = peek()): boolean =>
    token.kind === "ident" &&
    (SPECIFIER_WORDS.has(token.text) ||
      QUALIFIERS.has(token.text) ||
      token.text === "struct" ||
      typedefs.has(token.text) ||
      (NAMED_TYPES.has(token.text) && !KEYWORDS.has(token.text)));

  const checkSupported = (token = peek()) => {
    if (token.kind === "ident" && UNSUPPORTED.has(token.text)) {
      fail(`'${token.text}' is not supported by the Tier A tracer yet`, token, "unsupported");
    }
  };

  /** Evaluates integer constant expressions (array sizes, case labels in struct fields). */
  const constFold = (e: Expr): number | undefined => {
    switch (e.kind) {
      case "num":
        return e.value;
      case "sizeofType":
        return sizeOf(e.type);
      case "cast":
        return constFold(e.operand);
      case "unary": {
        const v = constFold(e.operand);
        if (v === undefined) return undefined;
        return e.op === "-"
          ? -v
          : e.op === "+"
            ? v
            : e.op === "~"
              ? ~v
              : e.op === "!"
                ? Number(!v)
                : undefined;
      }
      case "binary": {
        const a = constFold(e.left);
        const b = constFold(e.right);
        if (a === undefined || b === undefined) return undefined;
        const ops: Record<string, () => number> = {
          "+": () => a + b,
          "-": () => a - b,
          "*": () => a * b,
          "/": () => Math.trunc(a / b),
          "%": () => a % b,
          "<<": () => a * 2 ** b,
          ">>": () => Math.floor(a / 2 ** b),
        };
        return b === 0 && (e.op === "/" || e.op === "%") ? undefined : ops[e.op]?.();
      }
      default:
        return undefined;
    }
  };

  function parseTypeSpec(): { type: CType; isConst: boolean } {
    let isConst = false;
    const words: string[] = [];
    let base: CType | undefined;
    const start = peek();
    for (;;) {
      const token = peek();
      checkSupported(token);
      if (token.kind !== "ident") break;
      if (QUALIFIERS.has(token.text)) {
        isConst ||= token.text === "const";
        next();
      } else if (token.text === "struct" && !base && words.length === 0) {
        next();
        base = parseStructSpec();
      } else if (SPECIFIER_WORDS.has(token.text) && !base) {
        words.push(next().text);
      } else if (
        !base &&
        words.length === 0 &&
        (typedefs.has(token.text) || NAMED_TYPES.has(token.text))
      ) {
        base = typedefs.get(token.text) ?? NAMED_TYPES.get(token.text);
        next();
      } else break;
    }
    if (base) return { type: base, isConst };
    if (words.length === 0) fail(`expected a type before ${describe(start)}`, start);
    if (words.filter((w) => w === "long").length > 1) {
      fail(
        "long long is not supported by the Tier A tracer (32-bit types only)",
        start,
        "unsupported",
      );
    }
    const type = NAMED_TYPES.get([...words].sort().join(" "));
    if (!type) fail(`invalid type '${words.join(" ")}'`, start);
    return { type: type as CType, isConst };
  }

  function parseStructSpec(): CType {
    return nested(parseStructBody);
  }

  function parseStructBody(): CType {
    const tagToken =
      peek().kind === "ident" && !isPunct("{") ? identifier("a struct name") : undefined;
    const tag = tagToken?.text;
    if (!accept("{")) {
      const known = tag ? structs.get(tag) : undefined;
      if (!known)
        fail(`unknown struct '${tag ?? ""}' (define its fields before using it)`, tagToken);
      return known as CType;
    }
    const members: Param[] = [];
    while (!accept("}")) {
      const { type } = parseTypeSpec();
      do {
        const field = parseDeclarator(type, true);
        if (members.some((m) => m.name === field.name)) fail(`duplicate member '${field.name}'`);
        members.push({ name: field.name, type: field.type });
      } while (accept(","));
      expect(";");
    }
    const struct = layoutStruct(tag ?? "struct <anonymous>", members);
    if (tag) structs.set(tag, struct);
    return struct;
  }

  /** name plus array suffixes; `[]` stays length -1 until an initializer or parameter decides it. */
  function parseDeclarator(base: CType, needsConstSize: boolean) {
    if (isPunct("*"))
      fail(
        "pointer declarations arrive with Stage 4 (not supported by the Tier A tracer yet)",
        peek(),
        "unsupported",
      );
    const nameToken = identifier("an identifier");
    const dims: { length: number; expr?: Expr }[] = [];
    while (accept("[")) {
      if (accept("]")) {
        dims.push({ length: -1 });
        continue;
      }
      const sizeToken = peek();
      const expr = parseExpr();
      expect("]");
      const folded = constFold(expr);
      if (folded === undefined && (needsConstSize || dims.length > 0))
        fail("array size must be an integer constant", sizeToken);
      if (folded !== undefined && folded <= 0)
        fail(`size of array '${nameToken.text}' must be greater than zero`, sizeToken);
      dims.push(folded === undefined ? { length: -1, expr } : { length: folded });
    }
    let type = base;
    for (let k = dims.length - 1; k >= 0; k--)
      type = { kind: "array", of: type, length: dims[k]?.length ?? -1 };
    return { name: nameToken.text, type, nameToken, lengthExpr: dims[0]?.expr };
  }

  function parseInitializer(): Initializer {
    return nested(parseInitializerBody);
  }

  function parseInitializerBody(): Initializer {
    const open = peek();
    if (!accept("{")) return parseAssignment();
    const items: Initializer[] = [];
    while (!accept("}")) {
      items.push(parseInitializer());
      if (!accept(",")) {
        expect("}");
        break;
      }
    }
    return { kind: "initList", items, line: open.line, col: open.col };
  }

  function parseDeclarations(base: { type: CType; isConst: boolean }): VarDecl[] {
    const decls: VarDecl[] = [];
    let declarator = parseDeclarator(base.type, false);
    for (;;) {
      if (base.type.kind === "void")
        fail(`variable '${declarator.name}' declared void`, declarator.nameToken);
      const decl: VarDecl = {
        name: declarator.name,
        type: declarator.type,
        isConst: base.isConst,
        line: declarator.nameToken.line,
        col: declarator.nameToken.col,
      };
      if (declarator.lengthExpr) decl.lengthExpr = declarator.lengthExpr;
      if (accept("=")) decl.init = parseInitializer();
      decls.push(decl);
      if (!accept(",")) break;
      declarator = parseDeclarator(base.type, false);
    }
    expect(";");
    return decls;
  }

  function parseParams(): Param[] {
    expect("(");
    if (accept(")")) return [];
    if (isWord("void") && isPunct(")", peek(1))) {
      next();
      next();
      return [];
    }
    const params: Param[] = [];
    do {
      const { type } = parseTypeSpec();
      const named = peek().kind === "ident" && !KEYWORDS.has(peek().text);
      const declarator = named ? parseDeclarator(type, false) : { name: "", type };
      // C adjusts an array parameter to a pointer to its element (C11 6.7.6.3).
      const adjusted: CType =
        declarator.type.kind === "array"
          ? { kind: "pointer", to: declarator.type.of }
          : declarator.type;
      if (adjusted.kind === "void") fail("parameter has void type");
      params.push({ name: declarator.name, type: adjusted });
    } while (accept(","));
    expect(")");
    return params;
  }

  function parseFunction(returnType: CType, nameToken: Token): void {
    const params = parseParams();
    const previous = program.functions.get(nameToken.text);
    const declLine = previous?.declLine ?? nameToken.line;
    if (accept(";")) {
      if (!previous) {
        program.functions.set(nameToken.text, {
          name: nameToken.text,
          returnType,
          params,
          body: null,
          line: nameToken.line,
          col: nameToken.col,
          endLine: nameToken.line,
          declLine,
        });
      }
      return;
    }
    if (previous?.body)
      fail(
        `redefinition of '${nameToken.text}' (first defined on line ${previous.line})`,
        nameToken,
      );
    if (
      previous &&
      (previous.params.length !== params.length ||
        typeName(previous.returnType) !== typeName(returnType))
    ) {
      fail(
        `conflicting types for '${nameToken.text}' (prototype on line ${previous.line})`,
        nameToken,
      );
    }
    const body = parseBlock();
    program.functions.set(nameToken.text, {
      name: nameToken.text,
      returnType,
      params,
      body,
      line: nameToken.line,
      col: nameToken.col,
      endLine: (tokens[pos - 1] as Token).line,
      declLine,
    });
  }

  function parseTypedef(): void {
    const base = parseTypeSpec();
    const declarator = parseDeclarator(base.type, true);
    typedefs.set(declarator.name, declarator.type);
    expect(";");
  }

  function parseExternal(): void {
    if (accept("typedef")) {
      parseTypedef();
      return;
    }
    const base = parseTypeSpec();
    if (accept(";")) return;
    if (isPunct("*")) parseDeclarator(base.type, false);
    const nameToken = identifier("an identifier");
    if (isPunct("(")) {
      parseFunction(base.type, nameToken);
      return;
    }
    pos--;
    program.globals.push(...parseDeclarations(base));
  }

  function parseBlock(): Stmt[] {
    expect("{");
    const body: Stmt[] = [];
    while (!isPunct("}")) {
      if (peek().kind === "eof") fail("expected '}' at end of input");
      body.push(parseStatement());
    }
    next();
    return body;
  }

  function parseStatement(): Stmt {
    return nested(parseStatementBody);
  }

  function parseStatementBody(): Stmt {
    const token = peek();
    const at = { line: token.line, col: token.col };
    checkSupported(token);
    if (isPunct("{")) return { kind: "block", body: parseBlock(), ...at };
    if (isPunct(";")) {
      next();
      return { kind: "empty", ...at };
    }
    if (token.kind === "ident") {
      switch (token.text) {
        case "if": {
          next();
          expect("(");
          const cond = parseExpr();
          expect(")");
          const then = parseStatement();
          const stmt: Extract<Stmt, { kind: "if" }> = { kind: "if", cond, then, ...at };
          if (accept("else")) stmt.otherwise = parseStatement();
          return stmt;
        }
        case "while": {
          next();
          expect("(");
          const cond = parseExpr();
          expect(")");
          return { kind: "while", cond, body: parseStatement(), ...at };
        }
        case "do": {
          next();
          const body = parseStatement();
          const whileToken = expect("while");
          expect("(");
          const cond = parseExpr();
          expect(")");
          expect(";");
          return { kind: "doWhile", body, cond, condLine: whileToken.line, ...at };
        }
        case "for": {
          next();
          expect("(");
          const stmt: Extract<Stmt, { kind: "for" }> = {
            kind: "for",
            body: { kind: "empty", ...at },
            ...at,
          };
          if (!accept(";")) {
            stmt.init = isTypeStart()
              ? { kind: "decl", decls: parseDeclarations(parseTypeSpec()), ...at }
              : { kind: "expr", expr: parseExprThen(";"), ...at };
          }
          if (!isPunct(";")) stmt.cond = parseExpr();
          expect(";");
          if (!isPunct(")")) stmt.update = parseExpr();
          expect(")");
          stmt.body = parseStatement();
          return stmt;
        }
        case "switch": {
          next();
          expect("(");
          const expr = parseExpr();
          expect(")");
          return { kind: "switch", expr, body: parseBlock(), ...at };
        }
        case "case": {
          next();
          const value = parseTernary();
          expect(":");
          return { kind: "case", value, ...at };
        }
        case "default":
          next();
          expect(":");
          return { kind: "default", ...at };
        case "break":
        case "continue": {
          next();
          expect(";");
          return token.text === "break" ? { kind: "break", ...at } : { kind: "continue", ...at };
        }
        case "return": {
          next();
          if (accept(";")) return { kind: "return", ...at };
          return { kind: "return", value: parseExprThen(";"), ...at };
        }
        case "else":
          return fail("'else' without a previous 'if'");
        case "typedef":
          return fail(
            "typedef inside a function is not supported by the Tier A tracer",
            token,
            "unsupported",
          );
      }
      if (isTypeStart()) return { kind: "decl", decls: parseDeclarations(parseTypeSpec()), ...at };
      if (!KEYWORDS.has(token.text) && peek(1).kind === "ident" && !KEYWORDS.has(peek(1).text)) {
        fail(`unknown type name '${token.text}'`, token);
      }
    }
    return { kind: "expr", expr: parseExprThen(";"), ...at };
  }

  function parseExprThen(terminator: string): Expr {
    const expr = parseExpr();
    expect(terminator);
    return expr;
  }

  function parseExpr(): Expr {
    return parseAssignment();
  }

  function parseAssignment(): Expr {
    return nested(parseAssignmentBody);
  }

  function parseAssignmentBody(): Expr {
    const target = parseTernary();
    const op = peek();
    if (op.kind !== "punct" || !ASSIGN_OPS.has(op.text)) return target;
    if (target.kind !== "ident" && target.kind !== "index" && target.kind !== "member") {
      fail("lvalue required as left operand of assignment", op);
    }
    next();
    return {
      kind: "assign",
      op: op.text,
      target,
      value: parseAssignment(),
      line: op.line,
      col: op.col,
    };
  }

  function parseTernary(): Expr {
    const cond = parseBinary(1);
    const q = peek();
    if (!accept("?")) return cond;
    const then = parseExpr();
    expect(":");
    return { kind: "ternary", cond, then, otherwise: parseTernary(), line: q.line, col: q.col };
  }

  function parseBinary(minPrecedence: number): Expr {
    let left = parseUnary();
    // Each operator deepens the left spine that eval() later recurses down, so it counts as nesting.
    let chain = 0;
    for (;;) {
      const op = peek();
      const precedence = op.kind === "punct" ? BINARY_PRECEDENCE[op.text] : undefined;
      if (precedence === undefined || precedence < minPrecedence) {
        depth -= chain;
        return left;
      }
      descend();
      chain++;
      next();
      const right = parseBinary(precedence + 1);
      left = { kind: "binary", op: op.text, left, right, line: op.line, col: op.col };
    }
  }

  function parseUnary(): Expr {
    return nested(parseUnaryBody);
  }

  function parseUnaryBody(): Expr {
    const token = peek();
    const at = { line: token.line, col: token.col };
    if (isPunct("++") || isPunct("--")) {
      next();
      return {
        kind: "update",
        op: token.text as "++" | "--",
        prefix: true,
        operand: parseUnary(),
        ...at,
      };
    }
    if (isPunct("-") || isPunct("+") || isPunct("!") || isPunct("~") || isPunct("&")) {
      next();
      return {
        kind: "unary",
        op: token.text as "-" | "+" | "!" | "~" | "&",
        operand: parseUnary(),
        ...at,
      };
    }
    if (isPunct("*"))
      fail(
        "pointer dereference arrives with Stage 4 (not supported by the Tier A tracer yet)",
        token,
        "unsupported",
      );
    if (isWord("sizeof")) {
      next();
      if (isPunct("(") && isTypeStart(peek(1))) {
        next();
        const type = parseTypeName();
        expect(")");
        return { kind: "sizeofType", type, ...at };
      }
      return { kind: "sizeofExpr", operand: parseUnary(), ...at };
    }
    if (isPunct("(") && isTypeStart(peek(1))) {
      next();
      const type = parseTypeName();
      expect(")");
      return { kind: "cast", type, operand: parseUnary(), ...at };
    }
    return parsePostfix();
  }

  function parseTypeName(): CType {
    const { type } = parseTypeSpec();
    if (isPunct("*"))
      fail(
        "pointer types arrive with Stage 4 (not supported by the Tier A tracer yet)",
        peek(),
        "unsupported",
      );
    return type;
  }

  function parsePostfix(): Expr {
    let expr = parsePrimary();
    for (;;) {
      const token = peek();
      const at = { line: token.line, col: token.col };
      if (accept("[")) {
        const index = parseExpr();
        expect("]");
        expr = { kind: "index", target: expr, index, ...at };
      } else if (accept(".")) {
        expr = { kind: "member", target: expr, field: identifier("a member name").text, ...at };
      } else if (isPunct("->")) {
        fail("'->' needs pointers, which arrive with Stage 4", token, "unsupported");
      } else if (isPunct("(")) {
        const callee =
          expr.kind === "ident"
            ? expr.name
            : expr.kind === "member" && expr.target.kind === "ident"
              ? `${expr.target.name}.${expr.field}`
              : fail("called object is not a function", token);
        next();
        const args: Expr[] = [];
        if (!accept(")")) {
          do args.push(parseAssignment());
          while (accept(","));
          expect(")");
        }
        expr = { kind: "call", callee, args, line: expr.line, col: expr.col };
      } else if (isPunct("++") || isPunct("--")) {
        next();
        expr = {
          kind: "update",
          op: token.text as "++" | "--",
          prefix: false,
          operand: expr,
          ...at,
        };
      } else return expr;
    }
  }

  function parsePrimary(): Expr {
    const token = next();
    const at = { line: token.line, col: token.col };
    switch (token.kind) {
      case "number":
        return { kind: "num", value: token.value, type: token.type, ...at };
      case "char":
        return { kind: "num", value: token.value, type: cxx ? T.char : T.int, ...at };
      case "string": {
        let value = token.value;
        while (peek().kind === "string")
          value += (next() as Extract<Token, { kind: "string" }>).value;
        return { kind: "str", value, ...at };
      }
      case "ident":
        if (token.text === "true" || token.text === "false") {
          return {
            kind: "num",
            value: token.text === "true" ? 1 : 0,
            type: cxx ? T.bool : T.int,
            ...at,
          };
        }
        if (KEYWORDS.has(token.text))
          return fail(`expected expression before '${token.text}'`, token);
        return { kind: "ident", name: token.text, ...at };
      case "punct":
        if (token.text === "(") {
          const expr = parseExpr();
          expect(")");
          return expr;
        }
        return fail(`expected expression before ${describe(token)}`, token);
      default:
        return fail(`expected expression before ${describe(token)}`, token);
    }
  }

  try {
    while (peek().kind !== "eof") parseExternal();
    return program;
  } catch (error) {
    if (!(error instanceof ParseError)) throw error;
    diagnostics.push(error.diagnostic);
    return null;
  }
}
