// The way a bolt takes: straight from shield to shield, as a ball does on a billiard table, until a rope, a bell or the
// stone ends it. Plain numbers. What is drawn as the dotted line, what flies and what the search tries are all this.
import type { Cast } from '../../play/bolts';
import { add, dot, length, sub, unit, type Vec } from '../../play/vec';
import { metres } from '../../scale';
import { BELL, FURTHEST, MOST_BOUNCES, WHISKER, WIDE } from './measures';

export interface Shield {
  readonly at: Vec;
  /** The way it faces in the middle of its turning. */
  readonly faces: Vec;
  readonly size: number;
  /** The way out of the wall it is on. */
  readonly out: Vec;
  readonly turns: { readonly by: number; readonly every: number };
}
/** A rope hung from the ceiling with a sack on it: the part of it that can be cut. */
export interface Rope { readonly x: number; readonly z: number; readonly top: number; readonly foot: number; readonly floor: number }
export interface Table { readonly shields: readonly Shield[]; readonly ropes: readonly Rope[]; readonly bells: readonly Vec[] }

export type Ends = 'shield' | 'rope' | 'bell' | 'stone' | 'air';
/** Something passed by a whisker: where on the leg, and by how much. */
export interface Near { readonly what: 'rope' | 'bell'; readonly which: number; readonly along: number; readonly gap: number }
export interface Leg { readonly from: Vec; readonly way: Vec; readonly long: number; readonly ends: Ends; readonly which: number; readonly nears: readonly Near[] }

/** The way a shield faces, `time` seconds in. */
export function facing({ faces, turns }: Shield, time: number): Vec {
  if (!turns.by) return faces;
  const by = turns.by * Math.sin((time / turns.every) * 2 * Math.PI);
  const [sin, cos] = [Math.sin(by), Math.cos(by)];
  return { x: faces.x * cos + faces.z * sin, y: faces.y, z: faces.z * cos - faces.x * sin };
}
export const bounced = (way: Vec, face: Vec): Vec => unit(add(way, face, -2 * dot(way, face)));

/** How far along a line it meets a shield's face, if it does. */
export function meets(from: Vec, way: Vec, shield: Shield, time: number): number | undefined {
  const face = facing(shield, time);
  const against = dot(way, face);
  if (against > -0.05) return undefined;
  const along = dot(sub(shield.at, from), face) / against;
  if (along < metres(0.05)) return undefined;
  return length(sub(add(from, way, along), shield.at)) <= shield.size ? along : undefined;
}

/** Where a line comes nearest to a rope, and how near. */
function toRope(from: Vec, way: Vec, rope: Rope): { along: number; off: number } | undefined {
  const flat = way.x * way.x + way.z * way.z;
  if (flat < 1e-6) return undefined;
  const along = ((rope.x - from.x) * way.x + (rope.z - from.z) * way.z) / flat;
  const y = from.y + way.y * along;
  if (along <= 0 || y > rope.top || y < rope.foot) return undefined;
  return { along, off: Math.hypot(from.x + way.x * along - rope.x, from.z + way.z * along - rope.z) };
}

/** The whole way of a bolt from `from`, with the shields as they stand at `time`. `cuts` is how near each rope must be passed to be cut; a rope that is down already has none. */
export function pathOf({ shields, ropes, bells }: Table, cuts: readonly (number | undefined)[], cast: Cast, from: Vec, way: Vec, time: number): Leg[] {
  const legs: Leg[] = [];
  for (let bounces = 0; bounces <= MOST_BOUNCES; bounces++) {
    let [long, ends, which]: [number, Ends, number] = [FURTHEST, 'air', -1];
    const hit = cast(from, way, FURTHEST);
    if (hit) [long, ends] = [hit.distance, 'stone'];
    shields.forEach((shield, i) => {
      const along = meets(from, way, shield, time);
      // A shield is a hand's breadth from its wall, and is there first.
      if (along !== undefined && along < long + metres(0.2)) [long, ends, which] = [along, 'shield', i];
    });
    const nears: Near[] = [];
    bells.forEach((bell, i) => {
      const along = dot(sub(bell, from), way);
      const off = length(sub(add(from, way, along), bell));
      if (along <= 0 || along >= long) return;
      if (off < BELL) [long, ends, which] = [along, 'bell', i];
      else if (off < BELL + WHISKER.within) nears.push({ what: 'bell', which: i, along, gap: off - BELL });
    });
    ropes.forEach((rope, i) => {
      const cut = cuts[i];
      const near = cut === undefined ? undefined : toRope(from, way, rope);
      if (!near || cut === undefined || near.along >= long) return;
      if (near.off < cut) [long, ends, which] = [near.along, 'rope', i];
      else if (near.off < cut + WHISKER.within) nears.push({ what: 'rope', which: i, along: near.along, gap: near.off - cut });
    });
    const end = ends as Ends;
    legs.push({ from, way, long, ends: end, which, nears: nears.filter(({ along }) => along < long).sort((a, b) => a.along - b.along) });
    if (end !== 'shield') break;
    from = add(from, way, long);
    way = bounced(way, facing(shields[which], time));
    from = add(from, way, metres(0.01));
  }
  return legs;
}

/** How wide of a rope a way goes: the place on the way and the place on the rope that are nearest to each other, and how far along the way that is. */
export interface Wide { readonly which: number; readonly at: Vec; readonly to: Vec; readonly far: number; readonly off: number; /** Whether it goes by over the rope's top, or under its foot. */ readonly goes: 'by' | 'over' | 'under' }

/** For the rope that a way comes nearest to once it has bounced, of those with `isUp`; undefined for one that is nowhere near any. */
export function wideOf(legs: readonly Leg[], ropes: readonly Rope[], isUp: (which: number) => boolean): Wide | undefined {
  let best: Wide | undefined;
  let before = 0;
  legs.forEach(({ from, way, long }, n) => {
    const flat = way.x * way.x + way.z * way.z;
    ropes.forEach((rope, which) => {
      if (n === 0 || !isUp(which)) return;
      const along = flat < 1e-6 ? 0 : Math.max(0, Math.min(long, ((rope.x - from.x) * way.x + (rope.z - from.z) * way.z) / flat));
      const at = add(from, way, along);
      const to = { x: rope.x, y: Math.max(rope.foot, Math.min(rope.top, at.y)), z: rope.z };
      const off = length(sub(at, to));
      if (off < (best?.off ?? WIDE)) best = { which, at, to, far: before + along, off, goes: at.y > rope.top ? 'over' : at.y < rope.foot ? 'under' : 'by' };
    });
    before += long;
  });
  return best;
}

export const lengthOf = (legs: readonly Leg[]): number => legs.reduce((sum, { long }) => sum + long, 0);
/** The place so far along a path. */
export function placeOn(legs: readonly Leg[], far: number): Vec {
  for (const leg of legs) {
    if (far <= leg.long || leg === legs.at(-1)) return add(leg.from, leg.way, Math.max(0, Math.min(far, leg.long)));
    far -= leg.long;
  }
  return legs[0].from;
}
export const wayTo = (from: Vec, to: Vec): Vec => unit(sub(to, from));
/** The way a shield has to face to send what comes from one place on to another. */
export const faceFor = (from: Vec, at: Vec, to: Vec): Vec => unit(add(wayTo(at, from), wayTo(at, to)));
