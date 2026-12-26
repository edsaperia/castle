import type { Rng } from '../rng';
import type { Lattice } from './lattice';

/** A corridor to find on one floor, from beside one group of cells to beside another. */
export interface Net {
  from: readonly number[];
  /** Its other end; or null to stop at any cell of the mirror line, where it meets its own mirror image. */
  to: readonly number[] | null;
  allowed: (cell: number) => boolean;
  /** Where it stops, if `to` is null and that is not the mirror line of a castle laid out in half. */
  isEnd?: (cell: number) => boolean;
  /** Whether it needs cells of its own even between groups that are side by side. */
  ownCells?: boolean;
}

/** How much searching a castle may still have. It counts searches, not time, so a castle comes out the same on any machine. */
export interface Effort {
  left: number;
}

/** A castle has used up its searching without being finished. */
export class OutOfEffort extends Error {}

const ROUNDS = 24;
/** What a turn costs, against 1 for a cell. */
const TURN = 0.6;
/** What it costs to run beside another corridor, which leaves no space between for rooms to hang from either. */
const BESIDE = 0.7;

/**
 * Finds corridors that share no cell with each other, or returns null if it cannot.
 *
 * The corridors first go where they like, and may overlap. Then those that overlap are found again, round after
 * round, with shared cells dearer each time, until each cell is left to the corridor that needs it most. (This is how
 * circuit boards are routed: "negotiated congestion".) Two groups already side by side need no corridor: an empty list.
 *
 * With a symmetry about the middle, `imagesOf` lists each cell with its images. A corridor then takes the images of its
 * cells too, so that it keeps clear of its own images and the others'.
 */
export function findCorridors(lattice: Lattice, nets: readonly Net[], costOf: (cell: number) => number, effort: Effort, rng: Rng,
  imagesOf?: readonly (readonly number[])[]): number[][] | null {
  const { neighbours, count } = lattice;
  const own = new Float64Array(count);
  for (let cell = 0; cell < count; cell++) own[cell] = costOf(cell) + rng() * 0.5;
  const history = new Float64Array(count);
  const users = new Uint8Array(count);
  /** How many corridor cells are right beside each cell. */
  const beside = new Uint8Array(count);
  const mark = (path: readonly number[], change: 1 | -1) => {
    for (const one of path) {
      for (const cell of imagesOf ? imagesOf[one] : [one]) {
        users[cell] += change;
        for (const n of neighbours[cell]) if (n >= 0) beside[n] += change;
      }
    }
  };
  const cost = new Float64Array(count);
  const search = makeSearch(lattice, cost);
  // Many corridors of a floor share one rule.
  const tables = new Map<Net['allowed'], Uint8Array>();
  const allowed = nets.map(({ allowed: rule }) => {
    const known = tables.get(rule);
    if (known) return known;
    const table = new Uint8Array(count);
    for (let cell = 0; cell < count; cell++) table[cell] = rule(cell) ? 1 : 0;
    tables.set(rule, table);
    return table;
  });

  const touching = (net: Net) => !net.ownCells && net.to !== null && net.from.some((cell) => neighbours[cell].some((n) => net.to!.includes(n)));
  const found: number[][] = nets.map(() => []);
  let waiting = nets.flatMap((net, i) => (touching(net) ? [] : [i]));
  for (let round = 0; round < ROUNDS; round++) {
    const crowding = 0.5 * 1.35 ** round;
    for (const i of waiting) {
      if (effort.left-- <= 0) throw new OutOfEffort();
      mark(found[i], -1);
      for (let cell = 0; cell < count; cell++) cost[cell] = (own[cell] + history[cell] + BESIDE * beside[cell]) * (1 + crowding * users[cell]);
      const path = search(nets[i], allowed[i]);
      if (!path) return null;
      mark(path, 1);
      found[i] = path;
    }
    // Once over again for all of them, now that each can see where the others are.
    if (round === 0 && waiting.length > 1) continue;
    waiting = found.flatMap((path, i) => (path.some((cell) => users[cell] > 1) ? [i] : []));
    if (waiting.length === 0) return found;
    for (let cell = 0; cell < count; cell++) if (users[cell] > 1) history[cell] += 0.5;
  }
  return null;
}

/**
 * The cheapest way for one corridor (Dijkstra), where each cell costs what `cost` says at the time. The direction it came
 * from is part of the state, so that turns can cost.
 */
function makeSearch(lattice: Lattice, cost: Float64Array) {
  const { neighbours, besides, count } = lattice;
  const states = count * 4;
  const best = new Float64Array(states);
  const cameFrom = new Int32Array(states);
  const goal = new Uint8Array(count);
  const heap = new Heap();
  const reach = (state: number, sum: number, from: number) => {
    if (sum >= best[state]) return;
    best[state] = sum;
    cameFrom[state] = from;
    heap.push(sum, state);
  };

  return (net: Net, allowed: Uint8Array): number[] | null => {
    best.fill(Infinity);
    goal.fill(0);
    heap.clear();
    if (net.to) {
      for (const cell of net.to) for (const n of neighbours[cell]) if (n >= 0) goal[n] = 1;
    } else {
      for (let cell = 0; cell < count; cell++) if (net.isEnd ? net.isEnd(cell) : lattice.b(cell) === 0) goal[cell] = 1;
    }
    for (const cell of net.from) {
      neighbours[cell].forEach((n, way) => { if (n >= 0 && allowed[n]) reach(n * 4 + way, cost[n], -1); });
    }
    while (heap.size > 0) {
      const sum = heap.leastKey;
      const state = heap.pop();
      if (sum > best[state]) continue;
      const [cell, way] = [state >> 2, state & 3];
      if (goal[cell]) {
        const path = [];
        for (let s = state; s >= 0; s = cameFrom[s]) path.push(s >> 2);
        return path.reverse();
      }
      for (let turn = 0; turn < 4; turn++) {
        const n = besides[cell * 4 + turn];
        if (n >= 0 && allowed[n]) reach(n * 4 + turn, sum + cost[n] + (turn === way ? 0 : TURN), state);
      }
    }
    return null;
  };
}

/** A binary heap: the smallest key first. Which of two equal keys comes first decides between corridors, so it must not change. */
class Heap {
  private readonly keys: number[] = [];
  private readonly values: number[] = [];
  size = 0;

  clear() {
    this.size = 0;
  }

  get leastKey(): number {
    return this.keys[0];
  }

  push(key: number, value: number) {
    const { keys, values } = this;
    let i = this.size++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      keys[i] = keys[up];
      values[i] = values[up];
      i = up;
    }
    keys[i] = key;
    values[i] = value;
  }

  /** Takes the value with the least key. */
  pop(): number {
    const { keys, values } = this;
    const top = values[0];
    const size = --this.size;
    const key = keys[size];
    const value = values[size];
    for (let i = 0; ;) {
      let least = 2 * i + 1;
      if (least + 1 < size && keys[least + 1] < keys[least]) least++;
      if (least >= size || keys[least] >= key) {
        keys[i] = key;
        values[i] = value;
        return top;
      }
      keys[i] = keys[least];
      values[i] = values[least];
      i = least;
    }
  }
}
