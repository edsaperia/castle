// Ways round what stands on the middle of a room (docs/GUARDS.md). The graph's joins are straight, from the middle of a
// cell to each of its ways, so a table there cuts the graph, though the player walks round it: a room is only furnished so
// that one can. Where that would cut the castle's jail off from its gate, the few cells on the way there get places round
// what stands in them. Nothing else of the graph is touched, so that every other castle keeps its ways.
import type { NavGraph, Solid } from './navigation';

/** How far beyond the further of the two places one may go, from the cell's middle, and how finely its floor is looked over. */
const OVER = 0.07;
const STEP = 0.07;
/** Half as wide as the player is, with a little to spare. */
const BODY = 0.135;
/** How much lower or higher the floor may be than the cell's. */
const LEVEL = 0.12;
/** So many ways there are tried. */
const TRIES = 60;

interface At { readonly x: number; readonly y: number }
const pair = (a: number, b: number) => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** The corners of the shortest walk from one place to another within a cell, without its two ends; undefined if there is none. */
function around(level: Solid, middle: At, height: number, from: At, to: At): At[] | undefined {
  const isFree = ({ x, y }: At) => !level.nearest(x, -y, height + 0.21, height + 0.85, BODY)
    && (!level.surfaceBelow || Math.abs((level.surfaceBelow(x, -y, height + 0.3, height - 0.3) ?? Infinity) - height) < LEVEL);
  const isOpen = (a: At, b: At) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.04) || 1;
    for (let k = 0; k <= steps; k++) if (!isFree({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps })) return false;
    return true;
  };
  if (!isFree(from) || !isFree(to)) return undefined;
  // As far out as its ways are: larger cells have them further off.
  const reach = Math.max(...[from, to].map(({ x, y }) => Math.hypot(x - middle.x, y - middle.y)), 0.8) + OVER;
  const across = Math.ceil(reach / STEP);
  const key = (i: number, j: number) => (i + across) * (2 * across + 1) + j + across;
  const placeOf = (i: number, j: number): At => ({ x: middle.x + i * STEP, y: middle.y + j * STEP });
  const free = new Map<number, boolean>();
  const isIn = (i: number, j: number) => {
    if (Math.hypot(i, j) * STEP > reach) return false;
    const k = key(i, j);
    if (!free.has(k)) free.set(k, isFree(placeOf(i, j)));
    return free.get(k)!;
  };
  const cost = new Map<number, number>();
  const before = new Map<number, number>();
  const spots = new Map<number, At>();
  const open: { i: number; j: number; k: number }[] = [];
  const done = new Set<number>();
  const near = (spot: At, within: number) => (i: number, j: number) => { const at = placeOf(i, j); return Math.hypot(at.x - spot.x, at.y - spot.y) < within && isIn(i, j) && isOpen(spot, at); };
  const [begins, ends] = [near(from, STEP * 2), near(to, STEP * 2)];
  for (let i = -across; i <= across; i++) for (let j = -across; j <= across; j++) {
    if (!begins(i, j)) continue;
    const [k, at] = [key(i, j), placeOf(i, j)];
    cost.set(k, Math.hypot(at.x - from.x, at.y - from.y));
    spots.set(k, at);
    open.push({ i, j, k });
  }
  while (open.length) {
    let best = 0;
    for (let n = 1; n < open.length; n++) if (cost.get(open[n].k)! < cost.get(open[best].k)!) best = n;
    const { i, j, k } = open.splice(best, 1)[0];
    if (done.has(k)) continue;
    done.add(k);
    if (ends(i, j)) {
      const walk: At[] = [to];
      for (let at: number | undefined = k; at !== undefined; at = before.get(at)) walk.unshift(spots.get(at)!);
      walk.unshift(from);
      // Only its corners: straight on for as long as it is open.
      const corners: At[] = [];
      for (let at = 0; at < walk.length - 1;) {
        let next = walk.length - 1;
        while (next > at + 1 && !isOpen(walk[at], walk[next])) next--;
        if (next < walk.length - 1) corners.push(walk[next]);
        at = next;
      }
      return corners;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [ni, nj] = [i + di, j + dj];
      if (!isIn(ni, nj)) continue;
      const [next, far] = [key(ni, nj), cost.get(k)! + Math.hypot(di, dj) * STEP];
      if (far >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, far);
      before.set(next, k);
      spots.set(next, placeOf(ni, nj));
      open.push({ i: ni, j: nj, k: next });
    }
  }
  return undefined;
}

