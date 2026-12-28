// The geese of a house that is out on the lake until breakfast (docs/HEIST.md, *Who is at home*): where on the water near a
// castle they swim, one behind another, and how they come home when the time is up: all of them turn at once, run up off the
// water, fly round outside the walls and go in at the gate. Plain data; the `geese` feature draws them, and the page hears them.
// Places are the drawing's: x, y up, z, in grid units.
import * as THREE from 'three';
import { createRng } from '../rng';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import { heightAt, positionOf } from '../terrain/heightfield';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { View } from '../player/walk';
import { ease, turnTo } from '../sums';
import { entrancesOf, outOfFrame } from './entrances';
import type { CastleGround } from './ground';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/** Their round on the water, and their way home from it: through the air, and down before the gate. */
export interface GeeseOut {
  readonly round: { readonly middle: Spot; readonly radius: number };
  readonly home: readonly Spot[];
  /** How far they go for each unit that they rise off the water. */
  readonly climbs: number;
  /** Where they are best seen from, for the film: across the water, with them before it and the castle behind. A yaw round the middle of their round, as a camera's is, how high over the water, and whether the castle is in sight from there. */
  readonly from: { readonly round: number; readonly high: number; readonly hasCastle: boolean };
}

export const GEESE = {
  /** How tall each is on the water, first to last: the eldest leads, and the smallest is always a little behind. */
  tall: [1.85, 1.75, 1.6, 1.5, 1.35, 1.2, 1.1, 0.95].map(metres),
  /** From one's middle to the next's, and how much more it is before the last, which now and then all but catches up. */
  apart: metres(2.8), behind: metres(3.4), drifts: metres(1),
  swims: metres(0.55),
  /** Off the water, and on foot at the gate. */
  flies: metres(13), walks: metres(2.2),
  /** In the air each is so far behind the one before. */
  inAir: metres(4),
  /** Seconds: for all of them to turn, and for the last to notice. */
  turns: 1, notices: 1.5,
  /** The doors are thrown open for the first of them so far from the gate. */
  opens: metres(24),
  /** They run along the water for so far, spring so high off it to clear its bank, and are then so far on for each unit that they rise: the most of these that clears the land. */
  runs: metres(2.5), climbs: [1.5, 1.2, 0.9, 0.7, 0.5], springs: metres(2),
} as const;

/** How much open water there is to be round them, what their round is at most, and how far off it may be from the castle's middle. */
const LEAST_WATER = 3.6;
const WIDEST = 7;
const DEEP = 0.2;
/** To be seen from everywhere is worth being so much further off. */
const SIGHT = 30;
/** They clear the land by this much as they rise. */
const CLEARS = 0.25;
const FURTHEST = 85;
/** Eyes at these heights, on the castle's side towards the lake, are to see them. */
const EYES = [4, 7, 11];
/** Their way home goes round so far outside the walls, and so far over the trees and the ground. */
const OUTSIDE = 7;
const OVER = 4;
const LOWEST = 7;

/** How far each point of a map is from the nearest that is dry or on its edge, in points: all of them at once, in two passes. */
function toShore(isWet: (i: number) => boolean, size: number): Float32Array {
  const far = new Float32Array(size * size);
  const BEFORE = [[-1, 1], [-size, 1], [-size - 1, Math.SQRT2], [-size + 1, Math.SQRT2]] as const;
  const inside: number[] = [];
  for (let row = 1; row < size - 1; row++) for (let column = 1; column < size - 1; column++) if (isWet(row * size + column)) inside.push(row * size + column);
  for (const i of inside) far[i] = Infinity;
  for (const i of inside) for (const [step, cost] of BEFORE) far[i] = Math.min(far[i], far[i + step] + cost);
  for (const i of inside.reverse()) for (const [step, cost] of BEFORE) far[i] = Math.min(far[i], far[i - step] + cost);
  return far;
}

