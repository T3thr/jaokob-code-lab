// Turns one memory snapshot of any C or ESP32 program into the rows and arrows of the pointer graph.
import type { MemorySnapshot, VariableSnapshot } from "@cp/code-runner";

/** Rows on the stack side plus blocks on the heap side; a frame past this would freeze a phone. */
export const GRAPH_LIMIT = 64;
/** Up to half the places are for heap blocks, so a huge pointer table cannot push the heap out. */
const BLOCK_LIMIT = GRAPH_LIMIT / 2;
const CELLS_PER_BLOCK = 4;

export interface GraphRow {
  id: string;
  /** C expression inside its box: `scores.data`, `[2]`, `next`. */
  name: string;
  value: string;
  /** Why a pointer has no arrow; absent on plain values and on pointers that have one. */
  dead?: "null" | "wild" | "freed" | "unseen" | "ambiguous";
}

export interface GraphBox {
  id: string;
  title: string;
  rows: GraphRow[];
  /** Cells of the block that have no row. */
  more: number;
}

export interface GraphEdge {
  from: string;
  /** A row id, or a heap box id when the pointer addresses the block's start. */
  to: string;
  kind: "stack-heap" | "stack-stack" | "heap-heap" | "heap-stack";
  /** The arrow in words, for screen readers. */
  label: string;
}

export interface PointerGraph {
  /** Innermost frame first, globals last; only boxes that hold a pointer or its target. */
  stack: GraphBox[];
  heap: GraphBox[];
  edges: GraphEdge[];
  /** Rows and blocks the limits left out. */
  omitted: number;
}

interface Cell {
  id: string;
  path: string;
  v: VariableSnapshot;
}

/** Function pointers and string literals point at code and constants, not at stack or heap objects. */
const isPointer = (v: VariableSnapshot) =>
  v.type.endsWith("*") && !v.type.includes("(*)") && !v.value.startsWith('&"');

const holdsPointer = (v: VariableSnapshot): boolean => {
  const [first] = v.children ?? [];
  // A run can hold thousands of copies of one number array: its first element speaks for the rest.
  if (first && !first.children && !first.type.endsWith("*") && v.type.endsWith("]")) return false;
  return isPointer(v) || (v.children ?? []).some(holdsPointer);
};

/** Whether any step of a run has something for the pointer graph: a pointer variable or a heap block. */
export const everPoints = (snapshots: readonly MemorySnapshot[]): boolean =>
  snapshots.some(
    ({ heap, callStack, globals }) =>
      Boolean(heap?.length) ||
      globals.some(holdsPointer) ||
      callStack.some(({ locals }) => locals.some(holdsPointer)),
  );

/** The object and everything inside it, under the names the runner's `&label` values use. */
function cellsOf(v: VariableSnapshot, path: string, id: string): Cell[] {
  return [
    { id, path, v },
    ...(v.children ?? []).flatMap((child, i) =>
      cellsOf(
        child,
        child.name.startsWith("[") ? path + child.name : `${path}.${child.name}`,
        `${id}.${i}`,
      ),
    ),
  ];
}

/** Scalars in an object, counting the elements a capped snapshot left out of `children`. */
function scalarsIn(v: VariableSnapshot): number {
  const first = v.children?.[0];
  if (!first) return 1;
  return v.type.endsWith("]") && first.size > 0
    ? Math.floor(v.size / first.size) * scalarsIn(first)
    : (v.children ?? []).reduce((sum, child) => sum + scalarsIn(child), 0);
}

