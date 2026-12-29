// Where a scene past the guards can be: a room with a way in and another way out, one or two guards whose rounds cross
// what lies between, and somewhere to wait out of their sight. A way past is searched for, step by step and moment by
// moment, that stays unseen even by somebody well early or late on it; where there is none, there is no scene.
// The stone and the furniture are asked for all of it, through the level, so that what hides somebody here hides them in play.
import { isRoom, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { ALL_LIT, lightBefore, sightOf, turnBetween, yawTowards, type HowLit } from '../../guards/senses';
import { fits } from '../../play/body';
import type { Level } from '../../player/level';
import { WALK_SPEED } from '../../player/measures';
import { createRng, type Rng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { measuredFact } from '../roomFacts';
import { EVADE, tuningOf, WATCHING } from './measures';
import { lengthOf, lookOf, poseAt, type GuardRound, type Spot } from './round';
import { isClearIn } from './sight';

/** A way through a room: the room, and the middles of the doorways in and out of it, in plan. */
export interface Through { readonly room: string; readonly from: Point; readonly to: Point; /** For a way that goes no further than something to be taken there: `to` is where one stands for it. */ readonly prize?: Prize }
/** Something to be taken, by name, that a guard is by: the scene is over once it is within reach. */
export interface Prize extends Spot { readonly words: string; readonly reach: number }

export interface Watch {
  readonly round: Round;
  readonly seed: number;
  readonly room: string;
  readonly guards: readonly GuardRound[];
  /** How long a round of theirs takes: all of theirs take the same. */
  readonly period: number;
  /** Where it begins, never seen from any part of a round, and the way out it is for. */
  readonly start: Spot;
  readonly exit: Spot;
  /** The level way out through it, of length 1: it is over once they are through, and not before. */
  readonly out: { readonly x: number; readonly z: number };
  /** Every place to wait that no guard ever sees, from which there is a way past: `start` is the first. */
  readonly hides: readonly Spot[];
  /** How far into their rounds the guards are as it opens. */
  readonly begins: number;
  /** Where the way out is looked at from as it opens, at the height of the eye, and the way that looks: with a guard in the picture too, wherever there is a place for that; or else first the way that looks at him, `from`, to turn from there. */
  readonly glance: Spot & { readonly yaw: number; readonly hasGuard?: boolean; readonly from?: number };
  /** Places in it, a metre or so apart: further than the leash from all of them is out of it. */
  readonly places: readonly Spot[];
  /** A way past, begun as the scene opens: where to be, and when. */
  readonly way: readonly (Spot & { readonly at: number })[];
  /** The shortest walk to the way out, with no thought of the guards: whoever takes it as the scene opens is seen. */
  readonly straight: readonly Spot[];
  /** Seconds a way past takes, whenever it is begun, on the whole; and seconds for the same walk with nobody there. */
  readonly takes: number;
  readonly walk: number;
  /** It is on the steps up to a landing and on from it (`landing.ts`): its places are at many heights. */
  readonly isOnStair?: true;
  /** One who is there for his dinner: he waits for it, or has it, and then hears nobody walk or run for his own noise. */
  readonly dinner?: 'hungry' | 'fed';
  /** One who looks after a fountain: it runs, or it is dry, and then he has no ear for anything else. */
  readonly fountain?: 'running' | 'dry';
  /** One of them has a sleeping draught in his cup, and stands at this end of his round until he is thirsty: then he drinks it, and drops (src/heist/draught.ts). */
  readonly cup?: { readonly by: number; readonly post: 0 | 1; /** Where he is seen from as he does, close by, if there is such a place. */ readonly eye?: Spot };
  /** What it is for, where that is not the way out. */
  readonly prize?: Prize;
}
/** Whether he has his mind on something, and his back to whoever comes by. */
export const isTurned = ({ dinner, fountain }: Pick<Watch, 'dinner' | 'fountain'>): boolean => dinner === 'fed' || fountain === 'dry';

/** The level way from one place to another, of length 1. */
function towards(a: Spot, b: Spot): { x: number; z: number } {
  const far = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (b.x - a.x) / far, z: (b.z - a.z) / far };
}

/** How far apart the places looked at are, and the furthest two that are next to each other. */
const APART = metres(1);
const NEXT = APART * 1.5;
/** Seconds between the moments looked at, about. */
const MOMENT = 0.36;
/** So far outside the room is looked at, for ways to wait in and the ways in and out. */
const AROUND = metres(5);
/** Below this is what one is worth that is no trouble to pass. */
const EASY = -100;
/** Guards walk lines between these lengths. */
const LINES = [metres(5), metres(16)] as const;
/** Nobody waits nearer to a guard's line than this. */
const ARMS_LENGTH = metres(1.4);
/** The start is so near to the way in. */
const NEAR_IN = metres(4);
/** So many rounds are tried in a room, and out of so many that will do the best is taken. */
const TRIES = 60;
const ENOUGH = 3;
/** By something to be taken more are looked at, for the walk to it is short and few rounds watch it well. */
const ENOUGH_BY_PRIZE = 8;
/** Somebody is noticed once a guard is so sure of them, on a walk reckoned a step at a time: rather more than it takes. */
const NOTICED = tuningOf(1).suspicious * 1.4;
/** So much is asked of the stone between two stops: under a millisecond of a computer's. */
const ASKS = 100;
/** Of the moments to walk straight through at, at least this share are noticed: else there is little to get past. */
const WATCHED = 0.35;
/** By something to be taken it is rather more, for the walk to it is short: at 0.35 he was seen to notice one walk in eight, and at 0.4 three or more. */
const WATCHED_BY_PRIZE = 0.38;
/** Of a round, some guard is in sight from the start for this share at least, to be learnt. */
const SHOWN = 0.5;
/** On a stair it is less, for there one waits under his feet, and it is his coming back that is learnt. */
const SHOWN_ON_STAIR = 0.3;
/** Nobody waits longer than this for a way past, on the whole. */
const LONGEST_WAIT = 22;

/**
 * The first look has the way out and a guard in one picture: no further apart than `spread` in radians, nor nearer than
 * `apart`, him between `near` and `far` off, and the light so far before him inside the picture's edge. Where there is no such place, it looks at him and then turns to the
 * door, no further than `turns`.
 */
const BOTH = { turns: 2.4, spread: 1.25, apart: 0.2, near: metres(2), far: metres(11), light: metres(1.6), edge: 0.8, wide: metres(0.3), open: metres(1.8) } as const;
/** The found way goes on so far past the middle of the doorway. */
const THROUGH = metres(0.7);

/** The rooms it suits. */
const KINDS: ReadonlySet<Room['kind']> = new Set(['corridor', 'greatHall', 'courtyard', 'gateHall', 'chamber', 'destinationRoom']);

export interface Ground {
  readonly spots: readonly Spot[];
  readonly next: readonly (readonly { to: number; far: number }[])[];
  readonly inside: readonly boolean[];
  /**
   * Whether anything stands between the eyes of a guard at one of the places and somebody at another, asked once for all the
   * rounds that are tried there: their chest, and their own eyes. By place: 0 not asked yet, 1 clear, 2 not.
   */
  readonly toChest: Map<number, Uint8Array>;
  readonly toEyes: Map<number, Uint8Array>;
}

/** The places to stand in and just round a room, on one level, joined where a body can walk straight between them. */
function* groundOf(storeys: Storeys, level: Level, room: Room, ways: readonly Point[]): Generator<void, Ground> {
  const cells = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const floor = (room.floor - 1) * 2 - storeys.dropOf(room);
  const [xs, ys] = [cells.map(([x]) => x), cells.map(([, y]) => y)];
  const spots: Spot[] = [];
  const inside: boolean[] = [];
  const roomAt = (x: number, y: number) => {
    const here = storeys.at(room.floor, storeys.cellAt(x, y));
    return isRoom(here) ? here : undefined;
  };
  const add = (x: number, y: number) => {
    if (!roomAt(x, y)) return;
    const height = level.surfaceBelow(x, -y, floor + metres(0.35), floor - metres(0.35));
    if (height === undefined || !fits(level, { x, y: height, z: -y })) return;
    spots.push({ x, y: height, z: -y });
    inside.push(roomAt(x, y) === room);
  };
  for (const [x, y] of ways) add(x, y);
  for (let i = Math.floor((Math.min(...xs) - AROUND) / APART); i <= (Math.max(...xs) + AROUND) / APART; i++) {
    yield;
    for (let j = Math.floor((Math.min(...ys) - AROUND) / APART); j <= (Math.max(...ys) + AROUND) / APART; j++) {
      const [x, y] = [i * APART, j * APART];
      if (cells.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < AROUND)) add(x, y);
    }
  }
  const next: { to: number; far: number }[][] = spots.map(() => []);
  for (let a = 0; a < spots.length; a++) {
    yield;
    for (let b = a + 1; b < spots.length; b++) {
      const far = Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z);
      if (far > NEXT || !isWalkable(level, spots[a], spots[b])) continue;
      next[a].push({ to: b, far });
      next[b].push({ to: a, far });
    }
  }
  return { spots, next, inside, toChest: new Map(), toEyes: new Map() };
}