/** How high one is that has come so far from its place on the water, on its way up to `high`, as `climbs` has it. */
function heightUp(s: number, from: number, high: number, to: number, climbs: number): number {
  const risen = ease((s - GEESE.runs) / Math.max(1, climbs * (high - from)));
  return from + (to - from) * risen + GEESE.springs * ease((s - GEESE.runs) / metres(5)) * (1 - risen);
}

/** The film's camera is so far beyond their round, and as low over the water as it may be, for the castle to be seen over the banks. It goes so far along as it looks. */
const FILMED = { beyond: 7.5, high: [2, 3, 4.5, 6], along: 0.16, down: 0.1 } as const;
const lakeEye = ({ middle, radius }: GeeseOut['round'], round: number, high: number): Spot => ({ x: middle.x - Math.sin(round) * (radius + FILMED.beyond), y: middle.y + high, z: middle.z - Math.cos(round) * (radius + FILMED.beyond) });

/** The shot of them on the lake, at a share of its time: slowly along the shore, with the castle beyond them. */
export function shotOfLake({ round, from }: Pick<GeeseOut, 'round' | 'from'>, share: number): View {
  const eye = lakeEye(round, from.round + (share - 0.5) * FILMED.along, from.high);
  const [dx, dz] = [round.middle.x - eye.x, round.middle.z - eye.z];
  return { ...eye, yaw: Math.atan2(-dx, -dz), pitch: -FILMED.down - 0.05 * (from.high - FILMED.high[0]) };
}

