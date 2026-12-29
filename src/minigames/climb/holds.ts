// The holds of a climb, laid on a wall for a round and a seed: a way up in which each hold can be leapt to from the one
// before, with ledges to rest on, beams for the hook, and a few other holds beside it. Always the same for the same wall,
// round and seed.
import { createRng, type Rng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { CLIMB, DOWNHILL, IVY_SLIDES, LEAP, PAWS_UP, REACH, SPRING, UPHILL, type ClimbRound } from './measures';
import { isBare, type ClimbWall, type Top } from './wall';

/**
 * - `stone`: a good hold, that stands out of the wall.
 * - `ledge`: a slab to stand and rest on. A fall ends on the last one.
 * - `loose`: a stone that falls a moment after it is touched. The hole it leaves is as good a hold.
 * - `ivy`: gives, sliding down, and then tears.
 * - `beam`: for the hook. One swings under it.
 * - `top`: the edge of the battlements.
 */
export type HoldKind = 'stone' | 'ledge' | 'loose' | 'ivy' | 'beam' | 'top';

export interface Hold {
  readonly kind: HoldKind;
  /** Where the paws are on it, along the wall and up. A ledge is under the feet, `PAWS_UP` lower. */
  readonly u: number;
  readonly v: number;
  /** Whether it is on the way up that can always be climbed. */
  readonly isOnWay: boolean;
}

export interface Climb {
  readonly wall: ClimbWall; readonly round: Round; readonly seed: number; readonly holds: readonly Hold[];
  /** The hold it begins on: the ledge at the foot of a wall, or one part of the way up to a window. */
  readonly starts: number;
  readonly top: Top; readonly length: number;
}

/** How long a leap is, for what it takes: up counts for more and down for less. */
export const effort = (du: number, dv: number): number => Math.hypot(du, dv * (dv > 0 ? UPHILL : DOWNHILL));

/** Holds are no nearer to each other than this. */
const APART = metres(0.58);
/** The way up keeps so far from the wall's ends. */
const MARGIN = metres(0.7);
/** The feet are so far over the ground at the start. */
const FIRST_STEP = metres(0.7);
/** The most tries at a way up. It nearly always takes a few. */
const TRIES = 300;
/** A swing: how far aside and up the beam is, and how far on and up the hold beyond it. */
const SWING = { aside: metres(1.75), up: metres(1.7), beyond: metres(3.5), rise: metres(0.25) } as const;

const between = (rng: Rng, [low, high]: readonly [number, number]) => low + rng() * (high - low);

type Laid = { -readonly [K in keyof Hold]: Hold[K] };

/** A wall one storey high has no room to swing. */
const SWING_ROOM = metres(4);
/** Under a window the wall may be narrow, and the legs with it. */
const LEAST_LEG = metres(1.7);
/** A climb to a window has so much more of a way than one over a wall as high as a storey or two. */
const LONGER = 1.7;
/** Whoever takes hold of ivy may think for this share of the time that it holds before they leap on: 1.8 s in the first round, and 0.6 s in the last. */
export const THINKS = 0.4;
/** The last leg is so far under the top. */
const LAST_RISE = metres(1.95);
/** The way goes to and fro across the wall in legs, one so far over the last that not even a clean spring goes from one to the next. */
const LEGS_APART = (LEAP * SPRING.further * 1.04) / UPHILL;
/** A hold laid for a choice is this far from any other: two thumbs apart, as it is seen. */
const OTHERS_APART = metres(0.95);
/** No leap of the way skips more than this much of it. */
const MOST_SKIPPED = LEAP * 3;

function tryWay(wall: ClimbWall, own: ClimbRound, top: Top, rng: Rng): { holds: Laid[]; length: number } | undefined {
  const isGood = (u: number, v: number) => u >= MARGIN && u <= wall.width - MARGIN && isBare(wall, u, v, metres(0.2));
  const isFree = (holds: readonly Laid[], u: number, v: number) => holds.every((one) => Math.hypot(one.u - u, one.v - v) >= APART);
  const lowest = wall.foot + FIRST_STEP + PAWS_UP;
  const rise = top.v - lowest;
  const legs = Math.max(1, Math.floor((rise - LAST_RISE) / LEGS_APART) + 1);
  const apart = legs > 1 ? (rise - LAST_RISE) / (legs - 1) : 0;
  let way = rng() < 0.5 ? 1 : -1;
  // The legs are as wide as the way is to be long, and the last ends under the top.
  const isLastRight = legs % 2 ? way > 0 : way < 0;
  const room = isLastRight ? top.u - MARGIN : wall.width - MARGIN - top.u;
  const least = wall.goal === 'window' ? LEAST_LEG : metres(3);
  const wanted = Math.max(metres(3), (own.length - rise) / legs);
  // To each side of a window there may be others, too wide to leap over, and the way keeps between them.
  const wide = Math.min(room, wall.goal === 'window' ? Math.max(least, wanted * (0.2 + 0.9 * rng())) : wanted);
  if (wide < least) return undefined;
  const left = isLastRight ? top.u - wide : top.u;
  const right = left + wide;
  let [u, v] = [way > 0 ? left : right, lowest];
  if (!isGood(u, v - PAWS_UP)) return undefined;
  const holds: Laid[] = [{ kind: 'ledge', u, v, isOnWay: true }];
  /** Which leg it is on, how high that is, and whether it is on its way up to it. */
  let [leg, level, isTurning] = [0, lowest, false];
  /** Swings are spread over the legs. */
  const swingLegs = new Set(Array.from({ length: rise < SWING_ROOM ? 0 : own.swings }, (_, i) => Math.min(legs - 1, Math.max(own.swings > 1 || own.loose > 0.2 ? 0 : 1, Math.floor(((i + rng()) / own.swings) * legs)))));
  let length = 0;
  let sinceLedge = 0;
  let wasSoft = false;
  const add = (kind: HoldKind, nu: number, nv: number) => {
    length += Math.hypot(nu - u, nv - v);
    [u, v] = [nu, nv];
    holds.push({ kind, u, v, isOnWay: true });
  };
  for (let step = 0; step < 60; step++) {
    // Ivy slides down with whoever holds it, and what comes after it is in reach all the same.
    const slid = holds.at(-1)!.kind === 'ivy' ? IVY_SLIDES * own.ivyHolds * THINKS : 0;
    if (leg === legs - 1 && swingLegs.size === 0 && effort(top.u - u, top.v - v + slid) <= LEAP * 0.96 && top.v > v) {
      if (Math.hypot(top.u - u, top.v - v) < APART) return undefined;
      add('top', top.u, top.v);
      return { holds, length };
    }
    const room = way > 0 ? right - u : u - left;
    if (!isTurning && swingLegs.has(leg) && room >= SWING.beyond - metres(0.3)) {
      // A swing starts from a ledge, which a fall from it ends on.
      const last = holds.at(-1)!;
      const [beam, land] = [[u + way * SWING.aside, v + SWING.up], [u + way * SWING.beyond, v + SWING.rise]];
      if (beam[1] < wall.walk - metres(0.1) && isGood(beam[0], beam[1]) && isGood(land[0], land[1]) && isGood(u, v - PAWS_UP) && isFree(holds, land[0], land[1])) {
        last.kind = 'ledge';
        holds.push({ kind: 'beam', u: beam[0], v: beam[1], isOnWay: true });
        add('stone', land[0], land[1]);
        swingLegs.delete(leg);
        [sinceLedge, wasSoft] = [1, false];
        continue;
      }
    }
    if (!isTurning && room < LEAP * 0.5) {
      if (swingLegs.has(leg)) {
        // A window may be over a wall with no room for one.
        if (wall.goal !== 'window') return undefined;
        swingLegs.delete(leg);
      }
      // Up to the next leg, or to the top.
      leg = Math.min(legs - 1, leg + 1);
      level = Math.min(level + apart, top.v - metres(0.5));
      isTurning = true;
      way = -way;
    }
    const isNear = rng() < own.near;
    let placed: Point2 | undefined;
    for (let k = 0; k < 30 && !placed; k++) {
      // Where nothing else will do, as over a buttress, as far as a leap goes.
      const far = k > 15 ? LEAP * between(rng, [0.6, 0.97]) : isNear ? REACH * between(rng, [0.8, 0.97]) : LEAP * between(rng, own.gaps);
      // Along a leg it goes a little up and down; at its end, steeply up.
      const lift = isTurning ? 1.35 - rng() * 0.75 : Math.max(-0.5, Math.min(0.7, (level - v) * 0.9)) + (rng() - 0.5) * 0.8;
      const size = far / effort(Math.cos(lift), Math.sin(lift));
      const [nu, nv] = [u + (isTurning && k % 2 ? -way : way) * Math.cos(lift) * size, v + Math.sin(lift) * size];
      if (nv < top.v - metres(0.35) && nv > lowest - metres(0.3) && isGood(nu, nv) && isFree(holds, nu, nv) && (!slid || effort(nu - u, nv - v + slid) <= LEAP * 0.98)) placed = { u: nu, v: nv };
    }
    if (!placed) return undefined;
    let kind: HoldKind = 'stone';
    const roll = rng();
    sinceLedge++;
    if (sinceLedge >= own.ledgeEvery && isGood(placed.u, placed.v - PAWS_UP)) kind = 'ledge';
    else if (!wasSoft || own.loose > 0.25) {
      if (roll < own.loose) kind = 'loose';
      else if (roll < own.loose + own.ivy) kind = 'ivy';
    }
    if (kind === 'ledge') sinceLedge = 0;
    wasSoft = kind === 'loose' || kind === 'ivy';
    add(kind, placed.u, placed.v);
    if (isTurning && v > level - metres(0.35)) isTurning = false;
  }
  return undefined;
}

interface Point2 { u: number; v: number }

/** How far along the way each of its holds is. */
function along(holds: readonly Laid[]): number[] {
  let far = 0;
  return holds.map(({ u, v }, i) => (far += i ? Math.hypot(u - holds[i - 1].u, v - holds[i - 1].v) : 0));
}
/** Whether no leap skips much of the way. */
function isUnbroken(holds: readonly Laid[]): boolean {
  const far = along(holds);
  return holds.every((from, i) => from.kind === 'beam' || holds.every((to, j) => j <= i || to.kind === 'beam' || far[j] - far[i] <= MOST_SKIPPED || effort(to.u - from.u, to.v - from.v) > LEAP));
}

export function layHolds(wall: ClimbWall, round: Round, seed: number): Climb | undefined {
  const own = { ...CLIMB[round], length: CLIMB[round].length * (wall.goal === 'window' ? LONGER : 1) };
  const rng = createRng((seed * 6151 + round * 104729) ^ 0x51c7);
  let best: { holds: Laid[]; length: number; top: Top } | undefined;
  for (let i = 0, good = 0; i < TRIES && good < 12; i++) {
    const top = wall.tops[Math.floor(rng() * wall.tops.length)];
    const found = tryWay(wall, own, top, rng);
    if (!found || !isUnbroken(found.holds)) continue;
    good++;
    if (!best || Math.abs(found.length - own.length) < Math.abs(best.length - own.length)) best = { ...found, top };
  }
  if (!best) return undefined;
  const { holds, top, length } = best;
  // To a window, the climber is part of the way up already, on good stone.
  const starts = wall.goal === 'window' ? 1 : 0;
  if (starts) holds[1].kind = holds[1].kind === 'ledge' ? 'ledge' : 'stone';
  // Other holds. One of them may be a short cut; none of the rest skips much of the way.
  const steps = holds.length;
  const far = along(holds);
  let isCut = false;
  /** Lays one there, if there is room for it on the wall, `apart` from every other. */
  const lay = (u: number, v: number, apart: number, from = 0, to = Infinity): boolean => {
    if (v < holds[0].v || v > top.v - metres(0.5) || u < MARGIN || u > wall.width - MARGIN || !isBare(wall, u, v, metres(0.2))) return false;
    if (holds.some((one) => Math.hypot(one.u - u, one.v - v) < apart)) return false;
    const joins = holds.slice(0, steps).flatMap((one, k) => (one.kind !== 'beam' && effort(u - one.u, v - one.v) <= LEAP * SPRING.further ? [k] : []));
    // One laid for a choice joins no others of the way by a plain leap, or it would be quicker than either.
    if (holds.slice(0, steps).some((one, k) => one.kind !== 'beam' && ((k < from && effort(u - one.u, v - one.v) <= LEAP) || (k > to && effort(one.u - u, one.v - v) <= LEAP)))) return false;
    if (far[joins.at(-1)!] - far[joins[0]] > MOST_SKIPPED) {
      if (isCut) return false;
      isCut = true;
    }
    holds.push({ kind: rng() < own.loose ? 'loose' : 'stone', u, v, isOnWay: false });
    return true;
  };
  // A choice: beside a hold of the way, another that leads as far on, between the one before it and the one after.
  for (let i = 1; i < steps - 1; i++) {
    const [before, after] = [holds[i - 1], holds[i + 1]];
    if ([before, holds[i], after].some(({ kind }) => kind === 'beam')) continue;
    for (let k = 0; k < 40; k++) {
      const [turn, off] = [rng() * 2 * Math.PI, LEAP * (0.45 + rng() * 0.5)];
      const [u, v] = [before.u + Math.cos(turn) * off, before.v + Math.sin(turn) * off];
      if (effort(u - before.u, v - before.v) <= LEAP * 0.97 && effort(after.u - u, after.v - v) <= LEAP * 0.97 && lay(u, v, OTHERS_APART, i - 1, i + 1)) break;
    }
  }
  // And a few that lead nowhere much, each a leap from one of the way's.
  for (let i = 0, added = 0; i < 120 && added < own.others; i++) {
    const near = holds[Math.floor(rng() * steps)];
    const [angle, off] = [rng() * 2 * Math.PI, LEAP * (0.6 + rng() * 0.4)];
    if (near.kind !== 'beam' && lay(near.u + Math.cos(angle) * off, near.v + Math.sin(angle) * off, metres(1))) added++;
  }
  // Every low place in the battlements can be gone over, by whoever is near enough under it.
  for (const { u, v } of wall.tops) if (Math.abs(u - top.u) > metres(0.3)) holds.push({ kind: 'top', u, v, isOnWay: false });
  return { wall, round, seed, holds, starts, top, length };
}
