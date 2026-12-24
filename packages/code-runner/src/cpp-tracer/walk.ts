import type { Expr, Program, Stmt, VarDecl } from "./ast.ts";
import type { CType } from "./types.ts";

/**
 * Visits each expression, and each statement but declarations and those with a scope of their own, with a lookup of the variables in scope at that point: globals, then the
 * function's parameters, then each enclosing block, `for` and `switch`, as C scopes them.
 */
export function forEachScopedNode(
  program: Program,
  visit: (node: Expr | Stmt, lookup: (name: string) => CType | undefined) => void,
): void {
  const scopes: Map<string, CType>[] = [new Map(program.globals.map((d) => [d.name, d.type]))];
  const lookup = (name: string) => {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const type = scopes[i]?.get(name);
      if (type) return type;
    }
    return undefined;
  };
  const within = (scope: Map<string, CType>, body: () => void) => {
    scopes.push(scope);
    body();
    scopes.pop();
  };
  const children = (node: object) => {
    // C types are skipped: a self-referential struct type is a cycle.
    for (const [key, child] of Object.entries(node))
      if (key !== "type" && key !== "returnType") visitNode(child);
  };
  function visitNode(node: unknown): void {
    if (Array.isArray(node)) {
      for (const child of node) visitNode(child);
      return;
    }
    if (!node || typeof node !== "object") return;
    const n = node as { kind?: unknown; decls?: VarDecl[] };
    if (n.kind === "block" || n.kind === "for" || n.kind === "switch") {
      within(new Map(), () => children(node));
      return;
    }
    if (n.kind === "decl") {
      // A name is in scope from its own declarator on, initializer included.
      for (const decl of n.decls ?? []) {
        scopes.at(-1)?.set(decl.name, decl.type);
        visitNode(decl.init);
        visitNode(decl.lengthExpr);
      }
      return;
    }
    if (typeof n.kind === "string") visit(node as Expr | Stmt, lookup);
    children(node);
  }
  for (const decl of program.globals) visitNode(decl.init);
  for (const fn of program.functions.values())
    within(new Map(fn.params.map((param) => [param.name, param.type])), () =>
      within(new Map(), () => visitNode(fn.body)),
    );
}
