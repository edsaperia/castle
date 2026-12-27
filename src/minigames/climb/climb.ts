// The climb itself (docs/MINIGAMES.md): what the stick and the button do, tick by tick, on a wall laid out flat. Plain
// numbers, with no drawing and no browser, so that a script can play it.
//
// The stick points, the button leaps to the hold it points at. A leap pressed just as the paws land is a clean spring: it
// goes further and faster. Pressed far too soon, in the air, it is a fumble. The stick alone reaches slowly from hold to
// near hold. At a beam the button throws the hook, and on the rope it lets go.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { effort, type Climb, type HoldKind } from './holds';
import type { Top } from './wall';
import {
  CLIMB, FEEL_ABOUT, FUMBLE, FUMBLE_TIRES, FUMBLES_COUNTED, GRAVITY, GUARD, HELP, HOOK, IN_SIGHT, IVY_SLIDES, IN_AT_WINDOW, LEAP, LEAP_PACE, LEAP_TIRES, LEAST_FLIGHT, LEAST_SWING,
  LONGEST_FLIGHT, OVER, PAWS_UP, REACH, REACH_TIME, REST, RING_CLOSES, SETTLE, SPRING, WINDED,
} from './measures';

export type ClimbKind = 'nothing' | 'too far' | 'catch' | 'spring' | 'leap' | 'fumble' | 'crumbles' | 'tears' | 'slips' | 'lands' | 'hook' | 'swing' | 'lets go' | 'guard' | 'heard' | 'help' | 'over';

/** What the climber is doing. */
export type Doing =
  /** On a hold, by its number, since `since`. */
  | { kind: 'holds'; hold: number; since: number }
  /** From hold to hold: by a paw's reach, or a leap, clean or not. */
  | { kind: 'reaches' | 'leaps'; from: number; to: number; began: number; takes: number; start: Spot; isClean: boolean }
  /** The hook on its way to a beam. */
  | { kind: 'throws'; from: number; to: number; began: number; takes: number }
  | { kind: 'swings'; beam: number; rope: number; angle: number; turning: number }
  /** In the air, off the rope or off a hold. */
  | { kind: 'flies'; began: number; vu: number; vv: number; canCatch: boolean }
  /** Down on to the last ledge. */
  | { kind: 'falls'; began: number; takes: number; start: Spot; to: number }
  | { kind: 'lies'; since: number; hold: number }
  | { kind: 'is pulled up' }
  /** Over a low place in the battlements. */
  | { kind: 'goes over'; began: number; start: Spot; top: Top }
  | { kind: 'done'; top: Top };

export interface Spot { u: number; v: number }

export interface ClimbRun {
  readonly climb: Climb;
  readonly doing: Doing;
  /** Where the paws are. */
  readonly spot: Readonly<Spot>;
  /** Seconds since it began. */
  readonly time: number;
  /** From 0 to 1: how long the paws can still hold on. */
  readonly grip: number;
  /** Clean springs in a row. */
  readonly streak: number;
  readonly falls: number;
  /** Leaps so far, and how many of them were clean springs. */
  readonly leaps: number;
  readonly clean: number;
  /** Whether a rope had to be let down. */
  readonly isHelped: boolean;
  /** The hold that the button would go to now, for the drawing to show; and whether only a clean spring would. */
  readonly aim: { hold: number; needsSpring: boolean } | undefined;
  /**
   * The moment to leap for a clean spring, from a little before the paws land: `closes` goes from 1 down to 0 as they do,
   * and `isNow` is so for as long as a press is a clean spring. Undefined when there is none to come.
   */
  readonly moment: { closes: number; isNow: boolean } | undefined;
  /** Whether a leap pressed now goes to a hold from where the paws are, or are about to land: further while it would be a clean spring. */
  inReach(hold: number): boolean;
  /** What has become of a hold: crumbling or tearing from 0 to 1, and whether its loose stone has gone. */
  wear(hold: number): number;
  isGone(hold: number): boolean;
  /** The guard below, if one is near: along the wall, which way he goes, and whether he is looking up. */
  readonly guard: { u: number; way: 1 | -1; isLooking: boolean } | undefined;
  /** What has happened, the newest last. */
  readonly happenings: readonly Happening<ClimbKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** Lets one tick pass. */
  tick(seconds: number, asked: Asked): void;
}

