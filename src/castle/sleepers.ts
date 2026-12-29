// Who is asleep in a castle whose house sleeps by day (docs/ASLEEP.md): in a few of its bedchambers, with the curtains
// drawn, one of the house each. The bats hang from a bar under the ceiling, and the owls sit in their beds. Plain data: features/sleepers.ts draws them.
import type { Point } from '../grid/grid';
import type { HOW_ASLEEP } from '../guards/gaoler';
import type { HouseName } from '../houses';
import { SMALL_BED } from '../furnitureFitting';
import { livingOf } from './means';
import { metres } from '../scale';
import { isCell, isJail, type Room } from '../floorplan/floorPlan';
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
export interface Sleeper { readonly room: string; readonly at: readonly [x: number, y: number, z: number]; readonly facing: number; /** Hanging from a bar, flat on a floor, in a bed, on a stool at a table, or a goose with her head under her wing. */ readonly how: keyof typeof HOW_ASLEEP; /** One of the family, asleep from the ball: unarmed, with nothing to guard, and nothing wakes him. */ readonly isGuest?: true; /** Where the flame of a night light by the bed is, for one who does not care for the dark. */ readonly nightLight?: readonly [x: number, y: number, z: number]; /** In a light room, whose windows are not drawn over. */ readonly isInLight?: true; /** How high the ceiling is that his bar hangs from, if not one floor. */ readonly under?: number }

/** Those who sleep in a dark room, behind its drawn curtains: all of them but one in the light of the top room, by his bell. */
export const inTheDark = <T extends Pick<Sleeper, 'isInLight'>>(asleep: readonly T[]): T[] => asleep.filter(({ isInLight }) => !isInLight);

export interface Sleepers extends Furnishings { readonly asleep: readonly Sleeper[] }

/** Proper beds, for a day bed is in any parlour, and how high the covers of each are (src/props/beds.ts). */
const COVERS: Partial<Record<FurnishingKind, number>> = { 'Four-poster bed': metres(0.62), 'Canopy bed': metres(0.54), 'Single bed': metres(0.5), 'Straw bed': metres(0.32) };
/** The houses that sleep by day, and how: the bats from a bar, the owls sitting up in bed. */
export const SLEEPS: Partial<Record<HouseName, 'hanging' | 'lying'>> = { dangle: 'hanging', hoot: 'lying' };

interface Within {
  readonly how: 'hanging' | 'lying' | 'inBed' | 'onBack';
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

/** How far in from its foot a bear is, whose chin is then on the footboard: he is as long as his bed, and went to it the wrong way round. And how far from its head an owl sits. */
const CHIN_ON = metres(0.86);
const SITS = metres(0.85);
/** And one on his back, his head on the pillow, in a bed that ends long before he does. */
const ON_BACK = metres(1.2);
/** On top of the covers of a room's own bed: a bear is too warm for under them, and an owl sits, facing its foot, and a mouse is on his back. */
function onBed({ furnishings }: Pick<Within, 'furnishings'>, room: Room, how: 'lying' | 'inBed' | 'onBack'): Sleeper | undefined {
  // The widest there is.
  const [bed] = furnishings.pieces.filter((piece) => piece.room === room.id && furnishings.models[piece.model].kind in COVERS).sort((a, b) => furnishings.models[b.model].width - furnishings.models[a.model].width);
  if (!bed) return undefined;
  const { kind, furniture, isSmall } = furnishings.models[bed.model];
  const isBears = how === 'inBed';
  const out = isBears ? furniture!.depth - CHIN_ON : how === 'onBack' ? ON_BACK : SITS;
  return { room: room.id, at: [bed.at[0] + Math.cos(bed.facing) * out, bed.at[1] + Math.sin(bed.facing) * out, bed.at[2] + COVERS[kind]! * (isSmall ? SMALL_BED : 1)], facing: bed.facing + (how === 'lying' ? 0 : Math.PI), how };
}

/** So high over the floor under him is the middle of one who hangs, whose face is the lowest of him. */
const HANGS = metres(1.7);
/** Where the face of one in bed is, in the drawing, and which way, as a yaw: over the foot of the bed. And of one who hangs, all of him. */
export const faceOf = ({ at: [x, y, z], facing, how }: Pick<Sleeper, 'at' | 'facing' | 'how'>) => ({ x, y: how === 'hanging' ? z + HANGS : z, z: -y, yaw: facing + Math.PI / 2 });

/** Beside his bed, by its foot: on the side where nothing stands, if there is one. */
export function potBy({ room, at: [x, y] }: Sleeper, { models, pieces }: Pick<RoomFurnishings, 'models' | 'pieces'>): readonly [number, number, number] {
  const [bed] = pieces.filter((piece) => piece.room === room && models[piece.model].kind in COVERS).sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y));
  const [fx, fy] = [Math.cos(bed.facing), Math.sin(bed.facing)];
  const { width, furniture } = models[bed.model];
  const places = [1, -1].map((side): [number, number] => { const [out, aside] = [furniture!.depth - metres(0.35), side * (width / 2 + metres(0.36))]; return [bed.at[0] + fx * out - fy * aside, bed.at[1] + fy * out + fx * aside]; });
  const free = ([u, v]: readonly [number, number]) => Math.min(...pieces.filter((piece) => piece.room === room && piece !== bed && piece.block).map((piece) => Math.hypot(piece.at[0] - u, piece.at[1] - v) - reachOf(piece)));
  const [px, py] = free(places[0]) >= free(places[1]) ? places[0] : places[1];
  return [px, py, bed.at[2]];
}