/** The way out of a room by a doorway of it: towards what lies round the doorway and is not the room. */
function outOf(storeys: Storeys, room: Room, [x, y]: Point): Watch['out'] {
  const own = new Set(room.cells);
  let [dx, dy] = [0, 0];
  for (let k = 0; k < 24; k++) {
    const [cos, sin] = [Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)];
    const there = storeys.cellAt(x + cos * metres(0.8), y + sin * metres(0.8));
    if (there !== undefined && own.has(there)) [dx, dy] = [dx - cos, dy - sin];
  }
  const size = Math.hypot(dx, dy) || 1;
  return { x: dx / size, z: -dy / size };
}

/** Whether a body fits all along a straight line. */
function isWalkable(level: Level, a: Spot, b: Spot): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / metres(0.25));
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const at = { x: a.x + (b.x - a.x) * t, y: Math.max(a.y, b.y), z: a.z + (b.z - a.z) * t };
    if (!fits(level, at)) return false;
  }
  return true;
}

/** How far each place is from one of them, by walking. */
function awayFrom({ spots, next }: Ground, from: number): number[] {
  const far = spots.map(() => Infinity);
  const isDone = spots.map(() => false);
  far[from] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < far.length; i++) if (!isDone[i] && far[i] < Infinity && (at < 0 || far[i] < far[at])) at = i;
    if (at < 0) return far;
    isDone[at] = true;
    for (const { to, far: step } of next[at]) far[to] = Math.min(far[to], far[at] + step);
  }
}