export function pointerGraph(snapshot: MemorySnapshot): PointerGraph {
  const scopes = [
    ...snapshot.callStack
      .map((frame, depth) => ({
        id: `f${depth}`,
        title: `${frame.function}()`,
        vars: frame.locals,
      }))
      .reverse(),
    { id: "g", title: "global", vars: snapshot.globals },
  ].map(({ vars, ...scope }) => ({
    ...scope,
    cells: vars.flatMap((v, i) => cellsOf(v, v.name, `${scope.id}.${i}`)),
  }));
  const named = new Map<string, Cell[]>();
  for (const { cells } of scopes)
    for (const cell of cells) named.set(cell.path, [...(named.get(cell.path) ?? []), cell]);

  const blocks = snapshot.heap ?? [];
  const pointers = scopes.flatMap((scope) => scope.cells.filter((cell) => isPointer(cell.v)));
  const drawnBlocks = blocks.slice(0, BLOCK_LIMIT);
  const stackRoom = GRAPH_LIMIT - drawnBlocks.length;
  const wanted = new Set(pointers.slice(0, stackRoom).map((cell) => cell.id));

  const heapCells = new Map(
    drawnBlocks.map(({ label, snapshot: block }) => {
      const leaves = cellsOf(block, label, label).filter((cell) => !cell.v.children);
      const shown = new Set(
        [...leaves]
          .sort((a, b) => Number(isPointer(b.v)) - Number(isPointer(a.v)))
          .slice(0, CELLS_PER_BLOCK),
      );
      return [label, leaves.filter((cell) => shown.has(cell))];
    }),
  );

  /** Where a pointer leads: an object to draw an arrow to, or the reason there is none. */
  const follow = ({ id, v }: Cell): { to: string } | { dead: GraphRow["dead"] } => {
    if (v.value === "NULL") return { dead: "null" };
    if (!v.value.startsWith("&")) return { dead: "wild" };
    const label = v.value.slice(1);
    const block = /^heap#\d+/.exec(label)?.[0];
    if (block) {
      if (!heapCells.has(block)) {
        const live = blocks.some((b) => b.label === block) || snapshot.heapOmitted;
        return { dead: live ? "unseen" : "freed" };
      }
      const inside = heapCells
        .get(block)
        ?.find((cell) => cell.path === label || cell.path.startsWith(`${label}.`));
      return { to: inside && label !== `${block}[0]` ? inside.id : block };
    }
    // `&a[4]` one past the end names no element, so the arrow goes to the array itself.
    const found = named.get(label) ?? named.get(label.replace(/\[\d+\]$/, "")) ?? [];
    const others = found.filter((cell) => cell.id !== id);
    const typed = others.filter((cell) => `${cell.v.type} *` === v.type);
    const candidates = typed.length ? typed : others;
    // The runner names a target without its frame, so a name two frames share cannot be told apart.
    if (candidates.length > 1) return { dead: "ambiguous" };
    return candidates[0] ? { to: candidates[0].id } : { dead: "unseen" };
  };

  const allHeapCells = [...heapCells.values()].flat();
  const links = new Map<string, { cell: Cell } & ReturnType<typeof follow>>(
    [
      ...pointers.filter((cell) => wanted.has(cell.id)),
      ...allHeapCells.filter((c) => isPointer(c.v)),
    ].map((cell) => [cell.id, { cell, ...follow(cell) }]),
  );
  for (const link of links.values())
    if ("to" in link && !link.to.startsWith("heap#") && wanted.size < stackRoom)
      wanted.add(link.to);

  const drawn = new Set([...wanted, ...heapCells.keys(), ...allHeapCells.map((cell) => cell.id)]);
  /** Pointer rows past the limit, and targets whose own row found no place. */
  const missing = new Set(
    [
      ...pointers.map((cell) => cell.id),
      ...[...links.values()].flatMap((l) => ("to" in l ? l.to : [])),
    ].filter((id) => !drawn.has(id)),
  );
  const side = (id: string) => (id.startsWith("heap#") ? "heap" : "stack");
  const edges: GraphEdge[] = [];
  let cutEdges = 0;
  for (const [id, link] of links) {
    if (!("to" in link)) continue;
    if (drawn.has(link.to) && edges.length < GRAPH_LIMIT) {
      edges.push({
        from: id,
        to: link.to,
        kind: `${side(id)}-${side(link.to)}`,
        label: `${link.cell.path} ชี้ไปที่ ${link.cell.v.value.slice(1)}`,
      });
      continue;
    }
    // Without its arrow the row must say why, not show a raw address.
    if (drawn.has(link.to)) cutEdges++;
    links.set(id, { cell: link.cell, dead: "unseen" });
  }

  const rowOf = (cell: Cell, name: string): GraphRow => {
    const link = links.get(cell.id);
    return {
      id: cell.id,
      name,
      // A struct or array is here only as a target: its own text would repeat the rows under it.
      value: cell.v.children ? "" : cell.v.value,
      ...(link && "dead" in link ? { dead: link.dead } : {}),
    };
  };
  const stack = scopes
    .map(({ id, title, cells }) => ({
      id,
      title,
      rows: cells.filter((cell) => wanted.has(cell.id)).map((cell) => rowOf(cell, cell.path)),
      more: 0,
    }))
    .filter((box) => box.rows.length > 0);
  const heap = drawnBlocks.map(({ label, snapshot: block }) => {
    const shown = heapCells.get(label) ?? [];
    const single = block.children?.length === 1;
    return {
      id: label,
      title: label,
      rows: shown.map((cell) => {
        const inside = cell.path.slice(label.length);
        return rowOf(cell, single ? inside.replace(/^\[0\]\.?/, "") || "[0]" : inside);
      }),
      more: scalarsIn(block) - shown.length,
    };
  });

  return {
    stack,
    heap,
    edges,
    omitted:
      missing.size + (blocks.length - drawnBlocks.length) + (snapshot.heapOmitted ?? 0) + cutEdges,
  };
}
