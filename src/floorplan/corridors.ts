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
  const search = makeSearch(lattice);
  const allowed = nets.map((net) => Uint8Array.from({ length: count }, (_, cell) => (net.allowed(cell) ? 1 : 0)));

  const touching = (net: Net) => !net.ownCells && net.to !== null && net.from.some((cell) => neighbours[cell].some((n) => net.to!.includes(n)));
  const found: number[][] = nets.map(() => []);
  let waiting = nets.flatMap((net, i) => (touching(net) ? [] : [i]));
  for (let round = 0; round < ROUNDS; round++) {
    const crowding = 0.5 * 1.35 ** round;
    for (const i of waiting) {
      if (effort.left-- <= 0) throw new OutOfEffort();
      mark(found[i], -1);
      const path = search(nets[i], allowed[i], (cell) => (own[cell] + history[cell] + BESIDE * beside[cell]) * (1 + crowding * users[cell]));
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

/** The cheapest way for one corridor (Dijkstra). The direction it came from is part of the state, so that turns can cost. */
function makeSearch(lattice: Lattice) {
  const { neighbours, count } = lattice;
  const states = count * 4;
  const best = new Float64Array(states);
  const cameFrom = new Int32Array(states);
  const goal = new Uint8Array(count);

  return (net: Net, allowed: Uint8Array, cost: (cell: number) => number): number[] | null => {
    best.fill(Infinity);
    goal.fill(0);
    if (net.to) for (const cell of net.to) for (const n of neighbours[cell]) if (n >= 0) goal[n] = 1;
    const isGoal = (cell: number) => (net.to ? goal[cell] === 1 : net.isEnd ? net.isEnd(cell) : lattice.b(cell) === 0);
    const heap = makeHeap();
    const reach = (cell: number, way: number, sum: number, from: number) => {
      const state = cell * 4 + way;
      if (sum >= best[state]) return;
      best[state] = sum;
      cameFrom[state] = from;
      heap.push(sum, state);
    };
    for (const cell of net.from) {
      neighbours[cell].forEach((n, way) => { if (n >= 0 && allowed[n]) reach(n, way, cost(n), -1); });
    }
    for (let top = heap.pop(); top; top = heap.pop()) {
      const [sum, state] = top;
      if (sum > best[state]) continue;
      const [cell, way] = [state >> 2, state & 3];
      if (isGoal(cell)) {
        const path = [];
        for (let s = state; s >= 0; s = cameFrom[s]) path.push(s >> 2);
        return path.reverse();
      }
      neighbours[cell].forEach((n, turn) => {
        if (n >= 0 && allowed[n]) reach(n, turn, sum + cost(n) + (turn === way ? 0 : TURN), state);
      });
    }
    return null;
  };
}

/** A binary heap: the smallest key first. */
function makeHeap() {
  const items: [key: number, value: number][] = [];
  return {
    push(key: number, value: number) {
      let i = items.push([key, value]) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (items[up][0] <= items[i][0]) break;
        [items[up], items[i]] = [items[i], items[up]];
        i = up;
      }
    },
    pop(): [number, number] | undefined {
      const top = items[0];
      const last = items.pop();
      if (items.length > 0 && last) {
        items[0] = last;
        for (let i = 0; ;) {
          let least = i;
          for (const child of [2 * i + 1, 2 * i + 2]) if (child < items.length && items[child][0] < items[least][0]) least = child;
          if (least === i) break;
          [items[least], items[i]] = [items[i], items[least]];
          i = least;
        }
      }
      return top;
    },
  };
}