/** Somewhere a guard can walk up and down, in the room and across the way through it, and how he stands at its ends. */
function roundIn(ground: Ground, level: Level, round: Round, onWay: readonly number[], rng: Rng): GuardRound | undefined {
  const { pace, stands } = WATCHING[round];
  const { spots, inside } = ground;
  const pick = () => Math.floor(rng() * spots.length);
  const [a, b] = [pick(), pick()];
  if (!inside[a] || !inside[b]) return undefined;
  const [p, q] = [spots[a], spots[b]];
  const length = Math.hypot(p.x - q.x, p.z - q.z);
  if (length < LINES[0] || length > LINES[1] || Math.abs(p.y - q.y) > 0.02 || !isWalkable(level, p, q)) return undefined;
  // He keeps to where the way through goes, more or less.
  if (!onWay.some((i) => offLine(spots[i], p, q) < metres(1.5))) return undefined;
  const post = (at: Spot, other: Spot) => {
    // On past the end of his line, or to one side: never back the way he will go next, for it is his back that lets them by.
    const side = [0, 0, Math.PI / 2, -Math.PI / 2][Math.floor(rng() * 4)];
    return { ...at, yaw: yawTowards(other, at) + side, stands: stands[0] + rng() * (stands[1] - stands[0]) };
  };
  return { posts: [post(p, q), post(q, p)], pace };
}

/** The middle of what the guards walk. */
export function middleOf(guards: readonly GuardRound[]): Spot {
  const posts = guards.flatMap((one) => one.posts);
  const mean = (of: (post: Spot) => number) => posts.reduce((sum, post) => sum + of(post), 0) / posts.length;
  return { x: mean(({ x }) => x), y: mean(({ y }) => y), z: mean(({ z }) => z) };
}

/** The square of how far two places are apart on the level: asked too often for the root of it. */
const farSquared = (a: Spot, b: Spot): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** How far a place is from the line between two others. */
export function offLine({ x, z }: Spot, p: Spot, q: Spot): number {
  const [dx, dz] = [q.x - p.x, q.z - p.z];
  const t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - p.x - dx * t, z - p.z - dz * t);
}

/** Two rounds made to take the same time, by standing longer on the shorter. */
function together(rounds: readonly GuardRound[]): GuardRound[] | undefined {
  const longest = Math.max(...rounds.map(lengthOf));
  const evened = rounds.map((one): GuardRound => {
    const more = (longest - lengthOf(one)) / 2;
    return { ...one, posts: [{ ...one.posts[0], stands: one.posts[0].stands + more }, { ...one.posts[1], stands: one.posts[1].stands + more }] };
  });
  return evened.every(({ posts }) => posts.every(({ stands }) => stands < 9)) ? evened : undefined;
}

/**
 * Looks for a scene in the room that a way goes through, by the light there is while everything burns, stopping every few
 * milliseconds for a page that has pictures to draw meanwhile. With `asked`, for one guard whose round is one of those, who
 * has something to do there; else his round is any that crosses the way.
 */
