// The climb itself (docs/minigames/climb.md): what a press on a hold does, tick by tick, on a wall laid out flat. Plain
// numbers, with no drawing and no browser, so that a script can play it.
//
// One presses the hold one wants, of those offered (`offers.ts`), and leaps there. Pressed just as the paws land, it is a
// clean spring: it goes further and faster. Pressed far too soon, in the air, it is a fumble. A beam pressed has the hook
// thrown at it, and on the rope the far hold is pressed as the swing would carry one there.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { judge, type Happening, type MinigameResult } from '../frame';
import type { Climb, HoldKind } from './holds';
import { canGo, leapsLeft, offersFrom, type Offer } from './offers';
import type { Top } from './wall';
import {
  CLIMB, FEEL_ABOUT, FORESEEN, FUMBLE, FUMBLE_TIRES, FUMBLES_COUNTED, GRAVITY, GUARD, HELP, HOOK, IVY_SLACK, IVY_SLIDES, IN_AT_WINDOW, LEAP_PACE, LEAP_TIRES, LEAST_FLIGHT, LEAST_SWING,
  LONGEST_FLIGHT, OVER, REACH_TIME, REST, SPRING, WINDED,
} from './measures';
import { clamp } from '../../sums';

export type ClimbKind = 'too far' | 'catch' | 'spring' | 'leap' | 'fumble' | 'crumbles' | 'tears' | 'slips' | 'lands' | 'hook' | 'swing' | 'lets go' | 'guard' | 'heard' | 'help' | 'over';

/** What the climber is doing. */
export type Doing =
  /** On a hold, by its number, since `since`. */
  | { kind: 'holds'; hold: number; since: number }
  /** From hold to hold: by a paw's reach, as one who begins part of the way up, or a leap, clean or not. */
  | { kind: 'reaches' | 'leaps'; from: number; to: number; began: number; takes: number; start: Spot; isClean: boolean }
  /** The hook on its way to a beam. */
  | { kind: 'throws'; from: number; to: number; began: number; takes: number }
  | { kind: 'swings'; beam: number; rope: number; angle: number; turning: number }
  /** In the air, off the rope to a hold, or off what gave. */
  | { kind: 'flies'; began: number; vu: number; vv: number; to: number | undefined }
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
  /** The holds that can be pressed now, the best first: from where the paws are, or are about to land. */
  readonly offers: readonly Offer[];
  /**
   * The moment to press the next hold for a clean spring, or to let go of the rope: it comes `in` so many seconds, 0 once
   * the paws have landed, and `isNow` for as long as a press is in time. Undefined when there is none to come.
   */
  readonly moment: { in: number; isNow: boolean } | undefined;
  /** What has become of a hold: crumbling or tearing from 0 to 1, and whether its loose stone has gone. */
  wear(hold: number): number;
  isGone(hold: number): boolean;
  /** The guard below, if one is near: along the wall, which way he goes, and whether he is looking up. */
  readonly guard: { u: number; way: 1 | -1; isLooking: boolean } | undefined;
  /** What has happened, the newest last. */
  readonly happenings: readonly Happening<ClimbKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** Lets one tick pass, in which a hold was pressed, or none. */
  tick(seconds: number, pressed?: number): void;
}

const MOST_KEPT = 24;
/** A swing is back where it was within so long. */
const SWINGS_BACK = 3;
/** What a leap is meant to take, with a look at where the next one goes. */
const EACH_LEAP = 0.9;
/** How far one who begins part of the way up is from one hold to the next. */
const MID_REACH = 0.5;

