// The control-flow graph of every function a program defines: what the flowchart draws, built from the
// parsed statements alone, so it exists before the first run and stays the same for every call.
import type { Expr, FunctionDef, Program, Stmt } from "./ast.ts";
import type { Token } from "./lexer.ts";
import { typeName } from "./types.ts";

export type CfgNodeKind =
  | "start"
  | "end"
  | "decl"
  | "expr"
  | "call"
  | "if"
  | "while"
  | "doWhile"
  | "for"
  | "switch"
  | "case"
  | "break"
  | "continue"
  | "label"
  | "goto"
  | "return";

export interface CfgNode {
  id: string;
  kind: CfgNodeKind;
  /** The statement as the source writes it, comments left out and spacing evened. */
  label: string;
  line: number;
  endLine: number;
  /** Only on nodes the tracer stops at: `line` and `col` are then those of its ExecutionStep. */
  col?: number;
}

export interface CfgEdge {
  from: string;
  to: string;
  /** The ExecutionStep `branch` that leaves this way: 1 true, 0 false, a label's place in its switch, or -1. */
  branch?: number;
}

export interface FunctionCfg {
  name: string;
  returnType: string;
  params: { name: string; type: string }[];
  line: number;
  endLine: number;
  /** In source order, from the one "start" to the one "end". */
  nodes: CfgNode[];
  edges: CfgEdge[];
}

export interface ProgramCfg {
  /** Every function with a body, in source order. */
  functions: FunctionCfg[];
}

type At = { line: number; col: number };
/** A way out of a node whose destination is not built yet. */
type Exit = Pick<CfgEdge, "from" | "branch">;
/** Where `break` and `continue` leave their exits. */
interface Jumps {
  breaks: Exit[];
  continues: Exit[];
}
interface Text {
  text: string;
  endLine: number;
}

/** `tokens` are the source's own, before macros expand, so a label reads LED_PIN and not 23. */
export function buildProgramCfg(program: Program, tokens: readonly Token[]): ProgramCfg {
  const source = sourceText(tokens);
  return {
    functions: [...program.functions.values()]
      .filter((fn) => fn.body && !fn.file && !fn.name.startsWith("__blynk_write_"))
      .sort((a, b) => a.line - b.line || a.col - b.col)
      .map((fn) => functionCfg(fn, source, !program.functions.has("exit"))),
  };
}

function functionCfg(
  fn: FunctionDef,
  source: ReturnType<typeof sourceText>,
  exitEnds: boolean,
): FunctionCfg {
  const nodes: CfgNode[] = [];
  const edges: CfgEdge[] = [];
  const ends: Exit[] = [];
  const labelNodes = new Map<string, string>();
  const pendingGotos: { from: string; label: string }[] = [];

  const add = (kind: CfgNodeKind, at: At, { text, endLine }: Text, stepped = true): string => {
    const id = `n${nodes.length}`;
    nodes.push({
      id,
      kind,
      label: text,
      line: at.line,
      endLine,
      ...(stepped && { col: at.col }),
    });
    return id;
  };
  const connect = (exits: readonly Exit[], to: string) => {
    for (const exit of exits) edges.push({ ...exit, to });
  };
  /** Adds a node the exits so far lead to. */
  const follow = (entry: readonly Exit[], ...node: Parameters<typeof add>): string => {
    const id = add(...node);
    connect(entry, id);
    return id;
  };
  const sequence = (body: readonly Stmt[], entry: Exit[], jumps: Jumps): Exit[] =>
    body.reduce((exits, s) => statement(s, exits, jumps), entry);

  /** Adds a statement after `entry` and returns the exits that run into whatever comes next. */
  function statement(s: Stmt, entry: Exit[], jumps: Jumps): Exit[] {
    switch (s.kind) {
      case "block":
        return sequence(s.body, entry, jumps);
      // A label inside a nested block belongs to no switch the tracer runs.
      case "case":
      case "default":
      case "empty":
        return entry;
      case "decl":
        return [{ from: follow(entry, "decl", s, source.statement(s)) }];
      case "expr": {
        const from = follow(entry, isCall(s.expr) ? "call" : "expr", s, source.statement(s));
        if (!exitEnds || s.expr.kind !== "call" || s.expr.callee !== "exit") return [{ from }];
        ends.push({ from });
        return [];
      }
      case "if": {
        const from = follow(entry, "if", s, source.head(s));
        const yes = statement(s.then, [{ from, branch: 1 }], jumps);
        const no: Exit[] = [{ from, branch: 0 }];
        return [...yes, ...(s.otherwise ? statement(s.otherwise, no, jumps) : no)];
      }
      case "while": {
        const from = follow(entry, "while", s, source.head(s));
        const own: Jumps = { breaks: [], continues: [] };
        connect([...statement(s.body, [{ from, branch: 1 }], own), ...own.continues], from);
        return [...whenFalse(from, s.cond), ...own.breaks];
      }
      case "doWhile": {
        const own: Jumps = { breaks: [], continues: [] };
        const first = nodes.length;
        const exits = [...statement(s.body, entry, own), ...own.continues];
        const at = { line: s.condLine, col: s.condCol };
        const from = follow(exits, "doWhile", at, source.head(at));
        edges.push({ from, to: nodes[first]?.id ?? from, branch: 1 });
        return [...whenFalse(from, s.cond), ...own.breaks];
      }
      case "for": {
        const [init, cond, update] = source.clauses(s);
        const own: Jumps = { breaks: [], continues: [] };
        const start = s.init
          ? [{ from: follow(entry, s.init.kind === "decl" ? "decl" : "expr", s, init, false) }]
          : entry;
        const from = follow(start, "for", s, s.cond ? cond : { ...cond, text: "for (;;)" });
        const again = [...statement(s.body, [{ from, branch: 1 }], own), ...own.continues];
        connect(s.update ? [{ from: follow(again, "expr", s.update, update, false) }] : again, from);
        return [...(s.cond ? whenFalse(from, s.cond) : []), ...own.breaks];
      }
      case "switch": {
        const from = follow(entry, "switch", s, source.head(s));
        const own: Jumps = { breaks: [], continues: jumps.continues };
        let exits: Exit[] = [];
        let labels = 0;
        for (const inner of s.body) {
          if (inner.kind !== "case" && inner.kind !== "default") {
            exits = statement(inner, exits, own);
            continue;
          }
          const label = follow(exits, "case", inner, source.label(inner), false);
          edges.push({ from, to: label, branch: labels++ });
          exits = [{ from: label }];
        }
        const none = s.body.some((c) => c.kind === "default") ? [] : [{ from, branch: -1 }];
        return [...exits, ...none, ...own.breaks];
      }
      case "break":
      case "continue": {
        const from = follow(entry, s.kind, s, { text: s.kind, endLine: s.line });
        (s.kind === "break" ? jumps.breaks : jumps.continues).push({ from });
        return [];
      }
      case "label": {
        const id = follow(entry, "label", s, { text: `${s.name}:`, endLine: s.line }, false);
        labelNodes.set(s.name, id);
        return statement(s.stmt, [{ from: id }], jumps);
      }
      case "goto": {
        const from = follow(entry, "goto", s, source.statement(s));
        pendingGotos.push({ from, label: s.label });
        return [];
      }
      case "return":
        ends.push({ from: follow(entry, "return", s, source.statement(s)) });
        return [];
    }
  }

  const start = add("start", fn, source.head(fn), false);
  // Outside any loop or switch `break` has nowhere to go; the tracer then just leaves the function.
  const loose: Jumps = { breaks: ends, continues: ends };
  const fallsOff = sequence(fn.body ?? [], [{ from: start }], loose);
  for (const jump of pendingGotos) {
    const target = labelNodes.get(jump.label);
    if (target) edges.push({ from: jump.from, to: target });
  }
  const closing = { line: fn.endLine, col: 1 };
  follow([...fallsOff, ...ends], "end", closing, { text: "}", endLine: fn.endLine }, false);
  return {
    name: fn.name,
    returnType: typeName(fn.returnType),
    params: fn.params.map(({ name, type }) => ({ name, type: typeName(type) })),
    line: fn.line,
    endLine: fn.endLine,
    nodes,
    edges,
  };

  /** `while (1)` has no way out through its condition. */
  function whenFalse(from: string, cond: Expr): Exit[] {
    return cond.kind === "num" && cond.value !== 0 ? [] : [{ from, branch: 0 }];
  }
}

