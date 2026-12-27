// Dog's tray played, tick by tick, as plain numbers, so that a script can play it (docs/TRAY.md). Held, the button winds her
// up; let go, she is off down the course on a shield with the loot, and does not stop until the end of it. The stick leans
// her to a side. Held on the way, her paws dig in: she turns sharper and goes slower, and round a bend she is wound up
// again, to shoot out of it when it is let go.
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { at, STEP, type Course } from './course';
import { BARRELS, DIGS, EASES, HALF, JAR, KNOCK, LONGEST_WIND, LOOT, PACE, PROUD, PULLS, SPIRAL, STEERS, TRAY, WINDS } from './measures';

export type TrayKind = 'winds' | 'wound up' | 'goes' | 'jar' | 'barrels' | 'wall' | 'drops' | 'digs' | 'charged' | 'shoots' | 'ends' | 'done';

export interface Thing { readonly kind: 'jar' | 'barrels'; readonly s: number; readonly u: number }

export interface TrayRun {
  readonly course: Course;
  readonly round: Round;
  readonly things: readonly Thing[];
  /** When each jar was smashed, by its number; and how fast she went. */
  readonly smashed: ReadonlyMap<number, { readonly at: number; readonly pace: number }>;
  /** Seconds wound up before she sets off; undefined once she has, or before. */
  readonly wound: number | undefined;
  readonly force: number;
  readonly isOff: boolean;
  /** How far along, how far to the right of the line, how fast along and sideways. */
  readonly s: number;
  readonly u: number;
  readonly pace: number;
  readonly aside: number;
  readonly isDug: boolean;
  /** Wound up on a bend, from 0 to 1. */
  readonly charge: number;
  readonly loot: number;
  readonly pieces: number;
  /** Each piece that has fallen: when, and from where. */
  readonly dropped: readonly { readonly at: number; readonly s: number; readonly u: number; readonly pace: number }[];
  readonly endedAt: number | undefined;
  readonly time: number;
  readonly took: number;
  readonly hits: number;
  readonly happenings: readonly Happening<TrayKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

const MOST_KEPT = 40;
/** One stack of barrels is so far from the next: more than a second, as fast as she can go. */
const APART = PACE.most * 1.1;
/** She begins so far on from the course's beginning. */
const START = 1.5;

/** What stands on a course: jars to smash, mostly in rows, and barrels, always with room to go by. None on a stair, none by its ends. */
export function thingsOn(course: Course, round: Round, seed: number): Thing[] {
  const rng = createRng((seed * 3571 + round * 97) ^ 0x4c1);
  const { jars, barrels } = TRAY[round];
  const { points, length } = course;
  const hundred = length / 50;
  const isLevel = (s: number, far: number) => { for (let k = Math.floor((s - far) / STEP); k <= (s + far) / STEP; k++) if (!points[k] || Math.abs(points[k].drop) > 0.12) return false; return true; };
  const things: Thing[] = [];
  const isApart = (s: number, by: number) => things.every((one) => Math.abs(one.s - s) > by);
  const [from, last] = [5, length - 3];
  for (let k = 0, left = Math.round(barrels * hundred); k < 300 && left > 0; k++) {
    const s = from + 2 + rng() * (last - from - 2);
    // Seen in time: not just round a bend, nor off a spiral stair.
    if (!isLevel(s, 0.6) || !isApart(s, APART) || [0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2].some((far) => Math.abs(at(course, s - far).bend) > (far < 1.5 ? 0.35 : 0.9))) continue;
    // The room there is by them all the way past, and as she comes to them.
    const by = [-0.9, -0.6, -0.3, 0, 0.3].map((far) => at(course, s + far));
    const [l, r] = [Math.min(...by.map(({ left }) => left)), Math.min(...by.map(({ right }) => right))];
    // To one side or the other, so that no wall is safe all the way, with room to go by on the other.
    const first = rng() < 0.5 ? -1 : 1;
    const far = 0.1 + rng() * 0.4;
    const u = [first, -first].map((side) => side * Math.max(0.12, Math.min((side > 0 ? r : l) + HALF - BARRELS.half, far)))
      .find((where) => (where > 0 ? where + l : r - where) >= BARRELS.half + HALF + 0.12);
    if (u === undefined) continue;
    things.push({ kind: 'barrels', s, u });
    left--;
  }
  for (let k = 0, left = Math.round(jars * hundred); k < 300 && left > 0; k++) {
    const s = from + rng() * (last - from);
    if (!isLevel(s, 0.4) || !isApart(s, 1.5)) continue;
    const { left: l, right: r } = at(course, s);
    const u = -l * 0.8 + rng() * (l + r) * 0.8;
    const row = Math.min(left, 1 + Math.floor(rng() * 3));
    for (let i = 0; i < row; i++) if (isLevel(s + i * 0.62, 0.3) && s + i * 0.62 < last) { things.push({ kind: 'jar', s: s + i * 0.62, u }); left--; }
  }
  return things.sort((a, b) => a.s - b.s);
}

/** Seconds a course is meant to take. */
export const parFor = (course: Course, round: Round): number => Math.round(course.length / (PACE.cruise * TRAY[round].pace * 0.95) + 4);

/** `pieces` is how many there are on the shield; with `holdsLast`, the last of them she holds on to, whatever she hits. */
export function startTray(course: Course, round: Round, seed: number, pieces: number = LOOT, holdsLast = false): TrayRun {
  const things = thingsOn(course, round, seed);
  const quick = TRAY[round].pace;
  const par = parFor(course, round);
  const smashed = new Map<number, { at: number; pace: number }>();
  const struck = new Set<number>();
  const dropped: { at: number; s: number; u: number; pace: number }[] = [];
  let wound: number | undefined;
  let isOff = false;
  // A little on from the course's beginning, for the camera is behind her on it.
  let [s, u, pace, aside, charge, loot, time, hits] = [Math.min(START, course.length / 4), 0, 0, 0, 0, pieces, 0, 0];
  let isDug = false;
  /** Till then she is not hurt again. */
  let spared = 0;
  let endedAt: number | undefined;
  let result: MinigameResult | undefined;
  const happenings: Happening<TrayKind>[] = [];
  let number = 0;
  const tell = (kind: TrayKind) => {
    happenings.push({ kind, number: number++, at: time });
    if (happenings.length > MOST_KEPT) happenings.shift();
  };
  const forceNow = () => (wound === undefined ? 1 : WINDS.filter((from) => wound! >= from).length);
  const drop = () => {
    if (loot === (holdsLast ? 1 : 0)) return;
    loot--;
    dropped.push({ at: time, s, u, pace });
    tell('drops');
  };

  return {
    course, round, things, smashed, par, dropped, pieces,
    get wound() { return wound; },
    get force() { return forceNow(); },
    get isOff() { return isOff; },
    get s() { return s; },
    get u() { return u; },
    get pace() { return pace; },
    get aside() { return aside; },
    get isDug() { return isDug; },
    get charge() { return charge; },
    get loot() { return loot; },
    get endedAt() { return endedAt; },
    get time() { return time; },
    get took() { return endedAt ?? time; },
    get hits() { return hits; },
    get happenings() { return happenings; },
    get result() { return result; },

    tick(seconds, asked) {
      time += seconds;
      if (endedAt !== undefined) {
        pace = Math.max(0, pace - seconds * PACE.most);
        if (!result && time - endedAt >= PROUD) {
          result = judge({ seconds: endedAt, par, noises: 0, mistakes: pieces - loot, clean: smashed.size });
          tell('done');
        }
        return;
      }
      if (!isOff) {
        if (wound === undefined) {
          if (asked.isHeld || asked.press) { wound = 0; tell('winds'); }
          return;
        }
        if (asked.isHeld && wound < LONGEST_WIND) {
          const was = forceNow();
          wound += seconds;
          if (forceNow() > was) tell('wound up');
          return;
        }
        pace = PACE.sets[forceNow() - 1] * quick;
        wound = undefined;
        isOff = true;
        tell('goes');
        return;
      }
      const here = at(course, s, u);
      // Along: down a slope she gathers way, and on the level she comes back to a cruise.
      const cruise = PACE.cruise * quick;
      pace += here.drop * PULLS * seconds + (cruise - pace) * (1 - Math.exp(-EASES * seconds));
      const wasDug = isDug;
      isDug = asked.isHeld;
      if (isDug) {
        if (!wasDug) tell('digs');
        pace -= DIGS.costs * seconds;
        const was = charge;
        if (Math.abs(here.bend) > DIGS.bend) charge = Math.min(1, charge + seconds / DIGS.winds);
        if (was < 1 && charge >= 1) tell('charged');
      } else if (wasDug) {
        if (charge > 0.25) {
          pace += charge * DIGS.gives;
          tell('shoots');
        }
        charge = 0;
      }
      pace = Math.min(PACE.most, Math.max(PACE.least, pace));
      // Sideways: the stick, and a bend throwing her out of it.
      aside += (asked.right * (isDug ? STEERS.dug : STEERS.stick) - here.bend * pace * pace * STEERS.thrown * (isDug ? 0.6 : 1)) * seconds;
      aside *= Math.exp(-STEERS.dies * seconds);
      const before = u;
      u += aside * seconds;
      s += pace * seconds;
      const { left, right } = at(course, s);
      if (u > right || u < -left) {
        const into = Math.abs(aside);
        u = Math.min(right, Math.max(-left, u));
        // Where the room narrows, she is only shouldered in.
        if (into > KNOCK.from && Math.abs(here.bend) < SPIRAL && time >= spared && Math.abs(before - u) < STEP) {
          hits++;
          spared = time + KNOCK.spares;
          pace *= 1 - KNOCK.costs;
          tell('wall');
          drop();
        }
        aside *= -0.25;
      }
      things.forEach((thing, i) => {
        if (struck.has(i) || Math.abs(thing.s - s) > (thing.kind === 'jar' ? JAR.half : BARRELS.half) + HALF * 0.8) return;
        if (Math.abs(thing.u - u) > (thing.kind === 'jar' ? JAR.half : BARRELS.half) + HALF * 0.85) return;
        struck.add(i);
        if (thing.kind === 'jar') {
          smashed.set(i, { at: time, pace });
          pace *= JAR.keeps;
          tell('jar');
          return;
        }
        // Barrels: nearly stopped, and thrown to the side that is clear.
        hits++;
        pace = Math.max(PACE.least, pace * BARRELS.keeps);
        aside = Math.sign(u - thing.u || 1) * KNOCK.from * 1.4;
        spared = time + KNOCK.spares;
        tell('barrels');
        drop();
      });
      if (s >= course.length - 0.3) {
        s = course.length - 0.3;
        endedAt = time;
        tell('ends');
      }
    },
  };
}