/** Where they are out: the open water that is best seen from the castle, and nearest. None where there is no such water. */
export function geeseOut(plan: FloorPlan, { terrain: { field, lakes, lakeOf, trees }, toPlan }: Pick<CastleGround, 'terrain' | 'toPlan'>, reach: number): GeeseOut | null {
  const { size, spacing } = field;
  const at = new THREE.Vector3();
  const toMap = toPlan.clone().invert();
  const index = (v: number) => Math.min(size - 1, Math.max(0, Math.round((v - positionOf(field, 0)) / spacing)));
  // The land with its trees on it, as somebody sees it who looks over it.
  const tops = Float32Array.from(field.heights);
  for (const { x, y, height } of trees) { const i = index(y) * size + index(x); tops[i] = Math.max(tops[i], field.heights[i] + height); }
  /** The top of whatever is at a place of the plan, up from the castle's own level. */
  const topAt = (x: number, z: number) => {
    at.set(x, 0, z).applyMatrix4(toMap);
    at.y = tops[index(-at.z) * size + index(at.x)];
    return at.applyMatrix4(toPlan).y;
  };
  const groundAt = (x: number, z: number) => {
    at.set(x, 0, z).applyMatrix4(toMap);
    at.y = heightAt(field, at.x, -at.z);
    return at.applyMatrix4(toPlan).y;
  };
  const isSeen = ({ x, y, z }: Spot, far: number) => (up: number) => {
    const share = (reach * 0.9) / far;
    const eye = { x: x * share, y: up, z: z * share };
    for (let k = 0.15; k < 1 - 3 / far; k += 1.2 / far) if (topAt(eye.x + (x - eye.x) * k, eye.z + (z - eye.z) * k) > eye.y + (y - eye.y) * k) return false;
    return true;
  };

  // The land may have been levelled over the edge of a lake since that was found: what counts is how deep it is now.
  const shore = toShore((i) => lakeOf[i] >= 0 && !lakes[lakeOf[i]].isSea && lakes[lakeOf[i]].level - field.heights[i] > DEEP, size);
  let best: { middle: Spot; radius: number; score: number } | undefined;
  for (let row = 0; row < size; row += 2) for (let column = 0; column < size; column += 2) {
    const i = row * size + column;
    const water = shore[i] * spacing;
    if (water < LEAST_WATER) continue;
    at.set(positionOf(field, column), lakes[lakeOf[i]].level, -positionOf(field, row)).applyMatrix4(toPlan);
    const middle = { x: at.x, y: at.y, z: at.z };
    const far = Math.hypot(at.x, at.z);
    const radius = Math.min(WIDEST, water - 1.2);
    // What cannot beat the best without being seen is not looked at.
    const near = radius * 2 - far;
    if (far > FURTHEST || (best && near + SIGHT <= best.score)) continue;
    const score = near + (SIGHT * EYES.filter(isSeen(middle, far)).length) / EYES.length;
    if (!best || score > best.score) best = { middle, radius, score };
  }
  if (!best) return null;

  const [gate] = entrancesOf(plan);
  /** On the line out from the gate, at so far from it. */
  const before = (v: number, up: number): Spot => { const [x, y] = outOfFrame(gate, 0, v); return { x, y: Math.max(groundAt(x, -y), 0) + up, z: -y }; };
  const { middle } = best;
  const comesIn = before(16, 0);
  const [from, to] = [Math.atan2(middle.z, middle.x), Math.atan2(comesIn.z, comesIn.x)];
  const round = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const wide = Math.max(reach + OUTSIDE, Math.hypot(comesIn.x, comesIn.z));
  const steps = Math.max(1, Math.ceil(Math.abs(round) / 0.3));
  // Outside the walls, high enough for all that is under them.
  const ring = Array.from({ length: steps + 1 }, (_, k) => {
    const angle = from + (round * k) / steps;
    const [x, z] = [Math.cos(angle) * wide, Math.sin(angle) * wide];
    return { x, y: 0, z };
  });
  const high = Math.max(LOWEST, middle.y + OVER, ...ring.map(({ x, z }) => topAt(x, z) + OVER));
  const curve = new THREE.CatmullRomCurve3([
    ...ring.map(({ x, z }) => new THREE.Vector3(x, high, z)),
    ...[before(11, 3.2), before(7, 0.9), before(5, 0.05), before(2.5, 0.05), before(-0.6, 0.05)].map(({ x, y, z }) => new THREE.Vector3(x, y, z)),
  ], false, 'centripetal');
  const home = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.8)).map(({ x, y, z }) => ({ x, y, z }));
  // From the side of the round that is nearest to the way home, where there is the least room to rise in.
  const { radius } = best;
  const over = Math.hypot(home[0].x - middle.x, home[0].z - middle.z);
  const isClear = (climb: number) => Array.from({ length: Math.ceil(over - radius) * 2 }, (_, k) => k / 2).every((s) => {
    const share = (radius + s) / over;
    return heightUp(s, middle.y, home[0].y, home[0].y, climb) > groundAt(middle.x + (home[0].x - middle.x) * share, middle.z + (home[0].z - middle.z) * share) + CLEARS || s < GEESE.runs;
  });
  const climbs = GEESE.climbs.find(isClear) ?? GEESE.climbs.at(-1)!;
  /** Whether nothing of the land stands between two places, but for so much at each end. */
  const isOpen = (a: Spot, b: Spot, ends: readonly [number, number]) => {
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    for (let s = ends[0]; s < far - ends[1]; s += 0.8) if (topAt(a.x + ((b.x - a.x) * s) / far, a.z + ((b.z - a.z) * s) / far) > a.y + ((b.y - a.y) * s) / far) return false;
    return true;
  };
  // Straight across from the castle, or as near to that as nothing is in the way.
  const across = Math.atan2(-middle.x, -middle.z);
  const views = FILMED.high.flatMap((up) => Array.from({ length: 25 }, (_, k) => across + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 12).map((way) => {
    const eye = lakeEye({ middle, radius }, way, up);
    const isFree = [0, 1, -1].every((x) => [0, 1, -1].every((z) => topAt(eye.x + x, eye.z + z) < eye.y - 0.4));
    return { round: way, high: up, isFree: isFree && isOpen(eye, middle, [0, 1]), hasCastle: isFree && isOpen(eye, { x: 0, y: 12, z: 0 }, [0, reach + 1]) };
  }));
  const { round: way, high: up, hasCastle } = views.find((one) => one.isFree && one.hasCastle) ?? views.find(({ isFree }) => isFree) ?? views[0];
  return { round: { middle, radius }, home, climbs, from: { round: way, high: up, hasCastle } };
}