/** Joins some places to `from` again, by ways round what stands on the `cut` joins, with as few of those as can be. Whether one of them can be walked to. */
export function joinRound(graph: NavGraph, level: Solid, cut: readonly (readonly [number, number])[], from: number, to: readonly number[]): boolean {
  const heightOf = (id: number) => graph.height[id];
  const isClear = (id: number) => !level.nearest(graph.x[id], -graph.y[id], heightOf(id) + 0.21, heightOf(id) + 0.85, BODY);
  /** Where one could go round something: from a place to another, and the cell whose floor that is over. */
  const others = new Map<number, { next: number; middle: number }[]>();
  const add = (one: number, other: number, middle: number) => {
    for (const [a, b] of [[one, other], [other, one]]) (others.get(a) ?? others.set(a, []).get(a)!).push({ next: b, middle });
  };
  const byCell = new Map<number, number[]>();
  for (const [a, b] of cut) {
    const [middle, way] = graph.kind[a] === 'cell' ? [a, b] : [b, a];
    if (graph.kind[middle] === 'cell' && heightOf(middle) === heightOf(way)) (byCell.get(middle) ?? byCell.set(middle, []).get(middle)!).push(way);
  }
  /** The cells whose middle nobody gets to: one goes from each of their ways to the others. */
  const past = new Set<number>();
  const goPast = (middle: number) => {
    if (past.has(middle)) return;
    past.add(middle);
    const ways = byCell.get(middle)!;
    ways.forEach((one, i) => { for (const other of ways.slice(i + 1)) add(one, other, middle); });
  };
  for (const [middle, ways] of byCell) {
    if (isClear(middle)) for (const way of ways) add(way, middle, middle);
    // With something on the very middle of it.
    else goPast(middle);
  }
  /** Those that have been found to be shut. */
  const shut = new Set<string>();
  const goals = new Set(to.filter((id) => graph.kind[id] === 'cell' && isClear(id)));
  for (let tries = 0; tries < TRIES; tries++) {
    // The fewest cuts, wherever they are.
    const cost = new Map([[from, 0]]);
    const before = new Map<number, number>();
    const queue = [from];
    let end: number | undefined;
    while (queue.length) {
      const at = queue.shift()!;
      if (goals.has(at)) { end = at; break; }
      const own = cost.get(at)!;
      const go = (next: number, worth: 0 | 1) => {
        if (own + worth >= (cost.get(next) ?? Infinity)) return;
        cost.set(next, own + worth);
        before.set(next, at);
        if (worth) queue.push(next);
        else queue.unshift(next);
      };
      for (const next of graph.next[at]) go(next, 0);
      for (const { next } of others.get(at) ?? []) if (!shut.has(pair(at, next))) go(next, 1);
    }
    if (end === undefined) return false;
    const path = [end];
    while (before.has(path[0])) path.unshift(before.get(path[0])!);
    let isWhole = true;
    for (let i = 0; i + 1 < path.length; i++) {
      const [one, other] = [path[i], path[i + 1]];
      if (graph.next[one].includes(other)) continue;
      const { middle } = others.get(one)!.find(({ next }) => next === other)!;
      const height = heightOf(middle);
      const spot = (id: number): At => ({ x: graph.x[id], y: graph.y[id] });
      const corners = around(level, spot(middle), height, spot(one), spot(other));
      if (!corners) {
        shut.add(pair(one, other));
        // Or round it: a bed is hollow, and its inside is as free as a floor.
        goPast(middle);
        isWhole = false;
        break;
      }
      const added = corners.map(({ x, y }) => {
        graph.x.push(x);
        graph.y.push(y);
        graph.height.push(height);
        graph.floor.push(graph.floor[middle]);
        graph.kind.push('round');
        graph.cell.push(graph.cell[middle]);
        graph.room.push(graph.room[middle]);
        graph.roomKind.push(graph.roomKind[middle]);
        return graph.next.push([]) - 1;
      });
      [one, ...added, other].forEach((id, k, all) => { if (k > 0) { graph.next[all[k - 1]].push(id); graph.next[id].push(all[k - 1]); } });
    }
    if (isWhole) return true;
  }
  return false;
}
