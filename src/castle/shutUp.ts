// What burns in a house that is shut up for the winter (docs/ASLEEP.md, *Until spring*): night lights, as few
// as light the ways through the castle, for the one who gets up to find his way by, and none in the other rooms; its fires down to embers but one; and no candle besides.
// What is out is as if it had been put out (snuffed.ts), and nobody's bolt or wing finds it. Plain data.
import type { FloorPlan } from '../floorplan/floorPlan';
import { walksOf } from './askedRooms';
import type { DressedCastle } from './dressCastle';
import type { Lamp } from './lamps';
import { FLOOR } from './measures';
import { EMBERS } from './snuffed';
import { isRoom, type Storeys } from './storeys';

export const SHUT_UP = {
  /** Every place on a way through a room has a night light within so much of it, if the room has a lamp there: 8 m. */
  within: 4,
  /** The night watch's own fire, for somebody has to be up. */
  watch: 0.6,
  /** How much of its light each kind gives as a night light, and what is left of a fire. */
  share: { 'Wall torch': 0.85, 'Floor candelabrum': 0.7, Chandelier: 0.5, Lantern: 1, Fireplace: EMBERS },
} as const satisfies { within: number; watch: number; share: Record<Lamp['kind'], number> };

/** How much of what burns at a place of a room does so from the start, 0 to 1. */
export type BurnsLow = (room: string | null, x: number, y: number) => number;
const ALL: BurnsLow = () => 1;

/** From where a hearth stands to its fire, at most. */
const HEARTH = 0.9;

type Lit = Pick<DressedCastle, 'lamps' | 'furnishings'> & { readonly storeys: Storeys };
const known = new WeakMap<object, BurnsLow>();

/** Of a castle as it is dressed: all of it, but in a house that is asleep until spring. */
export function burnsLowIn(dressed: Lit): BurnsLow {
  if (dressed.storeys.plan.recipe.household !== 'asleep until spring') return ALL;
  const before = known.get(dressed);
  if (before) return before;
  const shares = new Map<string, number>();
  const put = (room: string | null, [x, y]: readonly [number, number, number], share: number) => shares.set(`${room} ${x} ${y}`, share);
  const lamps = dressed.lamps.filter((one): one is Lamp & { room: string } => one.room !== null);
  for (const { room, light } of [...lamps, ...dressed.furnishings.candles]) put(room, light, 0);
  // A table's or a desk's flames are asked after by where it stands (furnishingsView.ts), and a hearth's too.
  const { fires, pieces } = dressed.furnishings;
  for (const { room, at } of pieces) put(room, at, fires.some((one) => one.room === room && Math.hypot(one.light[0] - at[0], one.light[1] - at[1]) < HEARTH) ? SHUT_UP.share.Fireplace : 0);
  for (const { room, light } of fires) put(room, light, SHUT_UP.share.Fireplace);
  for (const one of nightLights(dressed.storeys, lamps)) put(one.room, one.light, SHUT_UP.share[one.kind]);
  const watch = watchIn(dressed.storeys.plan, lamps);
  if (watch) put(watch.room, watch.light, SHUT_UP.watch);
  const low: BurnsLow = (room, x, y) => shares.get(`${room} ${x} ${y}`) ?? 1;
  known.set(dressed, low);
  return low;
}

/** The fire that is kept in: the night watch's, in a guard room, if one has a hearth. */
export const watchIn = ({ rooms }: Pick<FloorPlan, 'rooms'>, lamps: readonly Lamp[]): Lamp | undefined =>
  lamps.find(({ kind, room }) => kind === 'Fireplace' && rooms.some(({ id, purpose }) => id === room && purpose === 'guard room'));

/** The places of a room that the ways through it go by: the middles of its cells, in plan. */
function goneBy(plan: FloorPlan, storeys: Storeys): Map<string, [number, number, number][]> {
  const places = new Map<string, Map<string, [number, number, number]>>();
  for (const { floor, cell } of walksOf(plan).flat()) {
    const own = storeys.at(floor, cell);
    if (!isRoom(own)) continue;
    const room = own.id;
    if (!places.has(room)) places.set(room, new Map());
    const [x, y] = storeys.cells.get(cell)!.centre;
    places.get(room)!.set(`${floor} ${cell}`, [x, y, (floor - 1) * FLOOR]);
  }
  return new Map([...places].map(([room, all]) => [room, [...all.values()]]));
}

/** The lamps that are left burning: always the fires, and of the others as few as light the ways. */
export function nightLights(storeys: Storeys, lamps: readonly (Lamp & { room: string })[]): Lamp[] {
  const ways = goneBy(storeys.plan, storeys);
  const rooms = new Map<string, Lamp[]>();
  for (const one of lamps) rooms.set(one.room, [...(rooms.get(one.room) ?? []), one]);
  return [...rooms].flatMap(([room, own]) => {
    const others = own.filter(({ kind }) => kind !== 'Fireplace');
    const reaches = ({ light: [x, y, z] }: Lamp, [u, v, foot]: readonly [number, number, number]) => Math.hypot(x - u, y - v) < SHUT_UP.within && z > foot && z < foot + 2 * FLOOR;
    let dark = (ways.get(room) ?? []).filter((place) => others.some((one) => reaches(one, place)));
    const left: Lamp[] = [];
    while (dark.length) {
      // The one that lights the most of what is dark still; of equals a small one, for nobody lights a chandelier to go to bed.
      const worth = (one: Lamp) => dark.filter((place) => reaches(one, place)).length - (one.kind === 'Chandelier' ? 0.5 : 0);
      const [best] = others.filter((one) => !left.includes(one)).sort((a, b) => worth(b) - worth(a));
      left.push(best);
      dark = dark.filter((place) => !reaches(best, place));
    }
    return [...own.filter(({ kind }) => kind === 'Fireplace'), ...left];
  });
}
