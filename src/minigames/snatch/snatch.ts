// The snatch itself, a tick at a time, as plain numbers: Bat goes round by himself; as he comes to where the keys lie
// straight ahead a light turns green, and *Swoop*, on the keys (docs/DEEDS.md), sends him down to take them in passing. He
// comes back up with a roll, and the second time it is on the lock. Pressed too soon or too late, he only goes round again.
import type { Deed } from '../../deeds/deed';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import type { Vec } from '../drop/lay';
import { onRing, type Aim, type Snatch } from './lay';
import { GRACE, HELP, MEASURES, MIDDLE, SWINGS, SWOOP } from './measures';

export type SnatchKind = 'swoops' | 'too soon' | 'too late' | 'takes the keys' | 'turns the key' | 'opens' | 'lands' | 'goes alone';
export type Part = 'up' | 'round' | 'down' | 'there' | 'back' | 'lands' | 'waits';

export interface SnatchRun {
  readonly snatch: Snatch;
  readonly time: number;
  /** The middle of Bat's body, the way it faces, and how far it is rolled over to its left and its nose up. */
  readonly at: Vec;
  readonly yaw: number;
  readonly left: number;
  readonly up: number;
  readonly part: Part;
  /** What is swooped at now, and whether that is the lock already. */
  readonly aim: Aim;
  readonly hasKeys: boolean;
  /** From 0 to 1, how nearly he is at the light, and whether it is green. */
  readonly near: number;
  readonly isGreen: boolean;
  readonly misses: number;
  /** How far the cell's door stands open. */
  readonly door: number;
  readonly happenings: readonly Happening<SnatchKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** *Swoop*, on the keys or the lock, from a moment before the light till a moment after: its ring closes as he comes to it. */
  readonly deeds: readonly Deed[];
  tick(seconds: number, asked: Asked): void;
}

/** The name of the one thing to press; and it is there for so long before the light, and after a press is in time no more. */
export const SWOOPS = 'swoop';
const [BEFORE, PAST] = [1.1, 0.3];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (a: Vec, b: Vec, k: number): Vec => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
const smooth = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** By way of a place beside the straight line. */
const bent = (a: Vec, by: Vec, b: Vec, k: number): Vec => between(between(a, by, k), between(by, b, k), k);

/** How long it takes one who presses on the light the first time it comes, and half a lap of thinking each time. */
export function parOf({ round, radius }: Pick<Snatch, 'round' | 'radius'>): number {
  const lap = (2 * Math.PI * radius) / MEASURES[round].speed;
  return SWOOP.up + 2 * (1.4 * lap + SWOOP.least) + SWOOP.takes + SWOOP.back + SWOOP.turns + SWINGS + SWOOP.down;
}