const MOST_KEPT = 24;
/** How far one who begins part of the way up is from one hold to the next. */
const MID_REACH = 0.5;
/** Under this a thumb's push is a slip. */
const PUSH = 0.35;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How long the climb is meant to take: a leap a second, and a little for each swing, each guard and the top. */
export function parOf({ holds, round }: Climb): number {
  const own = CLIMB[round];
  const steps = holds.filter(({ isOnWay }) => isOnWay).length - 1;
  const swings = holds.filter(({ kind }) => kind === 'beam').length;
  const bare = steps * 1 + swings * 2 + 4;
  return Math.round(bare + (own.guardEvery ? Math.floor(bare / own.guardEvery) * 1.5 : 0));
}

/** How long the last of it takes: over the battlements, or in at a window. */
export const timeOver = ({ goal }: Pick<Climb['wall'], 'goal'>): number => (goal === 'window' ? IN_AT_WINDOW : OVER);

export function startClimb(climb: Climb): ClimbRun {
  const { holds, round, wall, seed, starts } = climb;
  const own = CLIMB[round];
  const rng = createRng(seed * 31 + round);
  const par = parOf(climb);
  const happenings: Happening<ClimbKind>[] = [];
  const gone = new Set<number>();
  /** When a loose stone or ivy was touched. */
  const touched = new Map<number, number>();

  let time = 0;
  let spot: Spot = { u: holds[starts].u, v: holds[starts].v };
  let doing: Doing = { kind: 'holds', hold: starts, since: -10 };
  if (starts > 0) {
    // Part of the way up already, with a paw out for the next hold.
    const { u, v } = holds[starts - 1];
    spot = { u: u + (spot.u - u) * MID_REACH, v: v + (spot.v - v) * MID_REACH };
    doing = { kind: 'reaches', from: starts - 1, to: starts, began: -REACH_TIME * MID_REACH, takes: REACH_TIME, start: { u, v }, isClean: false };
  }
  let grip = 1;
  let [streak, falls, noises, clean, leaps] = [0, 0, 0, 0, 0];
  let lastLedge = 0;
  /** How many leaps in a row were pressed far too soon. */
  let fumbles = 0;
  let isHelped = false;
  /** A press in the air: in time for a clean spring, or a fumble, or kept from a slow reach. */
  let kept: 'clean' | 'leap' | undefined;
  let fumbledUntil = -1;
  let guard: { u: number; way: 1 | -1; looksUntil: number } | undefined;
  let nextGuard = own.guardEvery ? 5 + rng() * 3 : Infinity;
  let result: MinigameResult | undefined;
  let aim: ClimbRun['aim'];
  let moment: ClimbRun['moment'];

  const tell = (kind: ClimbKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  /** After each fall it is a little kinder. */
  const kindness = () => 1 + 0.15 * Math.min(4, falls);
  const isSoft = (kind: HoldKind, hold: number) => kind === 'ivy' || (kind === 'loose' && !gone.has(hold));

  /** The best hold that the stick points at within a reach (never a beam, unless it points at one): the way it points counts most, and then how far on it takes one. */
  function pick(push: Spot, furthest: number, isLeap: boolean, from: Spot = spot, here = doing.kind === 'holds' ? doing.hold : -1, aim = own.aim): number | undefined {
    const size = Math.hypot(push.u, push.v);
    const way = size > PUSH ? { u: push.u / size, v: push.v / size } : { u: 0, v: 1 };
    const wide = aim * kindness();
    let [best, most] = [undefined as number | undefined, -Infinity];
    holds.forEach(({ kind, u, v }, i) => {
      if (i === here) return;
      const [du, dv] = [u - from.u, v - from.v];
      const far = Math.hypot(du, dv);
      const cost = kind === 'beam' ? far * (LEAP / HOOK.range) : effort(du, dv);
      if (far < metres(0.3) || cost > furthest || (kind === 'beam' && (!isLeap || size <= PUSH || dv < metres(0.8) || Math.abs(du) < metres(0.8)))) return;
      // A ledge is pointed at by where its slab is seen, as well as by where the paws will be over it.
      const angle = Math.min(...(kind === 'ledge' ? [dv, dv - PAWS_UP / 2] : [dv]).map((up) => Math.acos(Math.max(-1, Math.min(1, (du * way.u + up * way.v) / (Math.hypot(du, up) || 1))))));
      if (angle > wide) return;
      // A beam has to be meant: it never takes the place of a hold on the way to it.
      const worth = (-1.3 * angle) / wide + (isLeap ? (kind === 'beam' ? 0.2 : 0.8) : -0.3) * (cost / furthest);
      if (worth > most) [best, most] = [i, worth];
    });
    return best;
  }

  /** The hold that a leap goes to. In the first round, where nothing is in reach the way the stick points, it is one that is, further round to a side. */
  const pickLeap = (push: Spot, furthest: number, from: Spot = spot, here = doing.kind === 'holds' ? doing.hold : -1): number | undefined =>
    pick(push, furthest, true, from, here) ?? (own.finds ? pick(push, furthest, true, from, here, own.finds) : undefined);

  function inReach(hold: number): boolean {
    const here = doing.kind === 'holds' || doing.kind === 'lies' ? doing.hold : doing.kind === 'leaps' || doing.kind === 'reaches' ? doing.to : undefined;
    if (here === undefined || hold === here || gone.has(hold) || holds[hold].kind === 'beam') return false;
    return effort(holds[hold].u - holds[here].u, holds[hold].v - holds[here].v) <= furthestNow(moment?.isNow ?? false);
  }

  const furthestNow = (isClean: boolean) => LEAP * (isClean ? SPRING.further : 1);

  /**
   * With the stick let go, the next hold of the way: before the first leap, so that one who only presses begins well, and
   * all through the first round, so that the ring can be trusted to show the way.
   */
  function firstHold(push: Spot): number | undefined {
    if (own.finds && leaps > 0 && doing.kind === 'holds' && Math.hypot(push.u, push.v) <= PUSH) {
      const { hold } = doing;
      const on = holds.map((_, i) => i).filter((i) => holds[i].isOnWay && inReach(i));
      return holds[hold].isOnWay ? on.find((i) => i > hold) : on.at(-1);
    }
    if (leaps > 0 || doing.kind !== 'holds' || doing.hold !== starts || Math.hypot(push.u, push.v) > PUSH) return undefined;
    const first = holds.findIndex(({ isOnWay }, i) => i > starts && isOnWay);
    return first > 0 && effort(holds[first].u - spot.u, holds[first].v - spot.v) <= LEAP ? first : undefined;
  }

  function leap(push: Spot, isClean: boolean) {
    if (doing.kind !== 'holds') return;
    const from = doing.hold;
    const to = (own.finds ? firstHold(push) : undefined) ?? pickLeap(push, furthestNow(isClean)) ?? firstHold(push);
    kept = undefined;
    if (to === undefined) {
      // Nothing there, or too far off: the paws feel about, and hold on.
      streak = 0;
      grip -= LEAP_TIRES;
      fumbledUntil = time + FEEL_ABOUT;
      tell(pick(push, LEAP * IN_SIGHT, true) === undefined ? 'nothing' : 'too far');
      return;
    }
    leaps++;
    if (holds[to].kind === 'beam') {
      const far = Math.hypot(holds[to].u - spot.u, holds[to].v - spot.v);
      doing = { kind: 'throws', from, to, began: time, takes: far / HOOK.pace + 0.12 };
      tell('hook');
      return;
    }
    if (isClean) {
      streak++;
      clean++;
    } else {
      streak = 0;
      grip -= LEAP_TIRES;
    }
    const pace = LEAP_PACE * (isClean ? SPRING.faster + SPRING.more * Math.min(SPRING.most, streak) : 1);
    const far = Math.hypot(holds[to].u - spot.u, holds[to].v - spot.v);
    doing = { kind: 'leaps', from, to, began: time, takes: Math.max(LEAST_FLIGHT, far / pace), start: { ...spot }, isClean };
    tell(isClean ? 'spring' : 'leap');
  }

  function take(hold: number, isFromAir: boolean, push: Spot) {
    const { kind, u, v } = holds[hold];
    spot = { u, v };
    if (kind === 'top') {
      const top = [climb.top, ...wall.tops].reduce((best, one) => (Math.abs(one.u - u) < Math.abs(best.u - u) ? one : best));
      doing = { kind: 'goes over', began: time, start: { ...spot }, top };
      tell('over');
      return;
    }
    doing = { kind: 'holds', hold, since: time };
    if (kind === 'ledge') lastLedge = hold;
    if (isSoft(kind, hold)) touched.set(hold, time);
    tell('catch');
    if (fumbledUntil === Infinity) {
      // One is soon over. Each more in a row costs more, in time and in grip, for it is no slip then.
      fumbles = Math.min(FUMBLES_COUNTED, fumbles + 1);
      fumbledUntil = time + FUMBLE * fumbles;
      streak = 0;
      grip -= FUMBLE_TIRES * fumbles;
      tell('fumble');
    } else {
      if (isFromAir) fumbles = 0;
      if (kept) leap(push, kept === 'clean' && isFromAir);
    }
    kept = undefined;
  }

  function slip(kind: 'slips' | 'tears') {
    streak = 0;
    kept = undefined;
    tell(kind);
    doing = { kind: 'flies', began: time, vu: 0, vv: 0, canCatch: false };
  }

  /** The ledge a fall from here ends on: the nearest one below, and never one further back than the last that was stood on. */
  function ledgeUnder(): number {
    const cost = ({ u, v }: Spot) => Math.max(0, spot.v - v) + 0.7 * Math.abs(spot.u - u);
    return holds.reduce((best, one, i) => (one.kind === 'ledge' && one.isOnWay && i > lastLedge && one.v <= spot.v + metres(0.2) && cost(one) < cost(holds[best]) ? i : best), lastLedge);
  }

  /** From the air to that ledge: down as anything falls, and across to it. */
  function fall() {
    lastLedge = ledgeUnder();
    const to = holds[lastLedge];
    falls++;
    streak = 0;
    const drop = Math.max(0, spot.v - to.v);
    doing = { kind: 'falls', began: time, takes: Math.sqrt((2 * drop) / GRAVITY) + 0.2, start: { ...spot }, to: lastLedge };
  }

  /** The first hold that a flight from here at a pace comes by, if any does. */
  function caught(from: Spot, vu: number, vv: number, seconds: number, not: number): number | undefined {
    const near = own.catches * kindness();
    let [best, least] = [undefined as number | undefined, Infinity];
    for (let t = 0; t <= seconds; t += 1 / 60) {
      const [u, v] = [from.u + vu * t, from.v + vv * t - (GRAVITY * t * t) / 2];
      holds.forEach((one, i) => {
        if (i === not || one.kind === 'beam') return;
        const far = Math.hypot(one.u - u, one.v - v);
        if (far < near && far < least) [best, least] = [i, far];
      });
      // On to the nearest that it comes by, once it is going away again.
      if (best !== undefined && Math.hypot(holds[best].u - u, holds[best].v - v) > least + 1e-6) return best;
    }
    return best;
  }

  /** Whoever moves over the guard is heard. */
  const isStill = () => ['holds', 'lies', 'goes over', 'done', 'is pulled up'].includes(doing.kind);

  function passGuard(seconds: number) {
    if (!own.guardEvery) return;
    if (!guard) {
      if (time < nextGuard || doing.kind === 'goes over' || isHelped) return;
      const way = rng() < 0.5 ? 1 : -1;
      guard = { u: way > 0 ? -GUARD.beyond : wall.width + GUARD.beyond, way, looksUntil: -1 };
      tell('guard');
      return;
    }
    if (time < guard.looksUntil) return;
    guard.u += guard.way * GUARD.pace * seconds;
    if (Math.abs(guard.u - spot.u) < GUARD.hears && !isStill()) {
      guard.looksUntil = time + GUARD.looks;
      noises++;
      streak = 0;
      tell('heard');
    }
    if (guard.u < -GUARD.beyond || guard.u > wall.width + GUARD.beyond) {
      guard = undefined;
      nextGuard = time + own.guardEvery * (0.6 + rng() * 0.4);
    }
  }

  function step(seconds: number, asked: Asked) {
    time += seconds;
    passGuard(seconds);
    const push: Spot = { u: asked.right, v: asked.up };
    const isPushed = Math.hypot(push.u, push.v) > PUSH;
    const isHanging = doing.kind === 'holds' || doing.kind === 'reaches' || doing.kind === 'swings' || doing.kind === 'throws';
    const isResting = doing.kind === 'holds' && holds[doing.hold].kind === 'ledge';
    if (isResting) grip = Math.min(1, grip + seconds / REST);
    else if (isHanging) grip -= (seconds / own.grip) * (doing.kind === 'swings' ? HOOK.tires : 1);

    switch (doing.kind) {
      case 'holds': {
        const { hold, since } = doing;
        const { kind } = holds[hold];
        const isLocked = time < fumbledUntil;
        // A press while the paws are not ready waits until they are.
        if (isLocked && asked.press) kept = 'leap';
        if (!isLocked) {
          if (fumbledUntil !== Infinity) fumbledUntil = -1;
          if (asked.press || kept) {
            leap(push, asked.press && time - since <= own.late * kindness());
            break;
          }
        }
        if (kind === 'ivy') spot = { u: spot.u, v: spot.v - IVY_SLIDES * seconds };
        const soft = touched.get(hold);
        if (soft !== undefined && isSoft(kind, hold)) {
          const lasts = (kind === 'ivy' ? own.ivyHolds : own.looseHolds) * kindness();
          if (time - soft >= lasts) {
            if (kind === 'loose') {
              gone.add(hold);
              tell('crumbles');
              slip('slips');
            } else slip('tears');
            touched.delete(hold);
            break;
          }
        }
        if (grip <= 0) {
          slip('slips');
          break;
        }
        // The stick alone: once the paws have settled, one reaches for a near hold.
        if (isPushed && !isLocked && time - since >= SETTLE) {
          const to = pick(push, REACH, false);
          if (to !== undefined) doing = { kind: 'reaches', from: hold, to, began: time, takes: REACH_TIME, start: { ...spot }, isClean: false };
        }
        break;
      }
      case 'reaches':
      case 'leaps': {
        const { from, to, began, takes, start } = doing;
        const isLeap = doing.kind === 'leaps';
        const share = clamp((time - began) / takes);
        const end = holds[to];
        const even = isLeap ? share : share * share * (3 - 2 * share);
        const high = isLeap ? 0.12 * Math.hypot(end.u - start.u, end.v - start.v) * 4 * share * (1 - share) : 0;
        spot = { u: start.u + (end.u - start.u) * even, v: start.v + (end.v - start.v) * even + high };
        if (asked.press && fumbledUntil !== Infinity) {
          if (!isLeap) kept = 'leap';
          else if (began + takes - time <= own.early * kindness()) kept = 'clean';
          // The very press of the leap, felt twice, is no fumble.
          else if (time - began > 0.1) fumbledUntil = Infinity;
        }
        if (share >= 1) {
          if (from !== to && holds[from].kind === 'loose' && !gone.has(from)) {
            gone.add(from);
            tell('crumbles');
          }
          touched.delete(from);
          take(to, isLeap, push);
        }
        break;
      }
      case 'throws': {
        if (time - doing.began < doing.takes) break;
        const beam = holds[doing.to];
        const [du, dv] = [spot.u - beam.u, beam.v - spot.v];
        touched.delete(doing.from);
        doing = { kind: 'swings', beam: doing.to, rope: Math.hypot(du, dv), angle: Math.atan2(du, dv), turning: 0 };
        tell('swing');
        break;
      }
      case 'swings': {
        const { beam, rope } = doing;
        let { angle, turning } = doing;
        turning -= (GRAVITY / rope) * Math.sin(angle) * seconds;
        angle += turning * seconds;
        // It never dies away: a small swing is worked up again.
        const height = (turning * turning * rope) / (2 * GRAVITY) + 1 - Math.cos(angle);
        if (height < 1 - Math.cos(LEAST_SWING)) turning *= 1 + 0.8 * seconds;
        spot = { u: holds[beam].u + Math.sin(angle) * rope, v: holds[beam].v - Math.cos(angle) * rope };
        doing = { kind: 'swings', beam, rope, angle, turning };
        if (grip <= 0) {
          slip('slips');
          break;
        }
        if (asked.press) {
          const [vu, vv] = [Math.cos(angle) * rope * turning, Math.sin(angle) * rope * turning];
          doing = { kind: 'flies', began: time, vu, vv, canCatch: true };
          kept = undefined;
          tell('lets go');
        }
        break;
      }
      case 'flies': {
        const { began, vu, canCatch } = doing;
        const vv = doing.vv - GRAVITY * seconds;
        const next = canCatch ? caught(spot, vu, doing.vv, 0.05, -1) : undefined;
        if (asked.press && canCatch && time - began > 0.1) kept = 'clean';
        spot = { u: Math.min(wall.width, Math.max(0, spot.u + vu * seconds)), v: spot.v + vv * seconds };
        doing = { kind: 'flies', began, vu, vv, canCatch };
        if (next !== undefined && time - began > 0.06) {
          const { kind, u, v } = holds[next];
          // The last hand's breadth is a snatch at it.
          if (kind !== 'beam' && Math.hypot(u - spot.u, v - spot.v) < own.catches * kindness()) {
            doing = { kind: 'leaps', from: next, to: next, began: time, takes: 0.09, start: { ...spot }, isClean: true };
            break;
          }
        }
        if (time - began > (canCatch ? LONGEST_FLIGHT : 0.32) || spot.v < wall.foot) fall();
        break;
      }
      case 'falls': {
        const share = clamp((time - doing.began) / doing.takes);
        const end = holds[doing.to];
        const ease = share * share * (3 - 2 * share);
        spot = { u: doing.start.u + (end.u - doing.start.u) * ease, v: doing.start.v + (end.v - doing.start.v) * share * share };
        if (share >= 1) {
          grip = 1;
          doing = { kind: 'lies', since: time, hold: doing.to };
          tell('lands');
        }
        break;
      }
      case 'lies':
        if (asked.press) kept = 'leap';
        if (time - doing.since < WINDED) break;
        if (falls >= HELP.falls) {
          isHelped = true;
          doing = { kind: 'is pulled up' };
          tell('help');
        } else {
          doing = { kind: 'holds', hold: doing.hold, since: time - 10 };
          if (kept) leap(push, false);
        }
        break;
      case 'is pulled up': {
        const { top } = climb;
        const far = Math.max(1e-6, Math.hypot(top.u - spot.u, top.v - spot.v));
        const by = Math.min(far, HELP.pace * seconds);
        spot = { u: spot.u + ((top.u - spot.u) / far) * by, v: spot.v + ((top.v - spot.v) / far) * by };
        if (by >= far) take(holds.findIndex(({ kind }) => kind === 'top'), false, push);
        break;
      }
      case 'goes over':
        if (time - doing.began >= timeOver(wall)) {
          doing = { kind: 'done', top: doing.top };
          result = judge({ seconds: time, par, noises, mistakes: falls, clean }, isHelped);
        }
        break;
      default:
    }
    // Too long about it: a rope comes down from above, once the paws are on something.
    if (!isHelped && time > par * HELP.pars && doing.kind === 'holds') {
      isHelped = true;
      doing = { kind: 'is pulled up' };
      tell('help');
    }
    look(push);
  }

  /** What the button would do now, for the player to see. */
  function look(push: Spot) {
    aim = undefined;
    moment = undefined;
    if (doing.kind === 'holds') {
      const isNow = time >= fumbledUntil && time - doing.since <= own.late * kindness();
      if (isNow) moment = { closes: 0, isNow };
      const near = (own.finds ? firstHold(push) : undefined) ?? pickLeap(push, furthestNow(isNow)) ?? firstHold(push);
      if (near !== undefined) aim = { hold: near, needsSpring: false };
      else if (Math.hypot(push.u, push.v) > PUSH) {
        const further = pick(push, furthestNow(true), true);
        if (further !== undefined) aim = { hold: further, needsSpring: true };
      }
    } else if (doing.kind === 'leaps') {
      const left = doing.began + doing.takes - time;
      if (holds[doing.to].kind !== 'top' && fumbledUntil !== Infinity) moment = { closes: Math.min(1, Math.max(0, left / RING_CLOSES)), isNow: left <= own.early * kindness() };
      // Where a clean spring would go on to, seen in time to press.
      const on = Math.hypot(push.u, push.v) > PUSH && holds[doing.to].kind !== 'top' ? pick(push, furthestNow(true), true, holds[doing.to], doing.to) : undefined;
      if (on !== undefined) aim = { hold: on, needsSpring: effort(holds[on].u - holds[doing.to].u, holds[on].v - holds[doing.to].v) > LEAP && holds[on].kind !== 'beam' };
    } else if (doing.kind === 'swings') {
      const { angle, turning, rope } = doing;
      const hold = caught(spot, Math.cos(angle) * rope * turning, Math.sin(angle) * rope * turning, LONGEST_FLIGHT, -1);
      if (hold !== undefined) aim = { hold, needsSpring: false };
    }
  }
  look({ u: 0, v: 0 });

  return {
    climb, par, happenings, inReach,
    get doing() { return doing; },
    get spot() { return spot; },
    get time() { return time; },
    get grip() { return clamp(grip); },
    get streak() { return streak; },
    get falls() { return falls; },
    get leaps() { return leaps; },
    get clean() { return clean; },
    get isHelped() { return isHelped; },
    get aim() { return aim; },
    get moment() { return moment; },
    wear(hold) {
      const since = touched.get(hold);
      if (since === undefined) return 0;
      return clamp((time - since) / ((holds[hold].kind === 'ivy' ? own.ivyHolds : own.looseHolds) * kindness()));
    },
    isGone: (hold) => gone.has(hold),
    get guard() { return guard && { u: guard.u, way: guard.way, isLooking: time < guard.looksUntil }; },
    get result() { return result; },
    tick(seconds, asked) { if (doing.kind !== 'done') step(seconds, asked); },
  };
}
