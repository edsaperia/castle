/** An undirected graph: its edges, as pairs of names. */
export type Edges = readonly (readonly [string, string])[];

/**
 * How many paths from `start` to `end` can be walked at once without sharing any place between those two.
 *
 * It is a maximum flow. Each place is split into an "in" half and an "out" half joined by a link of capacity 1,
 * so only one path can go through it; every edge also carries at most one path. Each round finds one more route
 * with a breadth-first search, and may undo part of an earlier route, until there is no more.
 */
export function countSeparatePaths(edges: Edges, start: string, end: string): number {
  const room = new Map<string, Map<string, number>>();
  const link = (from: string, to: string) => {
    for (const name of [from, to]) if (!room.has(name)) room.set(name, new Map());
    room.get(from)!.set(to, 1);
    if (!room.get(to)!.has(from)) room.get(to)!.set(from, 0);
  };
  for (const name of new Set(edges.flat())) link(`${name} in`, `${name} out`);
  for (const [a, b] of edges) {
    link(`${a} out`, `${b} in`);
    link(`${b} out`, `${a} in`);
  }
  const [source, sink] = [`${start} out`, `${end} in`];
  for (let count = 0; ; count++) {
    const cameFrom = new Map([[source, source]]);
    const queue = [source];
    for (const here of queue) {
      for (const [next, spare] of room.get(here) ?? []) {
        if (spare > 0 && !cameFrom.has(next)) {
          cameFrom.set(next, here);
          queue.push(next);
        }
      }
    }
    if (!cameFrom.has(sink)) return count;
    for (let here = sink; here !== source; here = cameFrom.get(here)!) {
      const back = cameFrom.get(here)!;
      room.get(back)!.set(here, room.get(back)!.get(here)! - 1);
      room.get(here)!.set(back, room.get(here)!.get(back)! + 1);
    }
  }
}

/** Every place that can be walked to from `start`, without entering any place in `closed`. */
export function reachable(edges: Edges, start: string, closed: ReadonlySet<string> = new Set()): Set<string> {
  const seen = new Set([start]);
  for (const here of seen) {
    for (const [a, b] of edges) {
      const next = a === here ? b : b === here ? a : null;
      if (next !== null && !closed.has(next)) seen.add(next);
    }
  }
  return seen;
}