export function* findWatch(storeys: Storeys, level: Level, round: Round, seed: number, { room: id, from, to, prize }: Through, howLit: HowLit = ALL_LIT, asked?: readonly GuardRound[]): Generator<void, Watch | undefined> {
  const room = storeys.plan.rooms.find((one) => one.id === id);
  // One that is asked for by its guard's own round is in whatever room he is in.
  if (!level.cast || !room || !asked && !KINDS.has(room.kind)) return undefined;
  // The same whatever the round is and however hard.
  const ground = yield* measuredFact(storeys, level, id, `past the guards ${from} ${to}`, () => groundOf(storeys, level, room, [from, to]));
  const { spots } = ground;
  const nearest = ([x, y]: Point) => spots.reduce((best, spot, i) => (Math.hypot(spot.x - x, spot.z + y) < Math.hypot(spots[best].x - x, spots[best].z + y) ? i : best), 0);
  if (spots.length < 12) return undefined;
  const [entry, exit] = [nearest(from), nearest(to)];
  for (const [i, [x, y]] of [[entry, from], [exit, to]] as const) if (Math.hypot(spots[i].x - x, spots[i].z + y) > metres(0.8)) return undefined;
  const out = prize ? towards(spots[exit], prize) : outOf(storeys, room, to);
  yield;
  return yield* watchOn(level, round, seed, id, { ground, entry, exit, out, ...(prize && { prize }) }, howLit, asked);
}

/** Where a scene is looked for: places joined to each other, the way in and out among them, and the level way that the way out goes on by. */
export interface Setting { readonly ground: Ground; readonly entry: number; readonly exit: number; readonly out: Watch['out']; /** On a stair nobody looks at the way out from a room's length off: it is looked at from where one begins. */ readonly isOnStair?: true; readonly prize?: Prize }

