// Puts a finished run on the flowchart of its functions: which steps belong to which call, and the way
// each call took through the graph. The tracer records every branch, so nothing here is guessed.
import type { CfgEdge, CfgNode, ExecutionStep, FunctionCfg, RunResult, VariableSnapshot } from "@cp/code-runner";

export interface FlowCall {
  /** Its place among the calls of the same function, from 1. */
  number: number;
  function: string;
  depth: number;
  /** Indexes into `result.steps` of the steps in this call's own body, without those of the calls it makes. */
  steps: number[];
}

/** Every call that took a step, in the order they started. */
export function callsOf(steps: readonly ExecutionStep[]): FlowCall[] {
  const calls: FlowCall[] = [];
  const counts = new Map<string, number>();
  /** The calls on the stack, by depth. */
  const live: FlowCall[] = [];
  for (const step of steps) {
    if (step.depth === 0) continue;
    if (step.kind === "call" || step.kind === "isr") {
      const number = (counts.get(step.function) ?? 0) + 1;
      counts.set(step.function, number);
      const call = { number, function: step.function, depth: step.depth, steps: [] };
      calls.push(call);
      live.length = step.depth;
      live[step.depth - 1] = call;
    }
    live[step.depth - 1]?.steps.push(step.index);
  }
  return calls;
}

export interface FlowPath {
  /** The node each of the call's steps stands on, by step index. */
  nodeAt: Map<number, string>;
  visited: Set<string>;
  /** How many times each edge was followed; an edge never followed is absent. */
  taken: Map<CfgEdge, number>;
  /** Rounds each loop's body started, by the id of the loop's condition. */
  rounds: Map<string, number>;
}

/** Follows one call from node to node. A way that ends in exit() or an ISR deeper down stops where it stopped. */
export function pathOf(fn: FunctionCfg, call: FlowCall, steps: readonly ExecutionStep[]): FlowPath {
  const nodes = new Map(fn.nodes.map((node) => [node.id, node]));
  const place = new Map(fn.nodes.map((node, i) => [node.id, i]));
  const ways = new Map<string, CfgEdge[]>();
  for (const edge of fn.edges) ways.set(edge.from, [...(ways.get(edge.from) ?? []), edge]);
  const stops = new Map<string, string>(
    fn.nodes.flatMap(({ id, line, col }) => (col === undefined ? [] : [[`${line}:${col}`, id] as const])),
  );
  const path: FlowPath = { nodeAt: new Map(), visited: new Set(), taken: new Map(), rounds: new Map() };

  /** Takes the edges from one stop to the next, through the nodes the tracer does not stop at. */
  function follow(from: string, branch: number | undefined, to: string) {
    const passed: CfgEdge[] = [];
    let edge = ways.get(from)?.find((way) => way.branch === undefined || way.branch === branch);
    while (edge && passed.length < fn.edges.length) {
      passed.push(edge);
      if (nodes.get(edge.to)?.col !== undefined) break;
      edge = ways.get(edge.to)?.[0];
    }
    if (passed.at(-1)?.to !== to) return;
    for (const way of passed) {
      path.visited.add(way.from).add(way.to);
      path.taken.set(way, (path.taken.get(way) ?? 0) + 1);
    }
  }

  let from = fn.nodes[0]?.id ?? "";
  let branch: number | undefined;
  for (const index of call.steps) {
    const step = steps[index];
    const id = stops.get(`${step?.line}:${step?.col}`);
    if (!step || !id) continue;
    path.nodeAt.set(index, id);
    path.visited.add(id);
    follow(from, branch, id);
    from = id;
    branch = step.branch;
  }
  follow(from, branch, fn.nodes.at(-1)?.id ?? "");

  for (const { id, kind } of fn.nodes) {
    if (kind !== "while" && kind !== "for" && kind !== "doWhile") continue;
    const again = fn.edges.find((edge) => edge.from === id && edge.branch === 1);
    let rounds = (again && path.taken.get(again)) ?? 0;
    if (kind === "doWhile" && again) {
      // Its first round needs no condition: every arrival at the body from outside the loop starts one.
      const first = place.get(again.to) ?? 0;
      const last = place.get(id) ?? 0;
      for (const [edge, times] of path.taken) {
        const source = place.get(edge.from) ?? 0;
        if (edge.to === again.to && (source < first || source > last)) rounds += times;
      }
    }
    path.rounds.set(id, rounds);
  }
  return path;
}

/** Where a press on a node goes: its next visit in this call after `at`, else its first; undefined for none. */
export function visitOf(
  node: CfgNode,
  call: FlowCall,
  path: FlowPath,
  steps: readonly ExecutionStep[],
  at: number,
): number | undefined {
  if (node.kind === "start") return call.steps[0];
  if (node.kind === "end") return path.visited.has(node.id) ? call.steps.at(-1) : undefined;
  const visits = call.steps.filter((index) =>
    // The tracer has no stop for a loop's init and update or for a case label, so their line stands in.
    node.col === undefined ? steps[index]?.line === node.line : path.nodeAt.get(index) === node.id,
  );
  return visits.find((index) => index > at) ?? visits[0];
}

/** The values one call works with: its arguments as they came in, and its variables at step `at`. */
export function valuesOf(result: RunResult, fn: FunctionCfg, call: FlowCall, at: number) {
  const localsAt = (index: number | undefined): VariableSnapshot[] =>
    result.memorySnapshots[index ?? -1]?.callStack[call.depth - 1]?.locals ?? [];
  // Parameters are the frame's first variables.
  const args = localsAt(call.steps[0]).slice(0, fn.params.length);
  return {
    args,
    /** A parameter shows up here too once the function has changed it. */
    locals: localsAt(at).filter((v, i) => i >= fn.params.length || v.value !== args[i]?.value),
    returned: result.steps[call.steps.at(-1) ?? -1]?.returns,
  };
}
