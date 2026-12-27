// Where the snatch is flown: a ring in the air of the dungeon's own room, from which the keys on their hook and the door of
// a cell can both be swooped at, and a seat that sees it all. Plain data, from the castle as it is.
import type { Dungeon } from '../../castle/dungeon';
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import { inPicture, type Seat } from '../drop/seat';
import type { Vec } from '../drop/lay';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { MIDDLE, OFF, RING, STANDS, SWOOP, TAKES_OFF } from './measures';

/** What is swooped at: where the middle of Bat's body is as he has it, the way in and out of the ring as angles round its middle, and where the thing itself is. */
export interface Aim { readonly at: Vec; readonly leaves: number; readonly joins: number; readonly thing: Vec }
export interface Snatch {
  readonly round: Round;
  readonly seed: number;
  readonly cell: number;
  readonly middle: Vec;
  readonly radius: number;
  /** Which way round: 1 or -1, for the angle to grow or shrink. */
  readonly way: 1 | -1;
  readonly keys: Aim;
  readonly lock: Aim;
  readonly ends: Spot;
  readonly seat: Seat;
}

/** A place on the ring, `angle` round from the drawing's x towards its z. */
export const onRing = ({ middle, radius }: Pick<Snatch, 'middle' | 'radius'>, angle: number): Vec => ({ x: middle.x + Math.cos(angle) * radius, y: middle.y, z: middle.z + Math.sin(angle) * radius });

/** From the ring straight on to a place outside it: where one leaves it, going round, and where one coming back joins it. */
function tangents(middle: Vec, radius: number, way: 1 | -1, to: Vec): Pick<Aim, 'leaves' | 'joins'> | undefined {
  const far = Math.hypot(to.x - middle.x, to.z - middle.z);
  if (far < radius * 1.12) return undefined;
  const towards = Math.atan2(to.z - middle.z, to.x - middle.x);
  const aside = Math.acos(radius / far);
  return { leaves: towards - way * aside, joins: towards + way * aside };
}

/** Whether a body so wide goes straight from one place to another. The last of the way, where it closes on a wall, is not looked at. */
export function isOpen(level: Pick<Level, 'nearest'>, from: Vec, to: Vec, half: number, until = 1): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / 0.15);
  for (let i = 0; i <= steps; i++) {
    const k = (i / steps) * until;
    const [x, y, z] = [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k];
    if (level.nearest(x, z, y - half, y + half, half)) return false;
  }
  return true;
}
const sees = (level: Level, from: Vec, to: Vec): boolean => {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const far = Math.hypot(dx, dy, dz);
  return far < 0.1 || !level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far - 0.08);
};

/** So many rings are looked at from every side, and the first that is seen as well as this will do; one seen less than that is no use. */
const [TRIED, SEEN_WELL, SEEN_ENOUGH] = [24, 0.88, 0.7];