/** The same in places that are found already, as on the steps to a landing and from it (`landing.ts`). */
export function* watchOn(level: Level, round: Round, seed: number, id: string, { ground, entry, exit, out, isOnStair, prize }: Setting, howLit: HowLit, asked?: readonly GuardRound[]): Generator<void, Watch | undefined> {
  const { spots, next, inside } = ground;
  const own = WATCHING[round];
  const rng = createRng((seed * 6113 + round * 7919) ^ 0x6a4d);
  const [fromIn, toOut] = [awayFrom(ground, entry), awayFrom(ground, exit)];
  const straight = fromIn[exit];
  if (straight === Infinity || straight < metres(5)) return undefined;
  const onWay = spots.flatMap((_, i) => (fromIn[i] + toOut[i] < straight + 0.01 ? [i] : []));

  /** What stands between a place where a guard may be and any other, asked once. */
  const isClear = isClearIn(level);
  const found: { watch: Watch; worth: number }[] = [];
  for (const one of asked ?? []) {
    if (found.filter(({ worth }) => worth > EASY).length >= (prize ? ENOUGH_BY_PRIZE : ENOUGH)) break;
    yield;
    const [p, q] = one.posts;
    if (![p, q].every((post) => fits(level, post)) || !isWalkable(level, p, q)) continue;
    const watch = yield* wayPast({ round, seed, room: id, guards: [one] });
    if (watch) found.push(watch);
  }
  for (let tried = 0; !asked && tried < TRIES && found.length < ENOUGH; tried++) {
    yield;
    const some: GuardRound[] = [];
    for (let i = 0; i < 24 && some.length < own.guards; i++) {
      const one = roundIn(ground, level, round, onWay, rng);
      if (one && some.every((other) => apart(one, other))) some.push(one);
    }
    if (some.length < own.guards) continue;
    const guards = together(some);
    if (!guards) continue;
    const watch = yield* wayPast({ round, seed, room: id, guards });
    if (watch) found.push(watch);
  }
  return found.sort((a, b) => b.worth - a.worth)[0]?.watch;

  /** Whether the camera has room behind somebody at a place who looks at another. */
  function hasRoom(at: Spot, to: Spot): boolean {
    const [dx, dz] = [at.x - to.x, at.z - to.z];
    const far = Math.hypot(dx, dz) || 1;
    const eye = { x: at.x, y: at.y + metres(1.6), z: at.z };
    return isClear(eye, { x: at.x + (dx / far) * metres(1.8), y: eye.y + metres(0.3), z: at.z + (dz / far) * metres(1.8) });
  }

  function* wayPast(its: Pick<Watch, 'round' | 'seed' | 'room' | 'guards'>): Generator<void, { watch: Watch; worth: number } | undefined> {
    const { guards } = its;
    const period = lengthOf(guards[0]);
    const moments = Math.round(period / MOMENT);
    const tuning = tuningOf(round);
    // A little more than he sees, for the way found has to do for somebody who is not quite on it.
    const wider = { ...tuning, sightRange: tuning.sightRange + metres(0.5), sightHalfAngle: tuning.sightHalfAngle + 0.1 };
    // Never at the way in or out in the first place: he would walk into whoever stood there.
    const isOff = (i: number) => guards.every(({ posts: [p, q] }) => offLine(spots[i], p, q) > ARMS_LENGTH);
    const starts = spots.flatMap((_, i) => (fromIn[i] < NEAR_IN && toOut[i] >= straight - metres(1) && isOff(i) ? [i] : [])).sort((a, b) => fromIn[a] - fromIn[b]);
    if (!starts.length || !isOff(exit)) return undefined;
    // Each thing about a place and a moment is asked of the stone only once it is wanted, and most rounds are given up for
    // what is asked first.
    const lookers = guards.map((guard) => Array.from({ length: moments }, (_, m) => {
      const pose = poseAt(guard, (m / moments) * period);
      // Standing at an end of his line, he is at one of the places, and sees past the same things in every round.
      const at = guard.posts.find(({ x, y, z }) => x === pose.x && y === pose.y && z === pose.z);
      const known = at ? spots.findIndex(({ x, y, z }) => x === at.x && y === at.y && z === at.z) : -1;
      return { x: pose.x, y: pose.y, z: pose.z, yaw: lookOf(pose), known, light: -1 };
    }));
    /** How much has been asked of the stone since the last stop. */
    let asks = 0;
    /** Whether a guard's eyes have a clear way to so high over a place. */
    const isOpen = (looker: (typeof lookers)[number][number], i: number, up: number, kept: Ground['toChest']): boolean => {
      const ask = () => { asks++; return isClear({ x: looker.x, y: looker.y + tuning.eyeHeight, z: looker.z }, { x: spots[i].x, y: spots[i].y + up, z: spots[i].z }); };
      if (looker.known < 0) return ask();
      let own = kept.get(looker.known);
      if (!own) kept.set(looker.known, (own = new Uint8Array(spots.length)));
      if (!own[i]) own[i] = ask() ? 1 : 2;
      return own[i] === 1;
    };
    /** How plainly a place is seen at a moment, from 0 to 1: -1 is not asked yet. */
    const plain = new Float32Array(spots.length * moments).fill(-1);
    const plainAt = (i: number, m: number): number => {
      const key = i * moments + m;
      if (plain[key] >= 0) return plain[key];
      let most = 0;
      for (const own of lookers) {
        const looker = own[m];
        if (farSquared(spots[i], looker) > wider.sightRange ** 2) continue;
        // Out of what he sees in full light, or behind something, the light makes no difference.
        const isInView = () => isOpen(looker, i, tuning.chestHeight, ground.toChest);
        if (looker.light < 0 && sightOf(looker, spots[i], 1, isInView, wider) === 0) continue;
        if (looker.light < 0) {
          looker.light = lightBefore(looker, howLit, isClear, tuning);
          asks += 8;
        }
        most = Math.max(most, sightOf(looker, spots[i], looker.light, isInView, wider));
      }
      return (plain[key] = most);
    };
    /** Whether he sees or hears somebody there: 0 is not asked yet, 1 so, 2 not. */
    const seen = new Uint8Array(spots.length * moments);
    const heard = (tuning.hearWalking * 1.1) ** 2;
    const isSeen = (i: number, m: number): boolean => {
      const key = i * moments + m;
      if (!seen[key]) seen[key] = lookers.some((own) => farSquared(spots[i], own[m]) < heard) || plainAt(i, m) > 0 ? 1 : 2;
      return seen[key] === 1;
    };
    const isHiddenAt = spots.map((): boolean | undefined => undefined);
    const isHidden = (i: number): boolean => {
      const known = isHiddenAt[i];
      if (known !== undefined) return known;
      let is = isOff(i);
      for (let m = 0; m < moments && is; m++) is = !isSeen(i, m);
      return (isHiddenAt[i] = is);
    };
    // Where it begins: the one that sees most of the rounds, with room for the camera behind whoever looks at them.
    const middle = middleOf(guards);
    let start: number | undefined;
    let [best, most] = [-1, 0];
    for (const i of starts) {
      if (asks > ASKS) { asks = 0; yield; }
      if (!isHidden(i)) continue;
      /** At how many moments some guard is in sight from it. */
      let shown = 0;
      const room = hasRoom(spots[i], middle) ? 0.25 : 0;
      // Given up as soon as it cannot be the best any more.
      for (let m = 0; m < moments && (shown + moments - m) / moments + room > best; m++) if (lookers.some((own) => isOpen(own[m], i, tuning.eyeHeight, ground.toEyes))) shown++;
      const worth = shown / moments + room;
      if (worth > best) [start, best, most] = [i, worth, shown];
    }
    if (start === undefined || most < (isOnStair ? SHOWN_ON_STAIR : SHOWN) * moments) return undefined;

    const beat = period / moments;
    // Unseen for a margin before and after each moment.
    const early = Math.ceil((own.margin / period) * moments);
    /** 0 is not asked yet, 1 safe, 2 not. */
    const safe = new Uint8Array(spots.length * moments);
    const isSafe = (i: number, m: number): boolean => {
      const key = i * moments + m;
      if (!safe[key]) {
        safe[key] = 1;
        for (let k = -early; k <= early && safe[key] === 1; k++) if (isSeen(i, (m + k + 2 * moments) % moments)) safe[key] = 2;
      }
      return safe[key] === 1;
    };
    // With no moment to go out at, there is no way past.
    if (!Array.from({ length: moments }, (_, m) => m).some((m) => isSafe(exit, m))) return undefined;

    // Straight through, from any moment: mostly seen, or there is nothing to get past.
    const isCaught = Array<boolean>(moments).fill(false);
    const direct: number[] = [start];
    while (direct.at(-1) !== exit) {
      const at = direct.at(-1)!;
      direct.push(next[at].reduce((best, { to, far }) => (toOut[to] + far < toOut[best.to] + best.far ? { to, far } : best)).to);
      if (direct.length > spots.length) return undefined;
    }
    for (let m = 0; m < moments; m++) {
      if (asks > ASKS) { asks = 0; yield; }
      let [when, sure] = [m, 0];
      for (let k = 1; k < direct.length; k++) {
        // It is over once what they came for is within reach.
        if (prize && Math.hypot(spots[direct[k - 1]].x - prize.x, spots[direct[k - 1]].z - prize.z) <= prize.reach) break;
        const far = Math.hypot(spots[direct[k]].x - spots[direct[k - 1]].x, spots[direct[k]].z - spots[direct[k - 1]].z);
        const takes = far / WALK_SPEED;
        when += takes / beat;
        sure += plainAt(direct[k], Math.round(when) % moments) * own.notices * takes;
      }
      isCaught[m] = sure > NOTICED;
    }
    // One whose rounds are asked for has a story, and is there for that where there is none better: whoever looks where they go is past him.
    const isEasy = isCaught.filter(Boolean).length < (prize ? WATCHED_BY_PRIZE : WATCHED) * moments;
    if (isEasy && (!asked || isOnStair)) return undefined;

    const steps = next.map((list) => list.map(({ to, far }) => ({ to, takes: Math.max(1, Math.ceil(far / (WALK_SPEED * EVADE.strolls * beat) - 0.02)) })));
    /** Whether a step between two places is unseen all along: at the first for its first half, and at the other from there on. */
    const isUnseen = (a: number, b: number, when: number, takes: number) => {
      for (let k = 0; k <= takes; k++) {
        const m = (when + k) % moments;
        if (k <= takes / 2 && !isSafe(a, m) || k >= takes / 2 && !isSafe(b, m)) return false;
      }
      return true;
    };
    yield;
    // From the way out, backwards: how many moments it takes from each place at each moment, waiting where that helps.
    /** By place and moment, as `at` has them. */
    const left = new Float64Array(spots.length * moments).fill(Infinity);
    const at = (i: number, m: number) => i * moments + m;
    const back = steps.map((_, i) => [{ from: i, takes: 1 }]);
    steps.forEach((list, a) => { for (const { to, takes } of list) back[to].push({ from: a, takes }); });
    /** What is come to after so many moments, and how much of it there is still to look at. */
    const later: number[][] = [[]];
    for (let m = 0; m < moments; m++) if (isSafe(exit, m)) {
      left[at(exit, m)] = 0;
      later[0].push(at(exit, m));
    }
    let waiting = later[0].length;
    for (let far = 0; waiting > 0 && far <= 4000; far++) {
      const now = later[far];
      if (!now) continue;
      waiting -= now.length;
      delete later[far];
      for (const own of now) {
        if (left[own] !== far) continue;
        const i = Math.floor(own / moments);
        const m = own - i * moments;
        asks += back[i].length / 8;
        if (asks > ASKS) { asks = 0; yield; }
        for (const { from: a, takes } of back[i]) {
          const when = (m - takes + 2 * moments) % moments;
          if (left[at(a, when)] <= far + takes || !isUnseen(a, i, when, takes)) continue;
          left[at(a, when)] = far + takes;
          (later[far + takes] ??= []).push(at(a, when));
          waiting++;
        }
      }
    }
    const fromStart = left.subarray(at(start, 0), at(start, moments));
    if (fromStart.includes(Infinity)) return undefined;
    const takes = (fromStart.reduce((sum, one) => sum + one, 0) / moments) * beat;
    const walk = toOut[start] / WALK_SPEED;
    if (takes - walk > LONGEST_WAIT) return undefined;

    const hides = spots.flatMap((_, i) => (i !== start && isHidden(i) && left[at(i, 0)] < Infinity ? [i] : []));
    // It opens at a moment from which whoever walks straight on is seen, now or a little later: there is always something to
    // wait for. And with no guard before the way out while it is looked at.
    const door = { x: spots[exit].x, y: spots[exit].y + metres(1.3), z: spots[exit].z };
    const views = spots.flatMap((spot, i) => {
      const [dx, dz] = [door.x - spot.x, door.z - spot.z];
      const far = Math.hypot(dx, dz);
      const facing = (dx * out.x + dz * out.z) / (far || 1);
      const eye = { x: spot.x, y: spot.y + metres(1.9), z: spot.z };
      return far > metres(3) && far < metres(14) && facing > 0.3 && isClear(eye, door) ? [{ eye, isIn: inside[i], isPlain: inside[i] && far < metres(9) && facing > 0.6, worth: facing - Math.abs(far - metres(5.5)) / metres(8) }] : [];
    }).sort((a, b) => b.worth - a.worth);
    const [looks, waits] = [EVADE.looksFor, EVADE.mustWait].map((seconds) => Math.round(seconds / beat));
    /** The way a look goes that has the door and one of the guards well in the picture all the while, with his light before him; if it can. */
    const lookAtBoth = (eye: Spot, m: number, isTurning: boolean): Pick<Watch['glance'], 'yaw' | 'from'> | undefined => {
      const toDoor = yawTowards(eye, door);
      for (const guard of guards) {
        const poses = (isTurning ? [0, 0.15, 0.3, 0.45, 0.6] : [0, 0.25, 0.5, 0.75, 1]).map((k) => poseAt(guard, m * beat + k * EVADE.looksFor));
        const sides = poses.map((at) => turnBetween(toDoor, yawTowards(eye, at)));
        const [low, high] = [Math.min(0, ...sides), Math.max(0, ...sides)];
        if (isTurning ? high - low < BOTH.apart || high - low > BOTH.turns : high - low > BOTH.spread || high - low < BOTH.apart) continue;
        const yaw = isTurning ? toDoor + sides[2] : toDoor + (low + high) / 2;
        const isShown = poses.every((at) => {
          const far = Math.hypot(at.x - eye.x, at.z - eye.z);
          if (far < BOTH.near || far > BOTH.far) return false;
          // All of him, and not a sleeve past a corner.
          const [ax, az] = [((at.z - eye.z) / far) * BOTH.wide, (-(at.x - eye.x) / far) * BOTH.wide];
          if (![-1, 0, 1].every((side) => [0.5, 1.7].every((up) => isClear(eye, { x: at.x + ax * side, y: at.y + metres(up), z: at.z + az * side })))) return false;
          if (isTurning) return true;
          const looks = lookOf(at);
          const light = { x: at.x - Math.sin(looks) * BOTH.light, y: at.y + metres(0.1), z: at.z - Math.cos(looks) * BOTH.light };
          return Math.abs(turnBetween(yaw, yawTowards(eye, light))) < BOTH.edge && isClear(eye, light);
        });
        // Round to the way out it never looks at a wall right before it.
        const isOpen = !isTurning || [0.25, 0.5, 0.75].every((k) => { const way = yaw + turnBetween(yaw, toDoor) * k; return isClear(eye, { x: eye.x - Math.sin(way) * BOTH.open, y: eye.y, z: eye.z - Math.cos(way) * BOTH.open }); });
        if (isShown && isOpen) return isTurning ? { yaw: toDoor, from: yaw } : { yaw };
      }
      return undefined;
    };
    interface Opens { m: number; glance: Watch['glance'] }
    let opens: Opens | undefined;
    let alone: Opens | undefined;
    let soonest = Infinity;
    for (const isTurning of [false, true]) for (let m = 0; m < moments && !opens; m++) {
      if (!isEasy && Array.from({ length: (isOnStair ? 2 : waits) + 1 }, (_, k) => isCaught[(m + looks + k) % moments]).includes(false)) continue;
      // For a look that is chosen for what it shows, a moment more to either side as well.
      const isSure = isEasy || isCaught[(m + looks - 1 + moments) % moments] && isCaught[(m + looks + waits + 1) % moments];
      const about = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => guards.map((guard) => poseAt(guard, m * beat + k * EVADE.looksFor)));
      if (isOnStair) {
        // From where one begins, up at his landing, for there is only one way on from it: as nearly as he comes in to it as there is a moment. Then there is less to wait for at first, and more to see.
        const eye = { x: spots[start].x, y: spots[start].y + metres(1.9), z: spots[start].z };
        const [landing] = guards[0].posts;
        const last = about.at(-1)!;
        const hasGuard = isClear(eye, { x: last.x, y: last.y + tuning.eyeHeight, z: last.z });
        /** How long from the end of the look until he is there: the moment nearest to that. */
        const isThere = (pose: { x: number; z: number }) => Math.hypot(pose.x - landing.x, pose.z - landing.z) < metres(0.3);
        let until = 0;
        while (until < moments && !isThere(poseAt(guards[0], ((m + looks + until) % moments) * beat))) until++;
        if (until < soonest) [soonest, alone] = [until, { m, glance: { ...eye, yaw: yawTowards(eye, landing), ...(hasGuard && { hasGuard }) } }];
        continue;
      }
      for (const { eye, isIn, isPlain } of views) {
        // From a doorway into it only to turn from him to the way out.
        if (!isIn && !isTurning) continue;
        if (!about.every((at) => offLine(at, eye, door) > metres(0.6))) continue;
        if (isPlain) alone ??= { m, glance: { ...eye, yaw: yawTowards(eye, door) } };
        const look = isSure ? lookAtBoth(eye, m, isTurning) : undefined;
        if (!look) continue;
        opens = { m, glance: { ...eye, ...look, hasGuard: true } };
        break;
      }
    }
    opens ??= alone;
    if (!opens) return undefined;

    // The way itself, from the moment it opens: waiting still, for as long as that is no slower, rather than shuffling about.
    const way = [{ ...spots[start], at: 0 }];
    for (let [here, m, time] = [start, opens.m, 0]; here !== exit;) {
      const best = [{ to: here, takes: 1 }, ...steps[here]].find(({ to, takes: k }) => left[at(to, (m + k) % moments)] === left[at(here, m)] - k && isUnseen(here, to, m, k));
      if (!best) return undefined;
      m = (m + best.takes) % moments;
      time += best.takes;
      here = best.to;
      way.push({ ...spots[here], at: time * beat });
    }
    // And on through the doorway.
    if (!prize) way.push({ x: spots[exit].x + out.x * THROUGH, y: spots[exit].y, z: spots[exit].z + out.z * THROUGH, at: way.at(-1)!.at + THROUGH / (WALK_SPEED * EVADE.strolls) });
    // One is the better for places to wait on the way, and for a way that is not all waiting.
    const onTheWay = hides.filter((i) => inside[i] && fromIn[i] > metres(2)).length;
    return {
      watch: {
        ...its, ...(isOnStair && { isOnStair }), period, start: spots[start], exit: spots[exit], out, hides: [spots[start], ...hides.map((i) => spots[i])], glance: opens.glance, begins: opens.m * beat,
        places: spots.filter((_, i) => fromIn[i] < Infinity), way, straight: direct.map((i) => spots[i]), takes, walk, ...(prize && { prize }),
      },
      // By something to be taken, the one that watches the way to it most.
      worth: Math.min(6, onTheWay) - Math.abs(takes - walk - 7) / 4 + (prize ? (8 * isCaught.filter(Boolean).length) / moments : 0) + (isEasy ? 2 * EASY : 0),
    };
  }
}

