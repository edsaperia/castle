// Who is asleep in a castle whose house sleeps by day (docs/ASLEEP.md): in a few of its bedchambers, with the curtains
// drawn, one of the house each. The bats hang from a bar under the ceiling, and the owls sit in their beds. Plain data: features/sleepers.ts draws them.
import type { Point } from '../grid/grid';
import type { HOW_ASLEEP } from '../guards/gaoler';
import type { HouseName } from '../houses';
import { metres } from '../scale';
import type { Room } from '../floorplan/floorPlan';
import type { CastleWindow } from './dressCastle';
import type { Furnishing, Furnishings, FurnishingKind, RoomFurnishings } from './furnish';
import type { Footprint } from './footprint';
import { frameOf } from './halfWall';
import { FLOOR, HALF_WALL } from './measures';
import type { Lamp } from './lamps';
import { isBuilt, type Storeys } from './storeys';

export const ASLEEP = {
  /** So many rooms of a castle have somebody asleep in them. */
  most: 3,
  /** And so many at least, where there are beds for them. */
  least: 2,
  /** How much of the day still gets in where the curtains are drawn. */
  letsIn: 0.05,
  /** And how much of all the light that gets in there, by the doors too, is left: the day is so much lighter everywhere else (`DAY_INDOORS`). */
  dark: 0.22,
  /** Clear of walls and of what is taller than `under` round where one hangs: their ears are over the rest. */
  clear: metres(0.62),
  under: metres(1),
  /** And so far from a lamp or a fire on the wall. */
  fromFire: metres(1.6),
  /** How far a curtain goes past its window at each side, over its top and below its sill. */
  over: { side: metres(0.16), top: metres(0.16), foot: metres(0.22) },
} as const;

/** Where one hangs: the place on the floor under the middle of its bar, facing the way they do, in plan coordinates and a height. */
export interface Sleeper { readonly room: string; readonly at: readonly [x: number, y: number, z: number]; readonly facing: number; /** Hanging from a bar, flat on a bed or a floor, on a stool at a table, or a goose with her head under her wing. */ readonly how: keyof typeof HOW_ASLEEP }

export interface Sleepers extends Furnishings { readonly asleep: readonly Sleeper[] }

/** Proper beds, for a day bed is in any parlour: how high one lies on each, and how far from its head an owl sits, in metres (src/props/beds.ts). */
const BEDS: Partial<Record<FurnishingKind, { readonly high: number; readonly out: number }>> = {
  'Four-poster bed': { high: 0.67, out: 0.85 }, 'Canopy bed': { high: 0.59, out: 0.85 }, 'Single bed': { high: 0.51, out: 0.8 },
};
/** The houses that sleep by day, and how: the bats from a bar, the owls sitting up in bed. */
export const SLEEPS: Partial<Record<HouseName, 'hanging' | 'lying'>> = { dangle: 'hanging', hoot: 'lying' };

interface Within {
  readonly how: 'hanging' | 'lying';
  readonly storeys: Storeys;
  readonly windows: readonly CastleWindow[];
  readonly furnishings: Pick<RoomFurnishings, 'models' | 'pieces'>;
  /** Nobody hangs over a fire, nor before a torch. */
  readonly lamps: readonly Pick<Lamp, 'room' | 'at'>[];
  /** What the door leaves of a room take up, standing open. */
  leavesIn(room: string): readonly Footprint[];
  chance(name: string): number;
  /** Rooms that a heist's crew have something to do in come first. */
  readonly visited: ReadonlySet<string>;
  /** And before all, the best bedchamber that it was asked for, where something lies to be taken. */
  readonly bedside?: string;
}

