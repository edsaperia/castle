// The drop itself, a tick at a time, as plain numbers: the bat goes round its way by itself, the stick takes it across, and
// *Let go* comes up on whom it is for as she comes over them (docs/DEEDS.md). What it lets go keeps its speed and falls on ahead, on to a guard's head, into a friend's paws, or
// on the floor, which is heard. After a miss the thing is fetched, and there is another time round.
import type { Deed } from '../../deeds/deed';
import type { Level } from '../../player/level';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { createRng } from '../../rng';
import { ENDS, FALLING, FLYING, GRACE, HELP, MEASURES, SLOWS } from './measures';
import { STEPS, type Drop, type GuardPost, type Vec } from './lay';
import { landingOf, onOval } from './space';
import type { Thing } from './things';
import { clamp } from '../../sums';
import { metres } from '../../scale';

/** `caught` and `knocked` are hits; `beside` a friend it still counts; `missed` it does not; `done without` is after too many. `looks up` is a guard's. */
export type DropKind = 'lets go' | 'caught' | 'beside' | 'knocked' | 'missed' | 'looks up' | 'next' | 'done without' | 'draught';
export interface DropHappening extends Happening<DropKind> { readonly thing?: Thing; readonly where?: Vec; readonly guard?: number; /** For a miss by not much: whether it was let go too soon, too late or to one side. */ readonly was?: 'early' | 'late' | 'wide' }

export interface GuardNow {
  readonly at: Vec;
  /** Where he will be when what is held has come down, if it is let go now. */
  readonly will: Vec;
  readonly yaw: number;
  readonly speed: number;
  readonly stride: number;
  /** Down on the ground since then, or looking up until then, in seconds of the run. */
  readonly downAt: number | undefined;
  readonly looksUpTill: number;
}
/** Something in the air, or where it lies. */
export interface Loose extends Vec { readonly thing: Thing; readonly turn: number; readonly isFalling: boolean; /** In a friend's paws. */ readonly isCaught: boolean }

export interface DropRun {
  readonly drop: Drop;
  /** Its own time, which goes slower at the moments that matter, and the seconds that have really gone by. */
  readonly time: number;
  readonly spent: number;
  readonly at: Vec;
  readonly yaw: number;
  /** How far it leans, to the left, and how far along its way and to the right of it it is. */
  readonly lean: number;
  readonly s: number;
  readonly right: number;
  /** What hangs in its feet, and which of the drop's things that is. */
  readonly held: Thing | undefined;
  readonly which: number;
  /** Where that would come down if it were let go now, and whether that is a hit. */
  readonly mark: { readonly x: number; readonly y: number; readonly z: number; readonly isOn: boolean; /** From 0, further off than time slows for, to 1, on them. */ readonly near: number; /** The way it would fall there. */ readonly path: readonly Vec[] } | undefined;
  /** How near the middle is a hit now, into a friend's paws and on a head: more, after some misses. */
  readonly reach: { readonly friend: number; readonly guard: number };
  /** How plain the mark is, 0 to 1. */
  readonly plain: number;
  readonly loose: readonly Loose[];
  readonly guards: readonly GuardNow[];
  /** What the friend is doing, and since when. */
  readonly friend: { readonly doing: 'waits' | 'caught' | 'missed'; readonly since: number };
  /** Misses at the thing now held. */
  readonly misses: number;
  readonly noises: number;
  readonly happenings: readonly DropHappening[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** *Let go*, on whom it is for, from a moment before the mark is over them till a moment after: its ring closes as it comes. Where she would pass them by, it is faint. */
  readonly deeds: readonly Deed[];
  tick(seconds: number, asked: Asked): void;
}

/** The name of the one thing to press. */
export const LET_GO = 'let go';
/** It is there from so many seconds before the best moment till so many after, looked for in such steps, and then finer; and over the head of whoever it is for by so much. */
const [BEFORE, PAST, COARSE, FINE] = [1.2, 0.5, 0.1, 0.02];
const OVER_HEADS = { friend: metres(1.3), guard: metres(2.1) } as const;

const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** So much of a time round for each thing, and a moment to begin with. */
export const parOf = ({ oval, round, things }: Pick<Drop, 'oval' | 'round' | 'things'>): number => Math.round(4 + things.length * (MEASURES[round].planned * (oval.length / MEASURES[round].speed) + 1.5));

/** Where a guard is on his round, `walked` along it since the beginning, and the way he goes. */
export function onRound({ from, to, phase }: GuardPost, walked: number): { x: number; y: number; z: number; way: 1 | -1 } {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  if (long < 1e-6) return { ...from, way: 1 };
  const along = (walked + phase * 2 * long) % (2 * long);
  const [share, way] = along < long ? [along / long, 1 as const] : [2 - along / long, -1 as const];
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share, way };
}

