import { NU_COMPAT, STRICT_REJECT } from "../core/nu-compat.ts";
import type { DiagnosticItem } from "../core/port.ts";
import type { Expr, Initializer, Param, Program, Stmt, VarDecl } from "./ast.ts";
import type { Token } from "./lexer.ts";
import { type CType, layoutStruct, layoutUnion, NAMED_TYPES, type NetObjectKind, sizeOf, T, typeName } from "./types.ts";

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
const UNSUPPORTED = new Set(["register", "auto", "inline"]);
const NET_OBJECT_NAMES = new Set<NetObjectKind>([
  "WiFiClient",
  "WiFiClientSecure",
  "HTTPClient",
  "WebServer",
  "PubSubClient",
  "BlynkTimer",
  "BlynkParam",
]);
export const KEYWORDS: ReadonlySet<string> = new Set([
  ...SPECIFIER_WORDS,
  ...QUALIFIERS,
  ...UNSUPPORTED,
  "static",
  "extern",
  "enum",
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
  "union",
  "goto",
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
 * Recursive-descent parser for the Stage 0–6 C subset; stops at the first syntax error, gcc style.
 * `cxx` (Arduino sketches are C++) types 'A' as char and true/false as bool, where C uses int.
 * `nuCompat` accepts the NU 303203 manual's implicit-int `main()` with a warning.
 */
export function parse(
  tokens: Token[],
  diagnostics: DiagnosticItem[],
  cxx: boolean,
  nuCompat = false,
): Program | null {
  let pos = 0;
  const typedefs = new Map<string, CType>();
  const structs = new Map<string, CType>();
  const unions = new Map<string, CType>();
  const enums = new Map<string, CType>();
  if (cxx) {
    typedefs.set("byte", T.uint8);
    typedefs.set("esp_err_t", T.int);
    typedefs.set("esp_now_send_status_t", T.int);
    const macArr: CType = { kind: "array", of: T.uint8, length: 6 };
    typedefs.set(
      "esp_now_peer_info_t",
      layoutStruct("esp_now_peer_info_t", [
        { name: "peer_addr", type: macArr },
        { name: "channel", type: T.uint8 },
        { name: "encrypt", type: T.bool },
      ]),
    );
    typedefs.set(
      "wifi_tx_info_t",
      layoutStruct("wifi_tx_info_t", [{ name: "des_addr", type: macArr }]),
    );
    typedefs.set(
      "esp_now_recv_info_t",
      layoutStruct("esp_now_recv_info_t", [
        { name: "src_addr", type: macArr },
        { name: "des_addr", type: macArr },
      ]),
    );
    for (const name of NET_OBJECT_NAMES) typedefs.set(name, { kind: "object", name });
  }
  /** Ordinary identifiers per block: an enumerator's value, or null for a variable that shadows one. */
  const scopes: Map<string, number | null>[] = [new Map()];
  const declare = (name: string, value: number | null) => scopes.at(-1)?.set(name, value);
  const enumerator = (name: string): number | undefined => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const scope = scopes[i] as Map<string, number | null>;
      if (scope.has(name)) return scope.get(name) ?? undefined;
    }
    return undefined;
  };
  const scoped = <R>(body: () => R): R => {
    scopes.push(new Map());
    try {
      return body();
    } finally {
      scopes.pop();
    }
  };
  /** Structs named before their body, so `struct Node *next;` can point at the struct being defined. */
  const incomplete = new Set<CType>();
  const program: Program = {
    functions: new Map(),
    globals: [],
    lcds: new Map(),
    blynkHandlers: new Map(),
  };

  const peek = (offset = 0): Token => tokens[Math.min(pos + offset, tokens.length - 1)] as Token;
  const next = (): Token => {
    const token = peek();
    if (pos < tokens.length - 1) pos++;
    return token;
  };
  const isPunct = (text: string, token = peek()) => token.kind === "punct" && token.text === text;
  const isWord = (text: string, token = peek()) => token.kind === "ident" && token.text === text;
  const fail = (message: string, token = peek(), code = "syntax"): never => {
    throw new ParseError({
      severity: "error",
      code,
      message,
      line: token.line,
      column: token.col,
      ...(token.file && { file: token.file }),
    });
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
      token.text === "union" ||
      token.text === "enum" ||
      token.text === "static" ||
      token.text === "extern" ||
      (cxx && token.text === "String" && !isPunct("(", peek(1))) ||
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

  function parseTypeSpec(): {
    type: CType;
    isConst: boolean;
    isStatic: boolean;
    isExtern: boolean;
  } {
    let isConst = false;
    let isStatic = false;
    let isExtern = false;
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
      } else if (token.text === "static") {
        isStatic = true;
        next();
      } else if (token.text === "extern") {
        isExtern = true;
        next();
      } else if (token.text === "struct" && !base && words.length === 0) {
        next();
        base = parseRecordSpec("struct");
      } else if (token.text === "union" && !base && words.length === 0) {
        next();
        base = parseRecordSpec("union");
      } else if (token.text === "enum" && !base && words.length === 0) {
        next();
        base = parseEnumSpec();
      } else if (SPECIFIER_WORDS.has(token.text) && !base) {
        words.push(next().text);
      } else if (
        cxx &&
        token.text === "String" &&
        !base &&
        words.length === 0 &&
        !isPunct("(", peek(1))
      ) {
        base = T.arduinoString;
        next();
      } else if (
        !base &&
        words.length === 0 &&
        (typedefs.has(token.text) || NAMED_TYPES.has(token.text))
      ) {
        base = typedefs.get(token.text) ?? NAMED_TYPES.get(token.text);
        next();
      } else break;
    }
    if (base) return { type: base, isConst, isStatic, isExtern };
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
    return { type: type as CType, isConst, isStatic, isExtern };
  }

  function parseRecordSpec(kind: "struct" | "union"): CType {
    return nested(() => parseRecordBody(kind));
  }

  function parseRecordBody(kind: "struct" | "union"): CType {
    const table = kind === "struct" ? structs : unions;
    const layout = kind === "struct" ? layoutStruct : layoutUnion;
    const tagToken =
      peek().kind === "ident" && !isPunct("{") ? identifier(`a ${kind} name`) : undefined;
    const tag = tagToken?.text;
    const known = tag ? table.get(tag) : undefined;
    if (!accept("{")) {
      if (known) return known;
      if (!tag) return fail(`expected '{' after '${kind}'`);
      const forward = layout(tag, []);
      table.set(tag, forward);
      incomplete.add(forward);
      return forward;
    }
    // A forward-declared struct or union is completed in place, so earlier pointers see the fields.
    const record = known && incomplete.has(known) ? known : layout(tag ?? "", []);
    if (tag) table.set(tag, record);
    // In C++ (Arduino sketches) the tag alone names the type: `Output OUTPUTS[]`.
    if (tag && cxx) typedefs.set(tag, record);
    incomplete.add(record);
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
    Object.assign(record, layout(tag ?? `${kind} <anonymous>`, members));
    incomplete.delete(record);
    return record;
  }

  function parseEnumSpec(): CType {
    const tagToken =
      peek().kind === "ident" && !isPunct("{") ? identifier("an enum name") : undefined;
    const tag = tagToken?.text;
    if (!accept("{")) {
      const known = tag ? enums.get(tag) : undefined;
      if (!known)
        fail(`unknown enum '${tag ?? ""}' (define its constants before using it)`, tagToken);
      return known as CType;
    }
    // C11 6.7.2.2: enumerators are int constants and an enum object is int-sized.
    const type: CType = {
      kind: "int",
      name: `enum ${tag ?? "<anonymous>"}`,
      size: 4,
      signed: true,
    };
    let value = 0;
    while (!accept("}")) {
      const name = identifier("an enumerator name");
      if (scopes.at(-1)?.has(name.text)) fail(`redeclaration of '${name.text}'`, name);
      if (accept("=")) {
        const at = peek();
        const folded = constFold(parseTernary());
        if (folded === undefined)
          fail(`enumerator value for '${name.text}' is not an integer constant`, at);
        value = folded as number;
      }
      declare(name.text, value++);
      if (!accept(",")) {
        expect("}");
        break;
      }
    }
    if (tag) enums.set(tag, type);
    if (tag && cxx) typedefs.set(tag, type);
    return type;
  }

  /**
   * `*`s, name, array suffixes and the `(*name)(params)` form of function pointers; `[]` stays
   * length -1 until an initializer or parameter decides it. `abstract` allows no name (casts,
   * sizeof, unnamed parameters). `isConst` is the const of the object itself: after the last `*`
   * for a pointer, from the specifiers otherwise.
   */
  // shortcut: const before a `*` (const char *s) does not stop writes through the pointer, track pointee const when a lesson checks it
  function parseDeclarator(
    base: CType,
    needsConstSize: boolean,
    abstract = false,
    allowIncomplete = false,
  ) {
    let type = base;
    let pointerConst: boolean | undefined;
    const pointers = () => {
      while (accept("*")) {
        type = { kind: "pointer", to: type };
        pointerConst = false;
        while (isWord("const") || isWord("volatile")) {
          // Consume every qualifier: a `||=` would skip next() once const is seen and loop forever.
          const qualifier = next().text;
          if (qualifier === "const") pointerConst = true;
        }
      }
    };
    pointers();
    const group = isPunct("(") && isPunct("*", peek(1));
    const ret = type;
    if (group) {
      next();
      type = T.void;
      pointers();
    }
    const named = peek().kind === "ident" && !KEYWORDS.has(peek().text);
    const nameToken = abstract && !named ? peek() : identifier("an identifier");
    const name = abstract && !named ? "" : nameToken.text;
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
        fail(`size of array '${name}' must be greater than zero`, sizeToken);
      dims.push(folded === undefined ? { length: -1, expr } : { length: folded });
    }
    if (group) {
      // Inside the group `type` holds only the group's stars; rebuild them around the function.
      expect(")");
      const params = parseParams().map((p) => p.type);
      let stars = type;
      type = { kind: "fn", ret, params };
      while (stars.kind === "pointer") {
        type = { kind: "pointer", to: type };
        stars = stars.to;
      }
    }
    for (let k = dims.length - 1; k >= 0; k--)
      type = { kind: "array", of: type, length: dims[k]?.length ?? -1 };
    let object = type;
    while (object.kind === "array") object = object.of;
    if (!allowIncomplete && incomplete.has(object))
      fail(`unknown ${object.kind} '${typeName(object)}' (define its fields before using it)`, nameToken);
    const isConst = pointerConst ?? false;
    return {
      name,
      type,
      nameToken,
      lengthExpr: dims[0]?.expr,
      isConst,
      pointer: pointerConst !== undefined,
    };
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

  function parseDeclarations(base: {
    type: CType;
    isConst: boolean;
    isStatic: boolean;
    isExtern: boolean;
  }): VarDecl[] {
    const decls: VarDecl[] = [];
    let declarator = parseDeclarator(base.type, false);
    for (;;) {
      if (declarator.type.kind === "void")
        fail(`variable '${declarator.name}' declared void`, declarator.nameToken);
      const decl: VarDecl = {
        name: declarator.name,
        type: declarator.type,
        isConst: declarator.pointer ? declarator.isConst : base.isConst,
        line: declarator.nameToken.line,
        col: declarator.nameToken.col,
        ...(declarator.nameToken.file && { file: declarator.nameToken.file }),
      };
      if (base.isStatic) decl.isStatic = true;
      if (base.isExtern) decl.isExtern = true;
      if (declarator.lengthExpr) decl.lengthExpr = declarator.lengthExpr;
      declare(decl.name, null);
      if (base.type.kind === "object" && accept("(")) {
        const ctorArgs: Expr[] = [];
        if (!accept(")")) {
          do ctorArgs.push(parseAssignment());
          while (accept(","));
          expect(")");
        }
        decl.ctorArgs = ctorArgs;
      } else if (accept("=")) decl.init = parseInitializer();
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
      const declarator = parseDeclarator(type, false, true);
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

  function parseFunction(returnType: CType, nameToken: Token, isStatic = false): void {
    const params = parseParams();
    const previous = program.functions.get(nameToken.text);
    const declLine = previous?.declLine ?? nameToken.includeLine ?? nameToken.line;
    if (accept(";")) {
      if (!previous) {
        program.functions.set(nameToken.text, {
          name: nameToken.text,
          returnType,
          params,
          ...(isStatic && { isStatic: true }),
          body: null,
          line: nameToken.line,
          col: nameToken.col,
          ...(nameToken.file && { file: nameToken.file }),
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
    const body = scoped(() => {
      for (const param of params) declare(param.name, null);
      return parseBlock();
    });
    program.functions.set(nameToken.text, {
      name: nameToken.text,
      returnType,
      params,
      ...(isStatic && { isStatic: true }),
      body,
      line: nameToken.line,
      col: nameToken.col,
      ...(nameToken.file && { file: nameToken.file }),
      endLine: (tokens[pos - 1] as Token).line,
      declLine,
    });
  }

  function parseTypedef(): void {
    const base = parseTypeSpec();
    const declarator = parseDeclarator(base.type, true, false, true);
    typedefs.set(declarator.name, declarator.type);
    expect(";");
  }

  function parseExternal(): void {
    if (accept("typedef")) {
      parseTypedef();
      return;
    }
    if (cxx && isWord("LiquidCrystal_I2C")) {
      parseLcd();
      return;
    }
    if (cxx && isWord("BLYNK_WRITE") && isPunct("(", peek(1))) {
      const kw = next();
      expect("(");
      const pinTok = next();
      let vpin = -1;
      if (pinTok.kind === "number" && Number.isInteger(pinTok.value)) vpin = pinTok.value;
      else if (pinTok.kind === "ident" && /^V\d+$/.test(pinTok.text))
        vpin = Number(pinTok.text.slice(1));
      if (vpin < 0 || vpin > 15) fail("BLYNK_WRITE expects a virtual pin V0 to V15", pinTok);
      expect(")");
      const fnName = `__blynk_write_V${vpin}`;
      const paramType: CType = { kind: "object", name: "BlynkParam" };
      const body = scoped(() => {
        declare("param", null);
        return parseBlock();
      });
      program.functions.set(fnName, {
        name: fnName,
        returnType: T.void,
        params: [{ name: "param", type: paramType }],
        body,
        line: kw.line,
        col: kw.col,
        ...(kw.file && { file: kw.file }),
        endLine: (tokens[pos - 1] as Token).line,
        declLine: kw.line,
      });
      program.blynkHandlers.set(vpin, fnName);
      return;
    }
    if (isWord("main") && isPunct("(", peek(1))) {
      const token = next();
      if (!nuCompat) fail(STRICT_REJECT.implicitMain, token, "implicit-main");
      diagnostics.push({
        severity: "warning",
        code: "nu-compat-implicit-main",
        message: NU_COMPAT.implicitMain,
        line: token.line,
        column: token.col,
      });
      parseFunction(T.int, token);
      return;
    }
    const base = parseTypeSpec();
    if (accept(";")) return;
    const declarators = pos;
    let returnType = base.type;
    while (accept("*")) returnType = { kind: "pointer", to: returnType };
    if (base.type.kind !== "object" && peek().kind === "ident" && isPunct("(", peek(1))) {
      parseFunction(returnType, identifier("an identifier"), base.isStatic);
      return;
    }
    pos = declarators;
    program.globals.push(...parseDeclarations(base));
  }

  /** `LiquidCrystal_I2C lcd(0x27, 16, 2);`: the I2C backpack address, then columns and rows. */
  function parseLcd(): void {
    const typeToken = next();
    const name = identifier("an object name");
    expect("(");
    const args: number[] = [];
    if (!accept(")")) {
      do {
        const at = peek();
        const value = constFold(parseAssignment());
        if (value === undefined) fail("LiquidCrystal_I2C arguments must be integer constants", at);
        args.push(value as number);
      } while (accept(","));
      expect(")");
    }
    expect(";");
    if (args.length !== 3)
      fail(
        "LiquidCrystal_I2C needs (address, columns, rows), e.g. LiquidCrystal_I2C lcd(0x27, 16, 2);",
        typeToken,
      );
    if (program.lcds.has(name.text)) fail(`redefinition of '${name.text}'`, name);
    const [address = 0, columns = 0, rows = 0] = args;
    program.lcds.set(name.text, {
      address,
      columns,
      rows,
      line: typeToken.line,
      col: typeToken.col,
    });
  }

  function parseBlock(): Stmt[] {
    return scoped(parseBlockBody);
  }

  function parseBlockBody(): Stmt[] {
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
          return {
            kind: "doWhile",
            body,
            cond,
            condLine: whileToken.line,
            condCol: whileToken.col,
            ...at,
          };
        }
        case "for":
          return scoped(() => parseFor(at));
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
        case "goto": {
          next();
          const target = identifier("a label name");
          expect(";");
          return { kind: "goto", label: target.text, ...at };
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
      if (!KEYWORDS.has(token.text) && isPunct(":", peek(1))) {
        const name = next().text;
        next();
        const stmt: Stmt = isPunct("}")
          ? { kind: "empty", line: peek().line, col: peek().col }
          : parseStatement();
        return { kind: "label", name, stmt, ...at };
      }
      if (isTypeStart()) {
        const base = parseTypeSpec();
        // `enum { A, B };` and `struct S { int x; };` declare only a type (C11 6.7p2).
        if (accept(";")) return { kind: "empty", ...at };
        return { kind: "decl", decls: parseDeclarations(base), ...at };
      }
      if (!KEYWORDS.has(token.text) && peek(1).kind === "ident" && !KEYWORDS.has(peek(1).text)) {
        fail(`unknown type name '${token.text}'`, token);
      }
    }
    return { kind: "expr", expr: parseExprThen(";"), ...at };
  }

  /** `for` gets its own scope, so a declaration in its first clause ends with the loop. */
  function parseFor(at: { line: number; col: number }): Stmt {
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
    if (
      target.kind !== "ident" &&
      target.kind !== "index" &&
      target.kind !== "member" &&
      !(target.kind === "unary" && target.op === "*")
    ) {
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
    if (["-", "+", "!", "~", "&", "*"].some((op) => isPunct(op))) {
      next();
      return {
        kind: "unary",
        op: token.text as "-" | "+" | "!" | "~" | "&" | "*",
        operand: parseUnary(),
        ...at,
      };
    }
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
    return parseDeclarator(parseTypeSpec().type, true, true).type;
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
      } else if (accept("->")) {
        // p->field is (*p).field (C11 6.5.2.3p4).
        const target: Expr = { kind: "unary", op: "*", operand: expr, ...at };
        expr = { kind: "member", target, field: identifier("a member name").text, ...at };
      } else if (isPunct("(")) {
        const callee =
          expr.kind === "ident"
            ? expr.name
            : expr.kind === "member" && expr.target.kind === "ident"
              ? `${expr.target.name}.${expr.field}`
              : expr.kind === "member" &&
                  expr.target.kind === "member" &&
                  expr.target.target.kind === "ident"
                ? `${expr.target.target.name}.${expr.target.field}.${expr.field}`
                : "";
        next();
        const args: Expr[] = [];
        if (!accept(")")) {
          do args.push(parseAssignment());
          while (accept(","));
          expect(")");
        }
        const call: Expr = { kind: "call", callee, args, line: expr.line, col: expr.col };
        if (expr.kind !== "ident") call.target = expr;
        expr = call;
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
        {
          // The innermost declaration wins, so a local variable shadows an outer enumerator.
          const value = enumerator(token.text);
          if (value !== undefined) return { kind: "num", value, type: T.int, ...at };
        }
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
