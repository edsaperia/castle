// A hedge maze as plain data: which hedges stand between the cells of a square net. Every cell can be reached from the way
// in, and so can the room in the middle, by one door.
import type { Rng } from '../rng';

/** A place on the net's corners, from 0 to its size, or a cell by its lower corner. */
type Spot = readonly [number, number];

export interface Maze {
  /** Cells along each side. */
  size: number;
  /** The way in is through the lowest row, at this column. */
  entry: number;
  /** The cells of the room in the middle, from its first to its last both ways. */
  room: readonly [number, number];
  /** Straight runs of hedge, from corner to corner. */
  hedges: [Spot, Spot][];
}

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** `size` is odd, and the room three cells across. */
export function makeMaze(size: number, rng: Rng): Maze {
  const middle = (size - 1) / 2;
  const room = [middle - 1, middle + 1] as const;
  const inRoom = ([x, y]: Spot) => x >= room[0] && x <= room[1] && y >= room[0] && y <= room[1];
  const isCell = ([x, y]: Spot) => x >= 0 && y >= 0 && x < size && y < size;
  const name = ([x, y]: Spot) => `${x},${y}`;
  /** Which neighbours have no hedge between them. */
  const open = new Set<string>();
  const join = (a: Spot, b: Spot) => { open.add(`${name(a)} ${name(b)}`).add(`${name(b)} ${name(a)}`); };
  const shuffled = <T>(items: readonly T[]) => items.map((item) => [rng(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

  // The way from cell to cell is dug by going on from the last one for as long as it can, which makes long winding ways.
  const start: Spot = [middle, 0];
  const seen = new Set([name(start)]);
  const trail: Spot[] = [start];
  while (trail.length) {
    const [x, y] = trail[trail.length - 1];
    const next = shuffled(WAYS).map(([dx, dy]): Spot => [x + dx, y + dy]).find((cell) => isCell(cell) && !inRoom(cell) && !seen.has(name(cell)));
    if (!next) {
      trail.pop();
      continue;
    }
    seen.add(name(next));
    join([x, y], next);
    trail.push(next);
  }
  // The room's one door is on the side away from the way in, or at its sides, so that one has to go round.
  const doors: [Spot, Spot][] = [];
  for (let k = room[0]; k <= room[1]; k++) doors.push([[k, room[1]], [k, room[1] + 1]], [[room[0], k], [room[0] - 1, k]], [[room[1], k], [room[1] + 1, k]]);
  join(...doors[Math.floor(rng() * doors.length)]);

  const isOpen = (a: Spot, b: Spot) => inRoom(a) && inRoom(b) || open.has(`${name(a)} ${name(b)}`);
  const hedges: Maze['hedges'] = [];
  // Every line of the net, cut where there is a way through it.
  for (const isAcross of [true, false]) {
    for (let line = 0; line <= size; line++) {
      let from: number | undefined;
      for (let k = 0; k <= size; k++) {
        const [a, b]: [Spot, Spot] = isAcross ? [[k, line - 1], [k, line]] : [[line - 1, k], [line, k]];
        const isWayIn = isAcross && line === 0 && k === middle;
        const stands = k < size && !isWayIn && !isOpen(a, b);
        if (stands) from ??= k;
        else if (from !== undefined) {
          hedges.push(isAcross ? [[from, line], [k, line]] : [[line, from], [line, k]]);
          from = undefined;
        }
      }
    }
  }
  return { size, entry: middle, room, hedges };
}