/** The best place to look on from: as much of it in the picture and in plain sight as can be. */
function seatFor(level: Level, { middle, radius }: Pick<Snatch, 'middle' | 'radius'>, base: number, marks: readonly Vec[]): { seat: Seat; worth: number } | undefined {
  // His head, all the way round, and twice each what he is after.
  const looked = [...[0, 1, 2, 3, 4, 5].map((k) => { const { x, y, z } = onRing({ middle, radius }, (k * Math.PI) / 3); return { x, y: y + metres(0.45), z }; }), ...marks.slice(0, 2), ...marks];
  const about = { x: 0, y: 0, z: 0 };
  for (const { x, y, z } of looked) { about.x += x / looked.length; about.y += y / looked.length; about.z += z / looked.length; }
  // First by what falls in the picture alone, which costs nothing, and then, the best of them first, by what is in plain sight.
  const seats = [1.4, 1.9, 2.5, 3.2].flatMap((far) => [0.8, 1.35].flatMap((high) => Array.from({ length: 16 }, (_, i) => {
    const round = (i / 16) * 2 * Math.PI;
    const from = { x: about.x + Math.cos(round) * far, y: base + high, z: about.z + Math.sin(round) * far };
    const [dx, dy, dz] = [about.x - from.x, about.y - from.y, about.z - from.z];
    const seat = { ...from, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    const worths = looked.map((one, k) => {
      const { across, up, ahead } = inPicture(seat, one);
      if (ahead < 0.25 || Math.abs(across) > 0.9 || up > 0.85 || up < -0.85) return 0;
      // What he is after is not to be under a thumb, in either lower corner.
      return (k >= 6 && Math.abs(across) > 0.5 && up < -0.2 ? 0.6 : 1) / looked.length;
    });
    return { seat, worths, most: worths.reduce((sum, one) => sum + one, -0.02 * far) };
  }))).sort((a, b) => b.most - a.most);
  let best: { seat: Seat; worth: number } | undefined;
  for (const { seat, worths, most } of seats) {
    if (most <= Math.max(SEEN_ENOUGH, best?.worth ?? 0)) break;
    if (level.nearest(seat.x, seat.z, seat.y - 0.15, seat.y + 0.15, 0.17) || !sees(level, middle, seat)) continue;
    const worth = looked.reduce((sum, one, k) => sum - (worths[k] > 0 && !sees(level, seat, one) ? worths[k] : 0), most);
    if (!best || worth > best.worth) best = { seat, worth };
  }
  return best;
}

/** Whether somebody who stands in the jail can go up to the ring from there: near enough, with nothing between. */
export function canTakeOff({ middle }: Pick<Snatch, 'middle'>, level: Level, { x, y, z }: Vec): boolean {
  return Math.hypot(x - middle.x, z - middle.z) <= TAKES_OFF && isOpen(level, { x, y: y + MIDDLE, z }, { x, y: middle.y, z }, SWOOP.folded) && isOpen(level, { x, y: middle.y, z }, middle, SWOOP.folded);
}

/** The ring for a cell of the dungeon, or nothing where there is no air for one. The same castle and cell always give the same. */
export function snatchIn({ dressed: { storeys }, dungeon, level }: { dressed: Pick<DressedCastle, 'storeys'>; dungeon?: Pick<Dungeon, 'room' | 'keys' | 'cells'>; level: Level }, cell: number, round: Round, seed: number): Snatch | undefined {
  const own = dungeon?.cells[cell];
  if (!dungeon || !own) return undefined;
  const { keys, room } = dungeon;
  const { door } = own;
  const [base, before] = [door.y, (spot: Spot, by: number, y: number): Vec => ({ x: spot.x - Math.sin(spot.yaw) * by, y, z: spot.z - Math.cos(spot.yaw) * by })];
  const [hook, bolt] = [{ x: keys.x, y: keys.y, z: keys.z }, { x: door.x, y: base + metres(1.05), z: door.z }];
  const [takes, opens] = [before(keys, OFF, keys.y + metres(0.35)), before(door, OFF, base + metres(1.35))];
  const stand = before(door, STANDS, base);
  if (level.nearest(stand.x, stand.z, base + 0.2, base + 0.85, metres(0.26))) return undefined;
  const cells = storeys.plan.rooms.find(({ id }) => id === room)!.cells.map((id) => storeys.cells.get(id)!.centre);
  // How far off the nearest thing is from places all over the room, as high as there is air for it: a ring fits in that.
  const widest = RING.radii[0] + RING.airs[0];
  const places = cells.flatMap(([cx, cy]) => [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].flatMap(([ox, oz]) => RING.heights.map((height) => {
    const middle = { x: cx + ox, y: base + height, z: -cy + oz };
    return { middle, height, free: level.nearest(middle.x, middle.z, middle.y - RING.airs[0], middle.y + metres(0.3), widest)?.distance ?? widest };
  })));
  const rings: (Pick<Snatch, 'middle' | 'radius' | 'way'> & { worth: number })[] = [];
  for (const radius of RING.radii) {
    for (const { middle, height, free } of places) {
      // With as much air round it as there is: the more, the better.
      const wide = RING.airs.findIndex((air) => free >= radius + air - 1e-6);
      if (wide < 0) continue;
      const isOverFloor = Array.from({ length: 6 }, (_, k) => onRing({ middle, radius }, (k * Math.PI) / 3)).every(({ x, y, z }) => level.surfaceBelow(x, z, base + 0.2, base - 0.2) !== undefined && !level.cast?.(x, y, z, 0, 1, 0, RING.over));
      if (!isOverFloor) continue;
      // Large, high and near to both is best.
      const far = [hook, bolt].reduce((sum, { x, z }) => sum + Math.hypot(x - middle.x, z - middle.z), 0);
      for (const way of [1, -1] as const) rings.push({ middle, radius, way, worth: radius + 0.5 * height - 0.12 * far - 0.4 * wide });
    }
  }
  /** What is swooped at from a ring, if the ways there and back are open. */
  const aimFrom = (ring: Pick<Snatch, 'middle' | 'radius' | 'way'>, at: Vec, thing: Vec): Aim | undefined => {
    const own = tangents(ring.middle, ring.radius, ring.way, at);
    return own && [own.leaves, own.joins].every((angle) => isOpen(level, onRing(ring, angle), at, SWOOP.folded, 0.8)) ? { at, thing, ...own } : undefined;
  };
  if (!isOpen(level, opens, { ...stand, y: stand.y + MIDDLE }, SWOOP.folded)) return undefined;
  let best: { snatch: Snatch; worth: number } | undefined;
  // Rings over one another are seen alike: one of each way round is enough.
  const tried = new Set<string>();
  for (const { worth: _, ...ring } of rings.sort((a, b) => b.worth - a.worth)) {
    const spot = `${ring.middle.x} ${ring.middle.z} ${ring.way}`;
    if (tried.has(spot)) continue;
    const [first, second] = [aimFrom(ring, takes, hook), aimFrom(ring, opens, bolt)];
    if (!first || !second) continue;
    tried.add(spot);
    // And where he comes down before it.
    const seen = seatFor(level, ring, base, [hook, bolt, { ...stand, y: base + metres(0.9) }]);
    if (seen && (!best || seen.worth > best.worth)) best = { snatch: { round, seed, cell, ...ring, keys: first, lock: second, ends: { ...stand, yaw: door.yaw + Math.PI }, seat: seen.seat }, worth: seen.worth };
    if (tried.size >= TRIED || best && best.worth > SEEN_WELL) break;
  }
  return best && best.worth > SEEN_ENOUGH ? best.snatch : undefined;
}
