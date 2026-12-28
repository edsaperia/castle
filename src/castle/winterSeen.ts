// What says of a house, without a word, that it is put up for the winter (docs/ASLEEP.md, *Until spring*): its honey, and
// its tables, chairs and the rest under dust sheets; and which of a heist's ways go by nothing of it. The
// furnishing asks, and puts something there; and the test asks the same. Plain data.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { DressedCastle } from './dressCastle';
import type { FurnishingKind } from './furnish';
import { isRoom, type Storeys } from './storeys';

/** Seen by whoever comes in at a door: before them, so far off in grid units and this near to straight ahead, as a cosine; or close by the door, a little to a side. */
const SEEN = { far: 6, ahead: 0.7, near: 2.2, aside: 0.1 } as const;

/** Where one comes into a room, and which way. */
export interface ComesIn { readonly room: string; readonly at: Point; readonly way: number }

/** Every doorway by which a way goes from one of its rooms into the next, looking straight in and on to where it goes out again; and the room that it sets out from, from its middle to the door. */
export function comesInBy(storeys: Storeys, rooms: readonly string[]): ComesIn[] {
  const between = (one: string, other: string | undefined) => storeys.plan.openings.flatMap(({ floor, between: cells, edge: [[ax, ay], [bx, by]] }) => {
    const own = cells.map((cell) => { const at = storeys.at(floor, cell); return isRoom(at) ? at.id : undefined; });
    const into = own.indexOf(other);
    return other !== undefined && into >= 0 && own[1 - into] === one && one !== other ? [{ at: [(ax + bx) / 2, (ay + by) / 2] as const, from: cells[1 - into], to: cells[into] }] : [];
  });
  const [first, second] = rooms;
  const cells = storeys.plan.rooms.find(({ id }) => id === first)?.cells.map((cell) => storeys.cells.get(cell)!.centre) ?? [];
  const middle = [0, 1].map((k) => cells.reduce((sum, centre) => sum + centre[k], 0) / cells.length) as [number, number];
  const setsOut = between(first, second).map(({ at }): ComesIn => ({ room: first, at: middle, way: Math.atan2(at[1] - middle[1], at[0] - middle[0]) }));
  return [...setsOut, ...rooms.slice(1).flatMap((room, i) => between(rooms[i], room).flatMap(({ at, from, to }): ComesIn[] => {
    const [[ax, ay], [bx, by]] = [from, to].map((cell) => storeys.cells.get(cell)!.centre);
    const out = between(room, rooms[i + 2]).map((next): ComesIn => ({ room, at, way: Math.atan2(next.at[1] - at[1], next.at[0] - at[0]) }));
    return [{ room, at, way: Math.atan2(by - ay, bx - ax) }, ...out];
  }))];
}

export function isSeen({ at: [x, y], way }: ComesIn, [u, v]: readonly number[]): boolean {
  const [dx, dy] = [u - x, v - y];
  const far = Math.hypot(dx, dy);
  const ahead = (dx * Math.cos(way) + dy * Math.sin(way)) / (far || 1);
  return (far < SEEN.far && ahead > SEEN.ahead) || (far < SEEN.near && ahead > SEEN.aside);
}

/** Something that tells of it: in which room, and where. */
export interface Trace { readonly room: string; readonly at: readonly number[] }
type Furnished = Pick<DressedCastle['furnishings'], 'models' | 'pieces'>;
const TELLS: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>(['Honey pots']);
export const tracesOf = ({ models, pieces }: Furnished): Trace[] => pieces.filter(({ model }) => models[model].isPutUp || TELLS.has(models[model].kind));

/** Those of a heist's ways that go by none of it, by their rooms in order. */
export function waysWithout(storeys: Storeys, traces: readonly Trace[]): (readonly string[])[] {
  return waysOf(storeys.plan).filter((rooms) => !comesInBy(storeys, rooms).some((one) => traces.some((trace) => trace.room === one.room && isSeen(one, trace.at))));
}
export const waysOf = ({ critical }: Pick<FloorPlan, 'critical'>): (readonly string[])[] => (critical?.ways ?? []).flatMap((way) => (way.given ? [way.rooms] : []));

/** What says of a house that it is out hunting (docs/HEIST.md, *Who is at home*): its breakfast left, and the racks that its boots and its spears are gone from. */
export const huntTracesOf = ({ models, pieces }: Furnished): Trace[] => pieces.filter(({ model }) => { const { kind, isLeft, isEmpty } = models[model]; return isLeft || kind === 'Boot rack' || (kind === 'Weapon rack' && isEmpty); });