/** One of them, as it is drawn. */
export interface Goose extends Spot {
  /** The way it looks, as the yaw of anybody here: 0 is along -z. */
  readonly yaw: number;
  readonly tall: number;
  /** How far its wings are spread, 0 to 1, and where they are in their beat, in radians. */
  readonly spread: number;
  readonly beat: number;
  /** How fast it goes on the water, 0 to 1 of a flight's speed; undefined off it. */
  readonly wake: number | undefined;
}

export interface Flock {
  readonly geese: readonly Goose[];
  readonly isComing: boolean;
  /** The first of them is at the gate, or has been. */
  readonly isAtGate: boolean;
  /** How many have gone in at the gate. */
  readonly in: number;
  /** Lets time pass, out on the water or on the way home, and says what is to be heard of them. */
  advance(seconds: number, isTimeUp: boolean): readonly HeardAt[];
}

const lengthOf = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const yawAlong = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export function createFlock({ round: { middle, radius }, home, climbs }: GeeseOut, seed: number): Flock {
  const { tall, apart, behind, drifts, swims, flies, walks, turns, inAir, notices, runs, opens } = GEESE;
  const rng = createRng(seed);
  const last = tall.length - 1;
  const along = [0];
  for (let k = 1; k < home.length; k++) along.push(along[k - 1] + lengthOf(home[k], home[k - 1]));
  const whole = along.at(-1)!;
  /** On the way home, at so far along it. */
  const onWay = (s: number): Spot => {
    let k = 1;
    while (k < home.length - 1 && along[k] < s) k++;
    const share = Math.min(1, Math.max(0, (s - along[k - 1]) / (along[k] - along[k - 1])));
    const [a, b] = [home[k - 1], home[k]];
    return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, z: a.z + (b.z - a.z) * share };
  };
  let time = 0;
  let calls = 6 + rng() * 10;
  /** Since the time was up, and for each where it was then, when it goes, how far it has come and how fast it is. */
  let coming: { since: number; from: Goose[]; lag: number[]; gone: number[]; speed: number[]; isLate: boolean } | undefined;

  const swimming = (i: number): Goose => {
    const back = i * apart + (i === last ? behind + drifts * Math.sin(time * 0.23) : 0);
    const angle = (time * swims - back) / radius;
    const [x, z] = [middle.x + Math.cos(angle) * radius, middle.z + Math.sin(angle) * radius];
    return { x, y: middle.y + Math.sin(time * 1.1 + i * 1.7) * metres(0.03), z, yaw: yawAlong(-Math.sin(angle), Math.cos(angle)), tall: tall[i], spread: 0, beat: 0, wake: swims / flies };
  };
  const toHome = (from: Spot) => Math.hypot(home[0].x - from.x, home[0].z - from.z);
  /** When each of them goes: whoever is nearest to the way home first, and the others so that none comes upon the one before; and the last is last. */
  function lagsOf(from: readonly Goose[]): number[] {
    const lag: number[] = [];
    let [before, then]: number[] = [0, turns];
    from.map((one, i) => ({ i, far: toHome(one) + (i === last ? Infinity : 0) })).sort((a, b) => a.far - b.far).forEach(({ i }, k) => {
      const far = toHome(from[i]);
      if (k) then = Math.max(then + 0.1, then + (before + inAir - far) / flies);
      before = far;
      lag[i] = i === last ? Math.max(then, turns + notices) : then;
    });
    return lag;
  }
  let geese: readonly Goose[] = tall.map((_, i) => swimming(i));

  /** On its own way from where it was: straight over the water to the way home, and along that. */
  const onOwn = (from: Goose, s: number): Spot => {
    const first = toHome(from);
    const place = s < first ? { x: from.x + ((home[0].x - from.x) * s) / first, y: home[0].y, z: from.z + ((home[0].z - from.z) * s) / first } : onWay(s - first);
    return { ...place, y: heightUp(s, from.y, home[0].y, place.y, climbs) };
  };

  return {
    get geese() { return geese; },
    get isComing() { return coming !== undefined; },
    get isAtGate() { return coming?.from.some((own, i) => coming!.gone[i] > toHome(own) + whole - opens) ?? false; },
    get in() { return coming ? tall.length - geese.length : 0; },
    advance(seconds, isTimeUp) {
      time += seconds;
      const say = (one: Goose, loud: number, far: number, room?: null): HeardAt => ({ name: 'honk honks', loud, pitch: 1.25 - (one.tall / tall[0]) * 0.3, at: { x: one.x, y: one.y + one.tall, z: one.z }, near: far / 7, far, ...(room === null && { room }) });
      if (!isTimeUp) {
        coming = undefined;
        geese = tall.map((_, i) => swimming(i));
        calls -= seconds;
        if (calls > 0) return [];
        // Now and then a word along the line, for whoever is outside.
        calls = 14 + rng() * 16;
        return [say(geese[Math.floor(rng() * geese.length)], 0.5, 60, null)];
      }
      const heard: HeardAt[] = [];
      if (!coming) {
        const from = tall.map((_, i) => swimming(i));
        coming = { since: 0, from, lag: lagsOf(from), gone: tall.map(() => 0), speed: tall.map(() => 0), isLate: false };
        // All at once, and no wall keeps it out: that is heard before any of them is seen.
        heard.push(say(coming.from[0], 1, 150), say(coming.from[2], 0.9, 150));
        calls = 1.1;
      }
      const { from, lag, gone, speed } = coming;
      coming.since += seconds;
      const { since } = coming;
      geese = from.flatMap((own, i) => {
        const first = toHome(own);
        const left = first + whole - gone[i];
        const isOff = since > lag[i];
        // On its feet for the last of it, and in under the gate.
        const wanted = !isOff ? 0 : left < metres(9) ? walks : flies;
        speed[i] += Math.max(-flies * 1.4 * seconds, Math.min(flies * 0.5 * seconds, wanted - speed[i]));
        gone[i] += speed[i] * seconds;
        if (gone[i] >= first + whole) return [];
        const [place, next] = [onOwn(own, gone[i]), onOwn(own, gone[i] + 0.5)];
        const turned = own.yaw + turnTo(own.yaw, yawAlong(next.x - place.x, next.z - place.z)) * ease((since - (i === last ? notices : 0)) / turns);
        const isOnWater = gone[i] < runs;
        const isOnFoot = left < metres(9);
        return [{ ...place, yaw: turned, tall: own.tall, spread: isOnFoot ? ease((left - metres(6)) / metres(3)) : ease((since - lag[i] + 0.4) / 0.5), beat: since * 15 + i * 1.3, wake: isOnWater ? Math.max(swims, speed[i]) / flies : undefined }];
      });
      // They talk all the way, and the last of them has something to say about being last.
      calls -= seconds;
      if (calls <= 0 && geese.length) {
        calls = 0.55 + rng() * 0.8;
        heard.push(say(geese[Math.floor(rng() * geese.length)], 0.8, 130));
      }
      if (!coming.isLate && since > lag[last] - 0.6) {
        coming.isLate = true;
        heard.push(say(geese.at(-1)!, 1, 130));
      }
      return heard;
    },
  };
}

/** The flock of the castle that is on the page, for its drawing and its sounds to find. */
let current: { readonly dressed: object; readonly flock: Flock } | undefined;
export const setGeeseInPlay = (dressed: object, flock: Flock | undefined): void => {
  if (flock) current = { dressed, flock };
  else if (current?.dressed === dressed) current = undefined;
};
export const geeseInPlay = (dressed: object): Flock | undefined => (current?.dressed === dressed ? current.flock : undefined);