/** Where in a room somebody could hang: from its ceiling, with nothing tall about them, and as near to a bed as can be. */
function placeIn({ storeys, furnishings, leavesIn, lamps, chance }: Within, room: Room): Sleeper | undefined {
  const pieces = furnishings.pieces.filter((piece) => piece.room === room.id);
  const z = (room.floor - 1) * FLOOR;
  const tall = pieces.filter(({ block }) => block && block.height > ASLEEP.under);
  const [bed] = pieces.filter((piece) => furnishings.models[piece.model].kind in COVERS);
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
  // They face away from their bed, into the room: a guard's model looks the other way from its `facing`.
  return best && { room: room.id, at: [best.x, best.y, z], facing: Math.atan2(bed.at[1] - best.y, bed.at[0] - best.x), how: 'hanging' };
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
  const beds = new Set(furnishings.pieces.flatMap((piece) => (furnishings.models[piece.model].kind in COVERS ? [piece.room] : [])));
  return storeys.plan.rooms
    // A room without a window is dark as it is.
    // Nor does anybody of the house sleep in the bed of whoever is locked up, nor where their door is kept.
    .filter((room) => !isCell(room) && !isJail(room))
    .filter(({ id }) => beds.has(id) && windows.every(({ room, isOpen, storeys: high }) => room !== id || (!isOpen && high === 1)))
    // A way straight into the open lets the day in, whatever is drawn: only where a heist is sent, or where there are too few without.
    .map((room) => ({ room, isOpen: room.id !== bedside && storeys.plan.openings.some((way) => way.floor === room.floor && way.between.some((cell, k) => room.cells.includes(cell) && !isBuilt(storeys.at(room.floor, way.between[1 - k])))) }))
    .map(({ room, isOpen }) => ({ room, isOpen, by: (isOpen ? 3 : room.id === bedside ? -1 : visited.has(room.id) ? 0 : 1) + chance(`asleep ${room.id}`) }))
    .sort((a, b) => a.by - b.by)
    .flatMap(({ room, isOpen }) => { const place = own.how === 'hanging' ? placeIn(own, room) : onBed(own, room, own.how); return place ? [{ place, isOpen }] : []; })
    .filter(({ isOpen }, i) => i < (isOpen ? ASLEEP.least : ASLEEP.most))
    .map(({ place }) => place);
}

/** The curtains over the windows of those rooms, a model for each size. */
export function curtainsOver(windows: readonly CastleWindow[], storeys: Storeys): Furnishings {
  const { side: past, top: above, foot: below } = ASLEEP.over;
  const all: Furnishings = { models: [], pieces: [] };
  const { ware } = livingOf(storeys.plan.recipe.means);
  const numbers = new Map<string, number>();
  for (const { room, cell, side: i, width, foot, top } of windows) {
    const side = storeys.cells.get(cell)!.sides[i];
    const { at, length } = frameOf(side.from, side.to, 0);
    const [[x, y], [ix, iy]] = [at(length / 2, HALF_WALL, 0), at(length / 2, HALF_WALL + 1, 0)];
    // Not into the corners of the room.
    const [wide, high] = [Math.min(width + 2 * past, length - 0.08), top - foot + above + below];
    const key = `${wide.toFixed(3)} ${high.toFixed(3)}`;
    if (!numbers.has(key)) numbers.set(key, all.models.push({ kind: 'Drawn curtains', width: wide, length: high, version: 0, ...(ware && { ware }) }) - 1);
    all.pieces.push({ model: numbers.get(key)!, room, at: [x, y, foot - below], facing: Math.atan2(iy - y, ix - x), block: null });
  }
  return all;
}