/** `level` is what stops a thing in the air: without it there are no walls. */
export function startDrop(drop: Drop, level?: Pick<Level, 'cast'>): DropRun {
  const { oval, things, round } = drop;
  const own = MEASURES[round];
  const par = parOf(drop);
  const rng = createRng(drop.seed * 23 + 9);
  const waves = [0.19, 0.37].map((often) => ({ often, phase: rng() * 7 }));
  let [time, s, right, across, lean, which, misses, noises, clean, mistakes, laps] = [0, drop.from, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let held: Thing | undefined = things[0];
  /** When the next is in its feet, and when it is all over. */
  let [nextAt, endsAt]: [number | undefined, number | undefined] = [undefined, undefined];
  let falling: { thing: Thing; began: number; from: number; right: number; across: number; floor: number; /** It counts so much further off than it would. */ spare: number } | undefined;
  /** When the mark was last green, in the seconds that have really gone by. */
  let greenAt = -1;
  let loose: Loose[] = [];
  let isHelped = false;
  let [spent, pace] = [0, 1];
  let wasDraught = false;
  let friend: DropRun['friend'] = { doing: 'waits', since: 0 };
  let result: MinigameResult | undefined;
  const happenings: DropHappening[] = [];
  const guards = drop.guards.map((post) => ({ post, walked: 0, downAt: undefined as number | undefined, looksUpTill: -1, at: onRound(post, 0) as Vec, yaw: 0, speed: 0 }));
  const tell = (kind: DropKind, more: Partial<DropHappening> = {}) => { happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time, ...more }); };

  const place = () => {
    const { x, z, yaw } = onOval(oval, s);
    return { x: x + Math.cos(yaw) * right, y: oval.y, z: z - Math.sin(yaw) * right, yaw };
  };
  const roomAt = () => drop.room[Math.round((((s / oval.length) % 1) + 1) % 1 * STEPS) % STEPS];
  const wider = () => (misses >= HELP.after ? HELP.wider : 1);

  /** Where a guard is so many seconds from now, if nothing falls beside him. */
  const willBe = ({ post, walked, looksUpTill, downAt }: (typeof guards)[number], after: number) => onRound(post, walked + (downAt === undefined ? own.walking * Math.max(0, after - Math.max(0, looksUpTill - time)) : 0));
  /** Where what is held would come down. */
  const wouldLand = (thing: Thing) => landingOf(oval, s, right, across, own.speed, thing.drag, floorNow(thing), level);

  /** Whether something that comes down there, so many seconds from now, is a hit, and on whom. */
  function hitAt(thing: Thing, x: number, z: number, after = 0, spare = 0): { guard?: number; isFriend?: boolean } | undefined {
    if (thing.for === 'friend') {
      const at = drop.friend!;
      return Math.hypot(at.x - x, at.z - z) < own.paws * wider() + spare ? { isFriend: true } : undefined;
    }
    let [best, least]: [number | undefined, number] = [undefined, own.head * wider() + spare];
    guards.forEach((guard, i) => {
      const { downAt } = guard;
      const at = willBe(guard, after);
      const off = Math.hypot(at.x - x, at.z - z);
      if (downAt === undefined && off < least) [best, least] = [i, off];
    });
    return best === undefined ? undefined : { guard: best };
  }

  /** Before whoever it was for, as she was going, or past them. */
  function howFar(thing: Thing, x: number, z: number, from: number): Pick<DropHappening, 'was'> {
    const all = thing.for === 'friend' ? [drop.friend!] : guards.filter(({ downAt }) => downAt === undefined).map(({ at }) => at);
    const { yaw } = onOval(oval, from);
    const [ahead, off] = all.map((at) => [(at.x - x) * -Math.sin(yaw) + (at.z - z) * -Math.cos(yaw), Math.hypot(at.x - x, at.z - z)]).sort((a, b) => a[1] - b[1])[0];
    if (off > FALLING.nearly) return {};
    return { was: Math.abs(ahead) < off * 0.6 ? 'wide' : ahead > 0 ? 'early' : 'late' };
  }

  /** How near to a hit, from 0 to 1, something is that comes down there so many seconds from now. */
  function nearness(thing: Thing, x: number, z: number, after: number): number {
    const reach = (thing.for === 'friend' ? own.paws : own.head) * wider();
    const all = thing.for === 'friend' ? [drop.friend!] : guards.filter(({ downAt }) => downAt === undefined).map((guard) => willBe(guard, after));
    return clamp(1 - (Math.min(...all.map((at) => Math.hypot(at.x - x, at.z - z))) - reach) / SLOWS.within, 0, 1);
  }
  /** Over whom she comes next with what she has: how long before the mark is nearest to them, or since then, below 0; and how near that is. */
  function comesOver(thing: Thing): { at: Vec; in: number; off: number } | undefined {
    const all = thing.for === 'friend' ? [{ at: drop.friend! as Vec, will: () => drop.friend! as Vec }] : guards.filter(({ downAt }) => downAt === undefined).map((guard) => ({ at: guard.at, will: (after: number) => willBe(guard, after) }));
    let best: { at: Vec; in: number; off: number } | undefined;
    for (const { at, will } of all) {
      const offAt = (t: number) => {
        const { x, z, seconds } = landingOf(oval, s + own.speed * t, right, across, own.speed, thing.drag, floorNow(thing));
        const to = will(seconds + t);
        return Math.hypot(to.x - x, to.z - z);
      };
      const nearest = (from: number, to: number, by: number) => {
        let [when, off] = [from, Infinity];
        for (let t = from; t < to + by / 2; t += by) { const now = offAt(t); if (now < off) [when, off] = [t, now]; }
        return { in: when, off };
      };
      const about = nearest(-PAST, BEFORE, COARSE).in;
      // Still nearer beyond either end, it is not its time.
      if (about < -PAST + COARSE / 2 || about > BEFORE - COARSE / 2) continue;
      const one = nearest(about - COARSE, about + COARSE, FINE);
      if (one.off < FALLING.nearly && (!best || one.off < best.off)) best = { at, ...one };
    }
    return best;
  }
  /** Whether the mark is coming up to somebody the thing is for, or is on them. */
  function isClose(): boolean {
    if (!held) return false;
    const { x, z, seconds } = wouldLand(held);
    return nearness(held, x, z, seconds) > 0;
  }

  function lands() {
    const { thing, from, right: aside, across: went, floor, spare } = falling!;
    const { x, z } = landingOf(oval, from, aside, went, own.speed, thing.drag, floor, level);
    falling = undefined;
    const where = { x, y: floor, z };
    const lying = (isCaught: boolean): Loose => ({ x, y: floor + thing.lies, z, thing, turn: from * 7, isFalling: false, isCaught });
    const hit = hitAt(thing, x, z, 0, spare);
    const isBeside = !hit && thing.for === 'friend' && Math.hypot(drop.friend!.x - x, drop.friend!.z - z) < FALLING.beside;
    if (hit) clean++;
    if (hit?.guard !== undefined) {
      guards[hit.guard].downAt = time;
      tell('knocked', { thing, where, guard: hit.guard });
    } else if (hit) {
      friend = { doing: 'caught', since: time };
      tell('caught', { thing, where });
    } else {
      mistakes++;
      noises++;
      if (thing.for === 'friend') friend = { doing: 'missed', since: time };
      tell(isBeside ? 'beside' : 'missed', { thing, where, ...howFar(thing, x, z, from) });
      guards.forEach((guard, i) => {
        if (guard.downAt !== undefined || Math.hypot(guard.at.x - x, guard.at.z - z) > FALLING.startles) return;
        guard.looksUpTill = time + FALLING.looksUp;
        tell('looks up', { guard: i });
      });
    }
    if (hit || isBeside) {
      loose.push(lying(hit?.isFriend ?? false));
      goOn();
      return;
    }
    misses++;
    loose.push(lying(false));
    if (misses >= HELP.gives) without();
    else nextAt = time + FALLING.fetched;
  }
  /** The next thing, or the end. */
  function goOn() {
    which++;
    [misses, laps] = [0, 0];
    if (which >= things.length) endsAt = time + ENDS;
    else nextAt = time + FALLING.next;
  }
  function without() {
    isHelped = true;
    held = undefined;
    tell('done without', { thing: things[which] });
    goOn();
  }

  return {
    drop, par, happenings,
    get time() { return time; }, get spent() { return spent; }, get s() { return s; }, get right() { return right; }, get lean() { return lean; },
    get at() {
      const { x, y, z } = place();
      return { x, y, z };
    },
    get yaw() { return place().yaw - Math.atan2(across, own.speed) * 0.8; },
    get held() { return held; }, get which() { return which; }, get misses() { return misses; }, get noises() { return noises; },
    get mark() {
      if (!held) return undefined;
      const { x, z, path, seconds } = wouldLand(held);
      return { x, y: floorNow(held), z, isOn: hitAt(held, x, z, seconds) !== undefined, near: nearness(held, x, z, seconds), path };
    },
    get reach() { return { friend: own.paws * wider(), guard: own.head * wider() }; },
    get plain() { return misses >= HELP.after ? 1 : own.mark; },
    get loose() {
      if (!falling) return loose;
      const { thing, began, from, right: aside, across: went, floor } = falling;
      const { path, seconds } = landingOf(oval, from, aside, went, own.speed, thing.drag, floor, level);
      const k = clamp((time - began) / seconds, 0, 1) * 8;
      const [a, b] = [path[Math.floor(k)], path[Math.min(8, Math.floor(k) + 1)]];
      const share = k - Math.floor(k);
      return [...loose, { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, z: a.z + (b.z - a.z) * share, thing, turn: from * 7 + (time - began) * 5, isFalling: true, isCaught: false }];
    },
    get guards() {
      const after = held ? wouldLand(held).seconds : 0;
      return guards.map((guard): GuardNow => {
        const { at, yaw, speed, walked, downAt, looksUpTill } = guard;
        const { x, y, z } = willBe(guard, after);
        return { at, will: { x, y, z }, yaw, speed, stride: walked * 0.7, downAt, looksUpTill };
      });
    },
    get friend() { return friend; },
    get deeds() {
      const own = held && !result && comesOver(held);
      if (!held || !own) return [];
      const { at: { x, y, z }, off } = own;
      const isWide = off > (held.for === 'friend' ? this.reach.friend : this.reach.guard);
      return [{ id: LET_GO, at: { x, y: y + OVER_HEADS[held.for], z }, isBeside: true, word: 'Let go', gesture: { kind: 'timed', in: Math.max(0, own.in) } as const, key: 'Space', ...(isWide && { isIdle: true }) }];
    },
    get result() { return result; },
    tick(real, asked) {
      if (result) return;
      spent += real;
      pace += ((isClose() ? own.slows : 1) - pace) * (1 - Math.exp(-SLOWS.changes * real));
      const seconds = real * pace;
      time += seconds;
      // Across its way, as far as there is air, with the draughts' own share.
      const wind = own.wind * waves.reduce((sum, { often, phase }) => sum + Math.sin((time * often + phase) * 2 * Math.PI), 0) * 0.5;
      const isDraught = Math.abs(wind) > own.wind * 0.85;
      if (own.wind > 0 && isDraught && !wasDraught) tell('draught');
      wasDraught = isDraught;
      across += (asked.right * FLYING.across - right * FLYING.back + wind - across) * (1 - Math.exp(-FLYING.answers * seconds));
      const { left, right: most } = roomAt();
      const to = right + across * seconds;
      right = clamp(to, -left, most);
      if (right !== to) across *= 0.5;
      // Outside a bend it has further to go, and inside it less: its own speed is the same.
      const bend = turnBy(onOval(oval, s - 0.1).yaw, onOval(oval, s + 0.1).yaw) / 0.2;
      const before = s;
      s += (own.speed * seconds) / Math.max(0.4, 1 + bend * right);
      if (held && Math.floor((s - drop.from) / oval.length) > Math.floor((before - drop.from) / oval.length) && ++laps >= HELP.laps) without();
      lean += (clamp(bend * own.speed * 0.35 - across * 0.5, -0.8, 0.8) - lean) * (1 - Math.exp(-5 * seconds));

      for (const guard of guards) {
        const isWalking = guard.downAt === undefined && time > guard.looksUpTill && own.walking > 0;
        guard.speed = isWalking ? own.walking : 0;
        guard.walked += guard.speed * seconds;
        const { way, ...at } = onRound(guard.post, guard.walked);
        guard.at = at;
        const { from, to: end } = guard.post;
        const ahead = Math.hypot(end.x - from.x, end.z - from.z) > 1e-6 ? Math.atan2(-(end.x - from.x) * way, -(end.z - from.z) * way) : Math.atan2(at.x - oval.x, at.z - oval.z);
        guard.yaw += turnBy(guard.yaw, ahead) * (1 - Math.exp(-6 * seconds));
      }

      if (held) {
        const { x, z, seconds: after } = wouldLand(held);
        if (hitAt(held, x, z, after)) greenAt = spent;
      }
      if (asked.deeds?.get(LET_GO)?.isPressed && held) {
        falling = { thing: held, began: time, from: s, right, across, floor: floorNow(held), spare: spent > greenAt && spent - greenAt <= GRACE + 1e-6 ? own.speed * GRACE : 0 };
        greenAt = -1;
        tell('lets go', { thing: held });
        held = undefined;
      }
      if (falling && time - falling.began >= landingOf(oval, falling.from, falling.right, falling.across, own.speed, falling.thing.drag, falling.floor, level).seconds) lands();
      if (nextAt !== undefined && time >= nextAt) {
        nextAt = undefined;
        held = things[which];
        // What missed has been fetched.
        if (misses > 0) loose = loose.slice(0, -1);
        if (friend.doing !== 'waits' && held.for === 'friend') friend = { doing: 'waits', since: time };
        tell('next', { thing: held });
      }
      if (endsAt !== undefined && time >= endsAt) result = judge({ seconds: spent, par, noises, mistakes, clean }, isHelped);
    },
  };

  /** What it falls to: a head, the friend's paws, or the floor of whoever it is for. */
  function floorNow(thing: Thing): number {
    return thing.for === 'friend' ? drop.friend!.y : drop.guards[0].from.y;
  }
}
