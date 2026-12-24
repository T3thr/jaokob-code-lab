// Which pieces of C, C++ and Arduino a program really uses, for the Knowledge Codex. Everything comes from
// tokens and the syntax tree, so a word in a comment or a string can never count.
import type { ExecutionProfile } from "@cp/curriculum-schema";
import type { Expr, Program } from "./ast.ts";
import { BUILTINS, LCD_METHODS } from "./builtins.ts";
import type { Token } from "./lexer.ts";
import { KEYWORDS } from "./parser.ts";
import type { Preprocessed } from "./preprocessor.ts";
import { forEachScopedNode } from "./walk.ts";

export type SymbolCategory = "keywords" | "operators" | "preprocessor" | "stdlib" | "hardware";

export interface CodeSymbol {
  /** `category:name`, e.g. "keywords:while", "operators:&&", "stdlib:printf", "hardware:Serial.begin". */
  id: string;
  category: SymbolCategory;
  /** The first line that uses it. */
  line: number;
}

/** Constants a standard header defines; the other predefined macros come with the Arduino core. */
const STANDARD_MACROS: ReadonlySet<string> = new Set(["NULL", "EOF", "EXIT_SUCCESS", "EXIT_FAILURE"]);

/** `tokens` are the source's own, before macros expand, so what a macro hides is not credited to its user. */
export function extractSymbols(
  program: Program,
  tokens: readonly Token[],
  { macros, directives }: Preprocessed,
  profile: ExecutionProfile,
): CodeSymbol[] {
  const found = new Map<string, CodeSymbol>();
  const use = (category: SymbolCategory, name: string, line: number) => {
    const id = `${category}:${name}`;
    const known = found.get(id);
    if (!known) found.set(id, { id, category, line });
    else known.line = Math.min(known.line, line);
  };

  for (const { text, header, line } of directives) {
    use("preprocessor", text, line);
    if (header) use("preprocessor", `<${header}>`, line);
  }

  const written = new Map(tokens.map((token) => [`${token.line}:${token.col}`, token.text]));
  for (const { kind, text, line } of tokens) {
    if (kind !== "ident") continue;
    if (KEYWORDS.has(text)) use("keywords", text, line);
    // A line-0 definition is the core's or a header's; the learner's own #define of that name replaces it.
    else if (macros.get(text)?.findLast((macro) => macro.line < line)?.line === 0) {
      if (STANDARD_MACROS.has(text)) use("preprocessor", text, line);
      else use("hardware", /^D[0-8]$/.test(text) ? "D0-D8" : text, line);
    }
  }

  forEachScopedNode(program, (node, lookup) => {
    const operator = operatorOf(node as Expr);
    // An expression stands where its operator is written; from inside a macro it stands on the macro's name.
    if (operator && written.get(`${node.line}:${node.col}`) === operator.token) {
      const object = node.kind === "member" && node.target.kind === "ident" ? node.target.name : "";
      // The dot of Serial.print() reaches into no struct of the program's.
      if (!object || lookup(object)) use("operators", operator.name, node.line);
    }
    if (node.kind !== "call") return;
    const [object = "", method = ""] = node.callee.split(".");
    if (lookup(object)) return;
    if (program.lcds.has(object)) {
      if (method in LCD_METHODS) use("hardware", `lcd.${method}`, node.line);
    } else if (!program.functions.has(node.callee) && Object.hasOwn(BUILTINS[profile], node.callee))
      use(Object.hasOwn(BUILTINS["standard-c"], node.callee) ? "stdlib" : "hardware", node.callee, node.line);
  });

  for (const { line } of program.lcds.values()) use("hardware", "LiquidCrystal_I2C", line);
  if (profile === "arduino-esp32")
    for (const name of ["setup", "loop"]) {
      const fn = program.functions.get(name);
      if (fn?.body) use("hardware", `${name}()`, fn.line);
    }
  return [...found.values()].sort((a, b) => a.line - b.line);
}

/** The operator an expression applies and the token that writes it; one token can be two operators (`*`, `&`). */
function operatorOf(e: Expr): { name: string; token: string } | undefined {
  switch (e.kind) {
    case "binary":
    case "assign":
    case "update":
      return { name: e.op, token: e.op };
    case "unary":
      return { name: { "*": "*p", "&": "&x", "-": "-x", "+": "+x" }[e.op as string] ?? e.op, token: e.op };
    case "ternary":
      return { name: "?:", token: "?" };
    case "index":
      return { name: "[]", token: "[" };
    case "cast":
      return { name: "(type)", token: "(" };
    case "member": {
      // p->field is parsed as (*p).field, with both parts standing on the arrow.
      const { target } = e;
      const arrow =
        target.kind === "unary" && target.op === "*" && target.line === e.line && target.col === e.col;
      return arrow ? { name: "->", token: "->" } : { name: ".", token: "." };
    }
    default:
      return undefined;
  }
}
