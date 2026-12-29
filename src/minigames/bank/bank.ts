// The bank shot itself (docs/minigames/bank.md), tick by tick, as plain numbers, so that a script can play it. The stick, a
// swipe or the mouse turns the bow. Holding the button makes the turning fine; letting go looses the bolt, which goes off
// the shields as a ball does off a cushion. The picture rides with it, and time slows as it passes something by a whisker.
import { castIn } from '../../play/bolts';
import { add, length, lookWay, scale, sub, unit, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { BANK, CLANG, FINE, FLIES, FURTHEST, HEEDS, HELPS, LOOKS, RIDES, SHOULDER, SHOWN, SWIPE, TURN_RATE, WHISKER, WIDEST } from './measures';
import { lengthOf, meets, pathOf, placeOn, wideOf, type Leg, type Near, type Wide } from './path';
import { cameraAt, type Bank } from './place';
import { clamp, turnTo } from '../../sums';

export type BankKind = 'loosed' | 'bounced' | 'whisker' | 'so close' | 'cut' | 'rang' | 'missed' | 'nothing there';
export interface Flight { readonly legs: readonly Leg[]; readonly long: number; /** How far it has gone. */ readonly gone: number; /** Seconds since it ended, if it has. */ readonly since: number | undefined }
export interface Seeing { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly pitch: number }

export interface BankRun {
  readonly bank: Bank;
  readonly time: number;
  /** The clock, less what whiskers have given back. */
  readonly took: number;
  /** What the shields turn by, which stands still while a bolt flies. */
  readonly turning: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly camera: Seeing;
  /** Whether the ropes are still being shown, one after another, and which. */
  readonly showing: number | undefined;
  /** The dotted line now: the whole path as it would be, of which only so much is to be drawn; and whether it goes to a shield. */
  readonly line: { readonly legs: readonly Leg[]; readonly shown: number } | undefined;
  readonly isOnShield: boolean;
  /** Which shield it goes to first, if it does. */
  readonly shield: number | undefined;
  /** Which rope the line goes to, let go now, as far as it is shown. */
  readonly isOnRope: number | undefined;
  /** How far the line goes by the nearest rope, where that is as far as it is shown and it cuts none. */
  readonly wide: Wide | undefined;
  /** The same of the last bolt, if it cut nothing, until the next one that does. */
  readonly wentWide: Wide | undefined;
  readonly isHeld: boolean;
  readonly flight: Flight | undefined;
  /** From 0 to 1: how slow time goes just now. */
  readonly slowed: number;
  /** When each rope was cut, if it has been. */
  readonly cutAt: readonly (number | undefined)[];
  /** Where the bolts are that have ended in stone, and which way they point. */
  readonly spent: readonly { readonly at: Vec; readonly way: Vec }[];
  readonly rangAt: readonly (number | undefined)[];
  readonly misses: number;
  readonly whiskers: number;
  readonly happenings: readonly (Happening<BankKind> & { readonly at3?: Vec })[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

/** How long it is meant to take: to see where the ropes are, and for each to be lined up and ridden to. */
export const parOf = ({ ways, shields }: Bank): number => 3 + ways.reduce((sum, { shields: own }) => sum + 7 + (own.length - 1) * 5 + (shields[own[0]].turns.by ? 3 : 0), 0);
/** It is over by this many times its par, cut or not. */
const LONGEST = 4;

export function startBank(bank: Bank, level: Level): BankRun {
  const own = BANK[bank.round];
  const cast = castIn(level);
  const eye: Vec = { x: bank.feet.x, y: bank.feet.y + SHOULDER, z: bank.feet.z };
  const par = parOf(bank);
  const happenings: (Happening<BankKind> & { at3?: Vec })[] = [];
  const cutAt: (number | undefined)[] = bank.ropes.map(() => undefined);
  const rangAt: (number | undefined)[] = bank.bells.map(() => undefined);
  const spent: { at: Vec; way: Vec }[] = [];
  let [time, clock, turning, given] = [0, 0, 0, 0];
  let [yaw, pitch] = [bank.yaw, bank.pitch];
  let [misses, sinceCut, whiskers, noises] = [0, 0, 0, 0];
  let wasHeld = false;
  let isHeld = false;
  let flight: { legs: Leg[]; long: number; gone: number; since: number | undefined; nears: (Near & { far: number })[] } | undefined;
  let slow = 0;
  let clang = 0;
  /** Since the last ride, while the stick is still pushed from before it. */
  let ignored: number | undefined;
  /** The way the camera looks as it rides, which turns after the bolt. */
  let rides: Vec | undefined;
  let line: BankRun['line'];
  let isOnShield = false;
  let isOnRope: number | undefined;
  let wide: Wide | undefined;
  let wentWide: Wide | undefined;
  let result: MinigameResult | undefined;

  const tell = (kind: BankKind, at3?: Vec) => {
    happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time, ...(at3 && { at3 }) });
    if (happenings.length > 30) happenings.shift();
  };
  const isUp = (which: number) => cutAt[which] === undefined;
  const help = () => Math.max(0, sinceCut - HELPS.from + 1);
  const cuts = () => cutAt.map((at) => (at === undefined ? Math.min(own.rope * HELPS.most, own.rope * HELPS.rope ** help()) : undefined));
  const showing = () => (time < SHOWN * bank.ropes.length ? Math.floor(time / SHOWN) : undefined);

  /** The way a bolt leaves the bow: for whatever is in the middle of the picture. */
  function aimed(): Vec {
    const from = cameraAt(eye, yaw, pitch);
    const way = lookWay(yaw, pitch);
    // A shield first, though a corner graze the line from the camera, which is beside the bow.
    const shields = bank.shields.map((shield) => meets(from, way, shield, turning)).filter((along) => along !== undefined);
    const far = shields.length ? Math.min(...shields) : cast(from, way, FURTHEST)?.distance ?? FURTHEST;
    return unit(sub(add(from, way, far), eye));
  }
  function lay() {
    const legs = pathOf(bank, cuts(), cast, eye, aimed(), turning);
    isOnShield = legs[0].ends === 'shield';
    line = { legs, shown: isOnShield ? lengthOf(legs.slice(1, -1)) + own.line + help() * HELPS.line : 0 };
    // Only as far as the dots go: beyond them it is for the eye.
    const isShown = (far: number) => isOnShield && far <= legs[0].long + line!.shown;
    const end = legs.at(-1)!;
    isOnRope = end.ends === 'rope' && isShown(lengthOf(legs)) ? end.which : undefined;
    // Of a rope that this shield is for: another that comes near it only leads astray.
    const near = end.ends === 'rope' ? undefined : wideOf(legs, bank.ropes, (which) => isUp(which) && bank.ways[which].shields[0] === legs[0].which);
    wide = near && isShown(near.far) ? near : undefined;
  }

  function turn(seconds: number, asked: Asked) {
    // With nothing to bounce off before it there is nothing to be fine about.
    const isFine = asked.isHeld && isOnShield;
    let push = Math.hypot(asked.right, asked.up);
    if (ignored !== undefined) {
      ignored += seconds;
      if (push < HEEDS.push || ignored > HEEDS.after) ignored = undefined;
      else push = 0;
    }
    // Looking about, gentle pushes are gentler than they are small; aiming finely, the thumb gets just what it asks for.
    const rate = TURN_RATE * (isFine ? 1 : push) * (isFine ? FINE.held : 1) * (isOnShield ? FINE.onShield : 1) * seconds;
    const swipe = SWIPE.share * (isFine ? SWIPE.held : 1);
    yaw += -asked.right * rate + (asked.turnLeft ?? 0) * swipe;
    pitch = clamp(pitch + asked.up * rate + (asked.turnUp ?? 0) * swipe, -WIDEST.down, WIDEST.up);
    yaw = bank.yaw + clamp(turnTo(bank.yaw, yaw), -WIDEST.side, WIDEST.side);
  }

  function land() {
    const { legs } = flight!;
    const end = legs.at(-1)!;
    const at = add(end.from, end.way, end.long);
    if (end.ends === 'rope') {
      cutAt[end.which] = time;
      sinceCut = 0;
      wentWide = undefined;
      tell('cut', at);
      return;
    }
    misses++;
    sinceCut++;
    wentWide = wideOf(legs, bank.ropes, isUp);
    if (end.ends === 'bell') {
      rangAt[end.which] = time;
      noises++;
      tell('rang', at);
    } else {
      if (end.ends === 'stone') spent.push({ at, way: end.way });
      tell('missed', at);
    }
  }

  function fly(seconds: number) {
    const now = flight!;
    if (now.since !== undefined) {
      now.since += seconds;
      const isCut = now.legs.at(-1)!.ends === 'rope';
      if (now.since < (isCut ? LOOKS.cut : LOOKS.missed)) return;
      flight = rides = undefined;
      ignored = 0;
      if (cutAt.every((at) => at !== undefined) || clock > par * LONGEST) finish();
      return;
    }
    [slow, clang] = [Math.max(0, slow - seconds), Math.max(0, clang - seconds)];
    const before = now.gone;
    now.gone = Math.min(now.long, before + FLIES * seconds * (slow > 0 ? WHISKER.pace : clang > 0 ? CLANG.pace : 1));
    let sum = 0;
    for (const leg of now.legs.slice(0, -1)) {
      sum += leg.long;
      if (before >= sum || now.gone < sum) continue;
      now.gone = sum;
      clang = CLANG.lasts;
      tell('bounced', add(leg.from, leg.way, leg.long));
    }
    for (const near of now.nears) {
      // Slow from a little before it to a little after.
      if (before < near.far && now.gone >= near.far) {
        slow = WHISKER.lasts;
        // A bell not rung is worth a second. A rope not cut is only a pity.
        if (near.what === 'bell') {
          whiskers++;
          given += WHISKER.gives;
        }
        tell(near.what === 'bell' ? 'whisker' : 'so close', placeOn(now.legs, near.far));
      }
    }
    if (now.gone >= now.long) {
      now.since = 0;
      slow = 0;
      land();
    }
  }

  function finish() {
    const left = cutAt.filter((at) => at === undefined).length;
    result = judge({ seconds: Math.max(1, clock - given), par, noises, mistakes: misses, clean: whiskers }, left > 0);
  }

  function step(seconds: number, asked: Asked) {
    const isShowing = showing() !== undefined;
    time += seconds;
    if (isShowing) {
      if (asked.press) time = SHOWN * bank.ropes.length;
      wasHeld = false;
      lay();
      return;
    }
    clock += seconds;
    if (flight) {
      fly(seconds);
      // Held already as the picture comes back: that is the next aim.
      wasHeld = false;
      isHeld = false;
      return;
    }
    turning += seconds;
    isHeld = asked.isHeld;
    turn(seconds, asked);
    lay();
    if (wasHeld && !asked.isHeld) {
      if (isOnShield) {
        const legs = line!.legs as Leg[];
        let far = 0;
        const nears: (Near & { far: number })[] = [];
        for (const leg of legs) {
          for (const near of leg.nears) if (!(near.what === 'rope' && cutAt[near.which] !== undefined)) nears.push({ ...near, far: far + near.along });
          far += leg.long;
        }
        flight = { legs, long: lengthOf(legs), gone: 0, since: undefined, nears };
        rides = legs[0].way;
        loosedFrom = seen;
        tell('loosed');
      } else tell('nothing there');
    }
    wasHeld = asked.isHeld;
    if (!flight && clock > par * LONGEST) finish();
  }

  /** The camera behind the bolt, on the way it has come, so that no wall is ever in it. */
  function riding(): Seeing {
    const { legs, long, gone, since } = flight!;
    const isOver = since !== undefined;
    // The leg it is on, and where that begins and ends.
    let [n, start] = [0, 0];
    while (n < legs.length - 1 && gone >= start + legs[n].long) start += legs[n++].long;
    const leg = legs[n];
    const stops = n === legs.length - 1 ? Math.max(start + RIDES.out, long - RIDES.stops) : start + leg.long;
    const eased = Math.min(stops, Math.max(n ? start + RIDES.out : 0, gone - RIDES.behind));
    // From where it was seen as it was loosed, on to the way of the bolt.
    const joins = Math.min(1, gone / RIDES.behind);
    const way = placeOn(legs, eased);
    const on = joins < 1 ? add(loosedFrom, sub(way, loosedFrom), joins) : way;
    const over = eased < RIDES.behind ? 0 : cast(on, { x: 0, y: 1, z: 0 }, RIDES.over * 1.6) ? 0 : RIDES.over;
    const at = { ...on, y: on.y + over };
    const toward = sub(add(leg.from, leg.way, leg.long), at);
    const want = length(toward) > 0.3 ? unit(toward) : rides!;
    rides = unit(add(scale(rides!, 1 - RIDES.turns), want, RIDES.turns));
    if (length(rides) < 0.1) rides = want;
    // It looks down after the sack that falls.
    const end = legs.at(-1)!;
    const falls = isOver && end.ends === 'rope' ? Math.min(1, since! * 2.2) : 0;
    const { x, y, z } = rides;
    const down = falls ? Math.atan2(bank.ropes[end.which].floor + 0.45 - at.y, Math.max(0.6, long - eased)) : 0;
    return { ...at, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) * (1 - falls) + down * falls };
  }
  /** The camera before a rope, from the side that its last shield is on. */
  function shown(which: number): Seeing {
    const rope = bank.ropes[which];
    const last = bank.shields[bank.ways[which].shields.at(-1)!].at;
    const to: Vec = { x: rope.x, y: (rope.top + rope.foot) / 2 - 0.25, z: rope.z };
    const way = unit(sub(to, last));
    const far = Math.min(length(sub(to, last)) - 0.1, 2.2);
    const at = add(to, way, -far * (1 - 0.06 * ((time / SHOWN) % 1)));
    return { ...at, yaw: Math.atan2(-way.x, -way.z), pitch: Math.atan2(way.y, Math.hypot(way.x, way.z)) };
  }
  /** Behind the shoulder, and the same with the button held: a picture that moves as one begins to aim loses the place. */
  const aiming = (): Seeing => ({ ...cameraAt(eye, yaw, pitch), yaw, pitch });
  let loosedFrom: Vec = eye;
  let seen: Seeing = { ...cameraAt(eye, yaw, pitch), yaw, pitch };
  function look() {
    const which = showing();
    if (which !== undefined) seen = shown(which);
    else if (flight) seen = riding();
    else seen = aiming();
  }
  lay();
  look();

  return {
    bank, par, happenings, cutAt, rangAt, spent,
    get time() { return time; },
    get took() { return Math.max(0, clock - given); },
    get turning() { return turning; },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get camera() { return seen; },
    get showing() { return showing(); },
    get line() { return result || flight || showing() !== undefined ? undefined : line; },
    get isOnShield() { return isOnShield; },
    get shield() { return isOnShield ? line?.legs[0].which : undefined; },
    get isOnRope() { return result || flight ? undefined : isOnRope; },
    get wide() { return result || flight || showing() !== undefined ? undefined : wide; },
    get wentWide() { return result || flight ? undefined : wentWide; },
    get isHeld() { return isHeld; },
    get flight() { return flight; },
    get slowed() { return clamp(slow / WHISKER.lasts); },
    get misses() { return misses; },
    get whiskers() { return whiskers; },
    get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      step(seconds, asked);
      look();
    },
  };
}
