import type { Rng } from '../rng';
import type { Motion } from '../symmetry/symmetry';
import type { Building } from './building';
import { joined } from './channel';
import { imagesOf } from './lattice';

/** The share of the rooms that could be changed that are. */
const CHANGED = 0.2;

/**
 * Makes a finished symmetric castle nearly symmetric: some of its own rooms at the ends of the ways get their door
 * in another wall, or a wall across them. Every cell keeps its kind, and every room its way in. Both parts of a room with
 * a wall across it have more than `smallest` cells.
 */
export function vary(building: Building, motions: readonly Motion[], rng: Rng, smallest = 0): void {
  // Each change is made in one place only.
  building.endSymmetry();
  const { lattice, rooms } = building;
  const images = motions.map((motion) => imagesOf(lattice, motion));
  const pick = <T>(choices: readonly T[]): T => choices[Math.floor(rng() * choices.length)];
  const doorsOf = new Map<number, typeof building.openings>();
  for (const opening of building.openings) {
    const ends = [opening.one, opening.other].map((cell) => building.owner[opening.floor][cell]);
    if (ends[0] === ends[1]) continue;
    for (const end of ends) doorsOf.set(end, [...(doorsOf.get(end) ?? []), opening]);
  }
  const isEnd = (index: number) => {
    const { kind, place, connection, cells } = rooms[index];
    return kind === 'chamber' && place === null && connection === null && cells.length > 0 && doorsOf.get(index)?.length === 1;
  };
  const ends = rooms.flatMap((_, index) => (isEnd(index) ? [index] : []));
  const changed = new Set<string>();
  const drop = new Set<(typeof building.openings)[number]>();
  let left = Math.max(1, Math.round((ends.length * CHANGED) / motions.length));
  for (const index of ends.map((end) => [rng(), end]).sort((x, y) => x[0] - y[0]).map(([, end]) => end)) {
    if (left === 0) break;
    const { floor, cells } = rooms[index];
    const group = new Set(cells);
    // One room out of each set of images, and none that is its own image: that would change nothing that shows.
    if (images.slice(1).some((image) => cells.some((cell) => group.has(image[cell]) || changed.has(`${floor}/${image[cell]}`)))) continue;
    const door = doorsOf.get(index)![0];
    const doorCell = group.has(door.one) ? door.one : door.other;
    const others = cells.flatMap((cell) => lattice.neighbours[cell].filter((n) => {
      const owner = n < 0 ? -1 : building.owner[floor][n];
      if (owner < 0 || group.has(n) || (cell === doorCell && (n === door.one || n === door.other))) return false;
      const { kind, floor: on } = rooms[owner];
      return on === floor && !isEnd(owner) && ['corridor', 'courtyard', 'greatHall', 'chamber', 'wallWalk'].includes(kind);
    }).map((n) => ({ cell, n })));
    const cuts = [lattice.a, lattice.b].flatMap((axis) => range(Math.min(...cells.map(axis)) + 1, Math.max(...cells.map(axis))).map((at) => ({ axis, at })));
    if (others.length > 0 && (cuts.length === 0 || rng() < 0.5)) {
      const { cell, n } = pick(others);
      drop.add(door);
      building.open(floor, n, cell);
    } else if (cuts.length > 0) {
      const { axis, at } = pick(cuts);
      const far = cells.filter((cell) => (axis(cell) < at) !== (axis(doorCell) < at));
      // Both parts must hang together, and in a castle without closets neither may be one.
      const parts = [far, cells.filter((cell) => !far.includes(cell))];
      if (parts.some((part) => part.length <= smallest || joined(lattice, part).length !== 1)) continue;
      const between = building.openings.filter((opening) => opening.floor === floor && group.has(opening.one) && group.has(opening.other) && far.includes(opening.one) !== far.includes(opening.other));
      if (between.length === 0) continue;
      for (const opening of between) drop.add(opening);
      rooms[index].cells = cells.filter((cell) => !far.includes(cell));
      building.addRoom('chamber', floor, far);
      const { one, other } = pick(between);
      building.open(floor, one, other);
    } else {
      continue;
    }
    for (const cell of cells) changed.add(`${floor}/${cell}`);
    left--;
  }
  const kept = building.openings.filter((opening) => !drop.has(opening));
  building.openings.splice(0, building.openings.length, ...kept);
}

const range = (from: number, to: number) => Array.from({ length: Math.max(to - from + 1, 0) }, (_, i) => from + i);