/** Where in a room somebody could sleep: in its bed, or from its ceiling, with nothing tall about them, and as near to a bed as can be. */
function placeIn({ how, storeys, furnishings, leavesIn, lamps, chance }: Within, room: Room): Sleeper | undefined {
  const pieces = furnishings.pieces.filter((piece) => piece.room === room.id);
  const z = (room.floor - 1) * FLOOR;
  const tall = pieces.filter(({ block }) => block && block.height > ASLEEP.under);
  const [bed] = pieces.filter((piece) => furnishings.models[piece.model].kind in BEDS);
  if (how === 'lying') {
    const { high, out } = BEDS[furnishings.models[bed.model].kind]!;
    const { at: [x, y], facing } = bed;
    return { room: room.id, at: [x + Math.cos(facing) * metres(out), y + Math.sin(facing) * metres(out), z + metres(high)], facing, how };
  }
  const all = room.cells.flatMap((id) => {
    const { centre: [cx, cy], sides } = storeys.cells.get(id)!;
    return [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].flatMap(([dx, dy], k) => {
      const [x, y] = [cx + dx, cy + dy];
      const isBlocked = sides.some((side) => storeys.standing(room.floor, id, side).kind !== 'clear' && farFrom([x, y], side.from, side.to) < HALF_WALL + ASLEEP.clear)
        || tall.some((piece) => Math.hypot(piece.at[0] - x, piece.at[1] - y) < ASLEEP.clear + reachOf(piece))
        || leavesIn(room.id).some(({ at, long }) => Math.hypot(at[0] - x, at[1] - y) < ASLEEP.clear + long)
        || lamps.some((lamp) => lamp.room === room.id && Math.hypot(lamp.at[0] - x, lamp.at[1] - y) < ASLEEP.fromFire);
      if (isBlocked) return [];
      return [{ x, y, by: Math.hypot(bed.at[0] - x, bed.at[1] - y) + 0.2 * chance(`hangs ${id} ${k}`) }];
    });
  });
  const [best] = all.sort((a, b) => a.by - b.by);
  // They face away from their bed, into the room.
  return best && { room: room.id, at: [best.x, best.y, z], facing: Math.atan2(best.y - bed.at[1], best.x - bed.at[0]), how: 'hanging' };
}
const reachOf = ({ block }: Furnishing) => (block ? Math.hypot(block.width / 2, (block.to - block.from) / 2) : 0);
export function farFrom([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
}

/** The rooms with somebody asleep in them, and where: bedchambers with windows that can be drawn over, and all of a room's or none. */
export function sleepersIn(own: Within): Sleeper[] {
  const { storeys, windows, furnishings, chance, visited, bedside } = own;
  const beds = new Set(furnishings.pieces.flatMap((piece) => (furnishings.models[piece.model].kind in BEDS ? [piece.room] : [])));
  return storeys.plan.rooms
    // A room without a window is dark as it is.
    .filter(({ id }) => beds.has(id) && windows.every(({ room, isOpen, storeys: high }) => room !== id || (!isOpen && high === 1)))
    // A way straight into the open lets the day in, whatever is drawn: only where a heist is sent, or where there are too few without.
    .map((room) => ({ room, isOpen: room.id !== bedside && storeys.plan.openings.some((way) => way.floor === room.floor && way.between.some((cell, k) => room.cells.includes(cell) && !isBuilt(storeys.at(room.floor, way.between[1 - k])))) }))
    .map(({ room, isOpen }) => ({ room, isOpen, by: (isOpen ? 3 : room.id === bedside ? -1 : visited.has(room.id) ? 0 : 1) + chance(`asleep ${room.id}`) }))
    .sort((a, b) => a.by - b.by)
    .flatMap(({ room, isOpen }) => { const place = placeIn(own, room); return place ? [{ place, isOpen }] : []; })
    .filter(({ isOpen }, i) => i < (isOpen ? ASLEEP.least : ASLEEP.most))
    .map(({ place }) => place);
}

/** The curtains over the windows of those rooms, a model for each size. */
export function curtainsOver(windows: readonly CastleWindow[], storeys: Storeys): Furnishings {
  const { side: past, top: above, foot: below } = ASLEEP.over;
  const all: Furnishings = { models: [], pieces: [] };
  const numbers = new Map<string, number>();
  for (const { room, cell, side: i, width, foot, top } of windows) {
    const side = storeys.cells.get(cell)!.sides[i];
    const { at, length } = frameOf(side.from, side.to, 0);
    const [[x, y], [ix, iy]] = [at(length / 2, HALF_WALL, 0), at(length / 2, HALF_WALL + 1, 0)];
    // Not into the corners of the room.
    const [wide, high] = [Math.min(width + 2 * past, length - 0.08), top - foot + above + below];
    const key = `${wide.toFixed(3)} ${high.toFixed(3)}`;
    if (!numbers.has(key)) numbers.set(key, all.models.push({ kind: 'Drawn curtains', width: wide, length: high, version: 0 }) - 1);
    all.pieces.push({ model: numbers.get(key)!, room, at: [x, y, foot - below], facing: Math.atan2(iy - y, ix - x), block: null });
  }
  return all;
}