/** How long the climb is meant to take: so long for a leap, and a little for each swing, each guard and the top. */
export function parOf({ holds, round }: Climb): number {
  const own = CLIMB[round];
  const steps = holds.filter(({ isOnWay }) => isOnWay).length - 1;
  const swings = holds.filter(({ kind }) => kind === 'beam').length;
  const bare = steps * EACH_LEAP + swings * 2 + 4;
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
  const left = leapsLeft(climb);
  /** The hold that was pressed before the paws could go there: in time for a clean spring, or not. */
  let kept: { to: number; isClean: boolean } | undefined;
  let fumbledUntil = -1;
  let guard: { u: number; way: 1 | -1; looksUntil: number } | undefined;
  let nextGuard = own.guardEvery ? 5 + rng() * 3 : Infinity;
  let result: MinigameResult | undefined;
  let offers: readonly Offer[] = [];
  let moment: ClimbRun['moment'];

  const tell = (kind: ClimbKind) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  /** After each fall it is a little kinder. */
  const kindness = () => 1 + 0.15 * Math.min(4, falls);
  const isSoft = (kind: HoldKind, hold: number) => kind === 'ivy' || (kind === 'loose' && !gone.has(hold));

  function leap(to: number, isClean: boolean) {
    if (doing.kind !== 'holds') return;
    const from = doing.hold;
    kept = undefined;
    // A moment ago it could be reached.
    if (!canGo(holds, from, to, Math.max(isClean ? SPRING.further : 1, holds[from].kind === 'ivy' ? IVY_SLACK : 1), spot)) {
      streak = 0;
      grip -= LEAP_TIRES;
      fumbledUntil = time + FEEL_ABOUT;
      tell('too far');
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

  function take(hold: number, isFromAir: boolean) {
    const { kind, u, v } = holds[hold];
    spot = { u, v };
    if (kind === 'top') {
      const top = [climb.top, ...wall.tops].reduce((best, one) => (Math.abs(one.u - u) < Math.abs(best.u - u) ? one : best));
      doing = { kind: 'goes over', began: time, start: { ...spot }, top };
      tell('over');
      return;
    }
    // The moment for a clean spring is after a leap alone.
    doing = { kind: 'holds', hold, since: isFromAir ? time : time - 10 };
    if (kind === 'ledge') lastLedge = hold;
    if (isSoft(kind, hold)) touched.set(hold, time);
    tell('catch');
    if (fumbledUntil === Infinity) {
      fumble();
    } else {
      // Each that lands well makes one good again.
      if (isFromAir) fumbles = Math.max(0, fumbles - 1);
      if (kept) leap(kept.to, kept.isClean && isFromAir);
    }
    kept = undefined;
  }

  /** One is soon over. Each more in a row costs more, in time and in grip, for it is no slip then. */
  function fumble() {
    fumbles = Math.min(FUMBLES_COUNTED, fumbles + 1);
    fumbledUntil = time + FUMBLE * fumbles;
    streak = 0;
    grip -= FUMBLE_TIRES * fumbles;
    tell('fumble');
  }

  function slip(kind: 'slips' | 'tears') {
    streak = 0;
    kept = undefined;
    tell(kind);
    doing = { kind: 'flies', began: time, vu: 0, vv: 0, to: undefined };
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

  /** Whether a flight from here at a pace comes by a hold, within so many seconds. */
  function comesBy(hold: number, from: Spot, vu: number, vv: number, seconds: number): boolean {
    const near = own.catches * kindness();
    const { u, v } = holds[hold];
    for (let t = 0; t <= seconds; t += 1 / 60) if (Math.hypot(u - from.u - vu * t, v - from.v - vv * t + (GRAVITY * t * t) / 2) < near) return true;
    return false;
  }

  type Swing = Extract<Doing, { kind: 'swings' }>;
  /** A swing so many seconds later. It never dies away: a small one is worked up again. */
  function swung({ angle, turning, rope, ...rest }: Swing, seconds: number): Swing {
    turning -= (GRAVITY / rope) * Math.sin(angle) * seconds;
    angle += turning * seconds;
    if ((turning * turning * rope) / (2 * GRAVITY) + 1 - Math.cos(angle) < 1 - Math.cos(LEAST_SWING)) turning *= 1 + 0.8 * seconds;
    return { ...rest, rope, angle, turning };
  }
  const onRope = ({ beam, rope, angle }: Swing): Spot => ({ u: holds[beam].u + Math.sin(angle) * rope, v: holds[beam].v - Math.cos(angle) * rope });
  /** Whether one who lets go now flies on to the far hold. */
  const carries = (swing: Swing) => comesBy(swing.beam + 1, onRope(swing), Math.cos(swing.angle) * swing.rope * swing.turning, Math.sin(swing.angle) * swing.rope * swing.turning, LONGEST_FLIGHT);
  /** When it will next be so: worked out once for each swing across, for nothing changes it meanwhile. */
  let carriesAt = -1;
  function carriesIn(swing: Swing): number | undefined {
    if (carries(swing)) return 0;
    if (carriesAt <= time) {
      let after = 0;
      for (let now = swing; after < SWINGS_BACK && !carries(now); after += 1 / 60) now = swung(now, 1 / 60);
      // Never, by this swing: it is looked for again as it is worked up.
      if (after >= SWINGS_BACK) return undefined;
      carriesAt = time + after;
    }
    return carriesAt - time <= FORESEEN ? carriesAt - time : undefined;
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

  function step(seconds: number, pressed: number | undefined) {
    time += seconds;
    passGuard(seconds);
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
        if (isLocked && pressed !== undefined) kept = { to: pressed, isClean: false };
        if (!isLocked) {
          if (fumbledUntil !== Infinity) fumbledUntil = -1;
          const to = pressed ?? kept?.to;
          if (to !== undefined) {
            leap(to, pressed !== undefined && time - since <= own.late * kindness());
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
        if (pressed !== undefined && fumbledUntil !== Infinity) {
          if (!isLeap) kept = { to: pressed, isClean: false };
          else if (began + takes - time <= own.early * kindness()) kept = { to: pressed, isClean: true };
          // The very press of the leap, felt twice, is no fumble.
          else if (time - began > 0.1) fumbledUntil = Infinity;
        }
        if (share >= 1) {
          if (from !== to && holds[from].kind === 'loose' && !gone.has(from)) {
            gone.add(from);
            tell('crumbles');
          }
          touched.delete(from);
          take(to, isLeap);
        }
        break;
      }
      case 'throws': {
        if (time - doing.began < doing.takes) break;
        const beam = holds[doing.to];
        const [du, dv] = [spot.u - beam.u, beam.v - spot.v];
        touched.delete(doing.from);
        carriesAt = -1;
        doing = { kind: 'swings', beam: doing.to, rope: Math.hypot(du, dv), angle: Math.atan2(du, dv), turning: 0 };
        tell('swing');
        break;
      }
      case 'swings': {
        const swing = swung(doing, seconds);
        const { angle, turning, rope, beam } = swing;
        doing = swing;
        spot = onRope(swing);
        if (grip <= 0) {
          slip('slips');
          break;
        }
        if (time >= fumbledUntil) fumbledUntil = -1;
        if (pressed === undefined || fumbledUntil > 0) break;
        // Pressed when it would carry them nowhere, the paws keep the rope, and it costs what a fumble does.
        if (!carries(swing)) {
          fumble();
          break;
        }
        doing = { kind: 'flies', began: time, vu: Math.cos(angle) * rope * turning, vv: Math.sin(angle) * rope * turning, to: beam + 1 };
        kept = undefined;
        fumbles = 0;
        tell('lets go');
        break;
      }
      case 'flies': {
        const { began, vu, to } = doing;
        const isCaught = to !== undefined && time - began > 0.06 && comesBy(to, spot, vu, doing.vv, 0.05);
        const vv = doing.vv - GRAVITY * seconds;
        if (pressed !== undefined && to !== undefined && time - began > 0.1) kept = { to: pressed, isClean: true };
        spot = { u: clamp(spot.u + vu * seconds, 0, wall.width), v: spot.v + vv * seconds };
        doing = { kind: 'flies', began, vu, vv, to };
        // The last hand's breadth is a snatch at it.
        if (isCaught) doing = { kind: 'leaps', from: to, to, began: time, takes: 0.09, start: { ...spot }, isClean: true };
        else if (time - began > (to !== undefined ? LONGEST_FLIGHT : 0.32) || spot.v < wall.foot) fall();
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
        if (pressed !== undefined) kept = { to: pressed, isClean: false };
        if (time - doing.since < WINDED) break;
        if (falls >= HELP.falls) {
          isHelped = true;
          doing = { kind: 'is pulled up' };
          tell('help');
        } else {
          doing = { kind: 'holds', hold: doing.hold, since: time - 10 };
          if (kept) leap(kept.to, false);
        }
        break;
      case 'is pulled up': {
        const { top } = climb;
        const far = Math.max(1e-6, Math.hypot(top.u - spot.u, top.v - spot.v));
        const by = Math.min(far, HELP.pace * seconds);
        spot = { u: spot.u + ((top.u - spot.u) / far) * by, v: spot.v + ((top.v - spot.v) / far) * by };
        if (by >= far) take(holds.findIndex(({ kind }) => kind === 'top'), false);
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
    look();
  }

  /** The same from picture to picture, unless something has changed: from which hold, whether a clean spring can be made, and how far ivy has slid. */
  let known: { hold: number; isMoment: boolean; v: number; offers: readonly Offer[] } | undefined;
  function offersOf(hold: number, isMoment: boolean, at?: Spot): readonly Offer[] {
    const v = at?.v ?? holds[hold].v;
    if (known?.hold !== hold || known.isMoment !== isMoment || known.v !== v) known = { hold, isMoment, v, offers: offersFrom(climb, left, hold, isMoment, at) };
    return known.offers;
  }

  /** What can be pressed now, and the moment that is to come. */
  function look() {
    [offers, moment] = [[], undefined];
    switch (doing.kind) {
      case 'holds': {
        const isNow = time >= fumbledUntil && time - doing.since <= own.late * kindness();
        if (isNow) moment = { in: 0, isNow };
        offers = offersOf(doing.hold, isNow, holds[doing.hold].kind === 'ivy' ? spot : undefined);
        break;
      }
      case 'lies': offers = offersOf(doing.hold, false); break;
      case 'reaches':
      case 'leaps': {
        if (holds[doing.to].kind === 'top') break;
        const isInTime = doing.kind === 'leaps' && fumbledUntil !== Infinity;
        const after = Math.max(0, doing.began + doing.takes - time);
        if (isInTime) moment = { in: after, isNow: after <= own.early * kindness() };
        // Where they go on to from there, seen in time to press.
        offers = offersOf(doing.to, isInTime);
        break;
      }
      case 'flies': if (doing.to !== undefined) offers = offersOf(doing.to, true); break;
      case 'swings': {
        offers = offersOf(doing.beam, false);
        const after = time < fumbledUntil ? undefined : carriesIn(doing);
        if (after !== undefined) moment = { in: after, isNow: after === 0 };
        break;
      }
      default:
    }
  }
  look();

  return {
    climb, par, happenings,
    get doing() { return doing; },
    get spot() { return spot; },
    get time() { return time; },
    get grip() { return clamp(grip); },
    get streak() { return streak; },
    get falls() { return falls; },
    get leaps() { return leaps; },
    get clean() { return clean; },
    get isHelped() { return isHelped; },
    get offers() { return offers; },
    get moment() { return moment; },
    wear(hold) {
      const since = touched.get(hold);
      if (since === undefined) return 0;
      return clamp((time - since) / ((holds[hold].kind === 'ivy' ? own.ivyHolds : own.looseHolds) * kindness()));
    },
    isGone: (hold) => gone.has(hold),
    get guard() { return guard && { u: guard.u, way: guard.way, isLooking: time < guard.looksUntil }; },
    get result() { return result; },
    tick(seconds, pressed) { if (doing.kind !== 'done') step(seconds, pressed); },
  };
}