/** `from` is where the middle of his body is to begin with, for one who was standing in the jail. */
export function startSnatch(snatch: Snatch, from?: Vec): SnatchRun {
  const { middle, radius, way, round, ends } = snatch;
  const { speed, near: least } = MEASURES[round];
  const turning = (speed / radius) * way;
  const par = parOf(snatch);
  const happenings: Happening<SnatchKind>[] = [];
  const say = (kind: SnatchKind) => happenings.push({ kind, number: happenings.length + 1, at: time });
  // Up to the ring at the far side from what is wanted, to see the light before it comes.
  let angle = snatch.keys.leaves - way * 2.6;
  let [time, since, misses, clean, door] = [0, 0, 0, 0, 0];
  let part: Part = 'up';
  let hasKeys = false;
  let at: Vec = from ?? { ...onRing(snatch, angle), y: ends.y + MIDDLE };
  let start = at;
  let [yaw, left, up] = [Math.atan2(at.x - middle.x, at.z - middle.z), 0, 0];
  let result: MinigameResult | undefined;
  /** A press is heeded once for each time round. */
  let isSpent = false;
  const aimNow = () => (hasKeys ? snatch.lock : snatch.keys);
  const window = () => least * (misses >= HELP.after ? HELP.longer : 1);
  /** Seconds till he is at the light: less than none once he is past it. */
  const till = () => wrap((aimNow().leaves - angle) * way) / Math.abs(turning);
  const isGreen = () => part === 'round' && till() <= window() && till() >= -window();
  const go = (next: Part) => { [part, since, start] = [next, 0, at]; };
  const enter = () => onRing(snatch, angle);
  const roundFacing = () => Math.atan2(Math.sin(angle) * way, -Math.cos(angle) * way);

  function down() {
    say('swoops');
    go('down');
  }

  return {
    snatch, par, happenings,
    get time() { return time; },
    get at() { return at; },
    get yaw() { return yaw; },
    get left() { return left; },
    get up() { return up; },
    get part() { return part; },
    get aim() { return aimNow(); },
    get hasKeys() { return hasKeys; },
    get near() { return part === 'round' ? Math.max(0, 1 - Math.max(0, till() < 0 && till() >= -window() ? 0 : till() < 0 ? 9 : till() - window()) / 0.8) : 0; },
    get isGreen() { return isGreen(); },
    get misses() { return misses; },
    get door() { return door; },
    get result() { return result; },
    get deeds() {
      if (part !== 'round' || isSpent || till() > BEFORE || till() < -window() - GRACE - PAST) return [];
      return [{ id: SWOOPS, at: aimNow().thing, isBeside: true, word: 'Swoop', gesture: { kind: 'timed', in: Math.max(0, till()) } as const, key: 'Space' }];
    },
    tick(seconds, { deeds }) {
      if (result) return;
      const press = deeds?.get(SWOOPS)?.isPressed === true;
      time += seconds;
      since += seconds;
      const before = at;
      let [wantLeft, wantUp] = [0, 0];
      let faces: number | undefined;
      const goal = aimNow().at;
      if (part === 'up') {
        const k = smooth(since / SWOOP.up);
        const to = enter();
        at = bent(start, { x: start.x, y: to.y, z: start.z }, to, k);
        wantUp = 0.5 * Math.sin(Math.PI * k);
        if (since >= SWOOP.up) {
          go('round');
          faces = roundFacing();
        }
      } else if (part === 'round') {
        const was = till();
        angle += turning * seconds;
        at = onRing(snatch, angle);
        // He leans in to the turn. Round the other way it is over to the other side.
        wantLeft = -way * 0.55;
        faces = roundFacing();
        const late = till();
        if (was > -window() - GRACE && was < 0 && late <= -window() - GRACE || late > was + 1) isSpent = false;
        if (press && !isSpent) {
          if (late <= window() && late >= -window() - GRACE) {
            if (Math.abs(late) <= least / 2) clean++;
            down();
          } else {
            misses++;
            isSpent = true;
            // Told by which is nearer: the light just gone, or the one to come.
            say(late < 0 && late > -0.9 ? 'too late' : 'too soon');
          }
        } else if (misses >= HELP.alone && was > 0 && late <= 0) {
          say('goes alone');
          down();
        }
      } else if (part === 'down') {
        const takes = Math.max(SWOOP.least, Math.hypot(goal.x - start.x, goal.z - start.z) / (speed * 1.5));
        const k = Math.min(1, since / takes);
        // Straight out, dropping as he goes, and up a little at the last.
        at = bent(start, { x: mix(start.x, goal.x, 0.6), y: Math.min(start.y, goal.y) - 0.06, z: mix(start.z, goal.z, 0.6) }, goal, 1 - (1 - k) ** 1.6);
        wantUp = -0.45 * Math.sin(Math.PI * k);
        faces = Math.atan2(start.x - goal.x, start.z - goal.z);
        if (k >= 1) go('there');
      } else if (part === 'there') {
        faces = Math.atan2(start.x - aimNow().thing.x, start.z - aimNow().thing.z);
        wantUp = 0.35;
        if (!hasKeys && since >= SWOOP.takes) {
          say('takes the keys');
          go('back');
          angle = snatch.keys.joins;
          hasKeys = true;
        } else if (hasKeys && since >= SWOOP.turns) {
          say('turns the key');
          say('opens');
          go('lands');
        }
      } else if (part === 'back') {
        const k = Math.min(1, since / SWOOP.back);
        const to = enter();
        at = bent(start, { x: mix(start.x, to.x, 0.5), y: Math.max(start.y, to.y) + 0.12, z: mix(start.z, to.z, 0.5) }, to, smooth(k));
        // Over on to his back and right round, for whoever is looking.
        left = -way * 2 * Math.PI * smooth((k - 0.15) / 0.7);
        faces = Math.atan2(start.x - to.x, start.z - to.z) + wrap(roundFacing() - Math.atan2(start.x - to.x, start.z - to.z)) * smooth((k - 0.6) / 0.4);
        if (k >= 1) [left, isSpent] = [0, false];
        if (k >= 1) go('round');
      } else {
        door = Math.min(1, door + seconds / SWINGS);
        if (part === 'lands') {
          const k = smooth(since / SWOOP.down);
          at = between(start, { ...ends, y: ends.y + MIDDLE }, k);
          wantUp = 0.3 * Math.sin(Math.PI * k);
          faces = ends.yaw;
          if (since >= SWOOP.down) { say('lands'); go('waits'); }
        }
        if (door >= 1 && part === 'waits') result = judge({ seconds: time, par, noises: 0, mistakes: misses, clean });
      }
      // Turned and leaned over a moment, never at once.
      const share = 1 - Math.exp(-9 * seconds);
      if (part !== 'back') left += (wantLeft - left) * share;
      up += (wantUp - up) * share;
      const moved = Math.hypot(at.x - before.x, at.z - before.z);
      yaw += wrap((faces ?? (moved > 1e-4 ? Math.atan2(before.x - at.x, before.z - at.z) : yaw)) - yaw) * (part === 'round' ? 1 - Math.exp(-16 * seconds) : share);
    },
  };
}