/** A statement that is a call, or that only keeps what the call returned. */
const isCall = (e: Expr): boolean =>
  e.kind === "call" || (e.kind === "assign" && isCall(e.value)) || (e.kind === "cast" && isCall(e.operand));

/** Reads pieces of the source back from its tokens, which know where they stood. */
function sourceText(tokens: readonly Token[]) {
  const at = new Map(tokens.map((token, i) => [`${token.line}:${token.col}`, i]));
  /** From token `i` up to the first depth-0 token `stop` accepts, or a bracket that was opened before it. */
  function read(i: number, stop: (token: Token) => boolean, inclusive = false) {
    let text = "";
    let depth = 0;
    let last: Token | undefined;
    for (; i < tokens.length; i++) {
      const token = tokens[i] as Token;
      if (token.kind === "eof") break;
      const bracket = token.kind === "punct" ? token.text : "";
      if (depth === 0 && !inclusive && (stop(token) || [")", "]", "}"].includes(bracket))) break;
      const joined = last?.line === token.line && last.col + last.text.length === token.col;
      text += last && !joined ? ` ${token.text}` : token.text;
      last = token;
      if (["(", "[", "{"].includes(bracket)) depth++;
      if ([")", "]", "}"].includes(bracket)) depth--;
      if (depth === 0 && inclusive && stop(token)) break;
    }
    return { text, endLine: last?.line ?? tokens[i]?.line ?? 0, next: i };
  }
  const place = ({ line, col }: At) => at.get(`${line}:${col}`) ?? tokens.length;
  const is = (text: string) => (token: Token) => token.kind === "punct" && token.text === text;
  const opens = (s: At) => tokens[place(s) + 1]?.text === "(";
  const word = (s: At): Text => ({ text: tokens[place(s)]?.text ?? "", endLine: s.line });
  return {
    /** Up to its `;`. */
    statement: (s: At): Text => read(place(s), is(";")),
    /** A keyword or function name with the parentheses after it, or only the macro that hides them. */
    head: (s: At): Text => (opens(s) ? read(place(s), is(")"), true) : word(s)),
    label: (s: At): Text => read(place(s), is(":")),
    /** What stands between the parentheses of a `for`. */
    clauses(s: At): [Text, Text, Text] {
      if (!opens(s)) return [word(s), word(s), word(s)];
      const init = read(place(s) + 2, is(";"));
      const cond = read(init.next + 1, is(";"));
      return [init, cond, read(cond.next + 1, is(";"))];
    },
  };
}