/** Whether two guards keep out of each other's way: their lines never come near. */
const apart = (one: GuardRound, other: GuardRound) => [...one.posts.map((p) => offLine(p, ...other.posts)), ...other.posts.map((p) => offLine(p, ...one.posts))].every((far) => far > metres(1.6)) && !crosses(one, other);
function crosses({ posts: [a, b] }: GuardRound, { posts: [c, d] }: GuardRound): boolean {
  const side = (p: Spot, q: Spot, r: Spot) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}

/** For a scene by itself, with no heist to say which way goes where: every way through a room from one doorway of it to another, the furthest apart first. */
function throughRooms(storeys: Storeys, inRoom: string | undefined, rng: Rng): Through[] {
  const { rooms, openings } = storeys.plan;
  return rooms.filter((room) => KINDS.has(room.kind) && room.cells.length >= 4 && (inRoom === undefined || room.id === inRoom)).flatMap((room) => {
    const own = new Set(room.cells);
    const doors = openings.filter(({ floor, between }) => floor === room.floor && between.filter((cell) => own.has(cell)).length === 1)
      .map(({ edge: [a, b] }): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    const pairs = doors.flatMap((from, i) => doors.flatMap((to, j) => (i === j ? [] : [{ from, to, far: Math.hypot(from[0] - to[0], from[1] - to[1]) }])));
    const best = pairs.sort((a, b) => b.far - a.far)[Math.floor(rng() * 2)];
    return best && best.far > metres(5) ? [{ room: room.id, from: best.from, to: best.to, order: rng() }] : [];
  }).sort((a, b) => a.order - b.order);
}

/** The scene that a castle has for a round and a seed, if it has a room for one: in that room, if one is named. The same castle, round and seed always give the same. */
export function watchIn(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string, howLit?: HowLit): Watch | undefined {
  const rng = createRng((seed * 4093 + round * 7919) ^ 0x19d3);
  for (const through of throughRooms(storeys, inRoom, rng)) {
    const looking = findWatch(storeys, level, round, seed, through, howLit);
    for (;;) {
      const { done, value } = looking.next();
      if (!done) continue;
      if (value) return value;
      break;
    }
  }
  return undefined;
}
