// Over the roofs and in at a window, as a heist has it: where he begins, high up with the window in sight and lower than he
// is, so that his wings alone would bring him there; and the rope that he strings from it. The way between is his own.
import type { DressedCastle } from '../../castle/dressCastle';
import { ropeOf, type Ropeway } from '../../castle/ropeway';
import { FLOOR } from '../../castle/measures';
import { fits } from '../../play/body';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import type { Strung } from '../../ropes/stringing';
import { metres } from '../../scale';
import type { Spot } from '../minigame';
import { startKit } from './kit';
import { pilot } from './pilot';

export interface Over {
  readonly begins: Spot;
  /** Before the window, in the air: where he is to come to, and the level way out of it. */
  readonly window: Vec & { readonly out: { readonly x: number; readonly z: number } };
  /** Where he comes down inside once the rope is tight; the way he looks along the rope; and the rope, once it is tight. */
  readonly inside: Vec;
  /** On the window's own sill, where he stands to throw. */
  readonly sill: Vec;
  /** A place in the air on the way, where the window is seen from and not from where he begins. */
  readonly by?: Vec;
  /** Where the scene opens, to one side of the place, with both ends of the rope in sight if they can be, and air from there on to his way. */
  readonly shownFrom?: Vec;
  /** It is a bridge that is let down, and no window. */
  readonly isBridge?: true;
  readonly along: number;
  readonly rope: Strung;
  /** Where he is seen from as he throws, with him and the other window in the picture. */
  readonly seat: View;
  readonly long: number;
  /** The bridge's other half: the rope can be thrown from there as well, by one who has come down on that. */
  readonly either?: OverSide;
}
/** Where he comes to and stands to throw, and is seen from as he does. */
export type OverSide = Pick<Over, 'window' | 'sill' | 'along' | 'seat'>;

const TURNS = [0, 0.45, -0.45, 0.9, -0.9] as const;
export const OVER = {
  /** From where he begins to the window, level: this far; and the best of it. */
  least: metres(14), most: metres(46), best: metres(30),
  /** So much lower for each metre along, at the least and the most, by the wings (`KIT.glide.sinks`) with something over. */
  sinks: 0.24, steepest: 0.8,
  /** From no further round to the side of the window than this (a cosine). */
  before: 0.35,
  /** He has come to the window within so far of it, level, and so much up or down. */
  comes: metres(1.5), up: metres(1.6),
  /** And to a bridge, once he is on its deck within so far of where one stands. */
  lands: metres(2.6),
  /** For one round a corner, how far out from the window its turn is, and how much higher for each of that. */
  turns: [metres(12), metres(18), metres(24)], rises: [0.3, 0.55, 0.9],
  /** For one that has to be dropped to, so high over it. */
  drops: [metres(7), metres(11), metres(16)],
  /** One that goes straight there is as good as another so much nearer the best length. */
  straight: metres(8),
  /** So many places are tried out, each for so many seconds; the turn is made so near to it. */
  flown: 10, seconds: 16, late: [0, 5, 13, 22, 31], turnsIn: metres(3),
  grid: 1, from: 60, lowest: metres(6),
} as const;

/** Beside him, in the room or outside: so far in from the wall (less than none is out), to the side, and up. */
const SEATS = [-0.7, -1.1, -1.6, -2.2, -2.8, 0.9, 1.3, 1.8, 2.4].flatMap((within) => [0, 0.6, -0.6, 1.3, -1.3, 2, -2, 2.8, -2.8, 3.5, -3.5].flatMap((aside) => [1.7, 2.2, 1.3].map((up) => ({ within: metres(within), aside: metres(aside), up: metres(up) }))));
/** He and the other window are no further apart than this, as seen; and he is no nearer than that. */
const SEEN = { apart: 1.05, best: 0.6, bestIn: 0.35, near: metres(1.8), nearIn: metres(1.2), far: metres(3), air: metres(0.22) } as const;
/** The opening of the window that he stands in, from its sill; and so far off the pane a line begins again. */
const PANE = { half: metres(0.6), low: metres(0.3), high: metres(2), off: metres(0.35) } as const;
function seatFor(level: Level, sill: Vec, out: { x: number; z: number }, other: Vec, isInOpen: boolean): View | undefined {
  const isClear = (from: Vec, to: Vec) => {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.hypot(dx, dy, dz);
    return !level.cast!(from.x, from.y, from.z, dx / far, dy / far, dz / far, far - metres(0.25));
  };
  const him = { x: sill.x, y: sill.y + metres(1), z: sill.z };
  const goal = { x: other.x, y: other.y + metres(0.5), z: other.z };
  // What keeps a body from falling out fills the window, and stops a line as well: from in the room it is looked past, where
  // the line goes through the opening.
  const before = ({ x, y, z }: Vec, way: number) => ({ x: x + out.x * way * PANE.off, y, z: z + out.z * way * PANE.off });
  /** How far off the opening's middle the line to the other window goes, or undefined if it does not go through. */
  const offMiddle = (at: Vec): number | undefined => {
    const own = (to: Vec) => (to.x - sill.x) * out.x + (to.z - sill.z) * out.z;
    const k = -own(at) / (own(goal) - own(at));
    const hole = { x: at.x + (goal.x - at.x) * k, y: at.y + (goal.y - at.y) * k, z: at.z + (goal.z - at.z) * k };
    const off = Math.hypot(hole.x - sill.x, hole.z - sill.z);
    return off < PANE.half && hole.y > sill.y + PANE.low && hole.y < sill.y + PANE.high && isClear(at, before(hole, -1)) && isClear(before(hole, 1), goal) ? off : undefined;
  };
  let best: { view: View; worth: number } | undefined;
  for (const { within: far, aside, up } of SEATS) {
    // In the open, one side is as good as another.
    const within = isInOpen ? -Math.abs(far) : far;
    const isAcross = isInOpen && far > 0 ? -1 : 1;
    const at = { x: sill.x - out.x * within * isAcross - out.z * aside, y: sill.y + up, z: sill.z - out.z * within * isAcross + out.x * aside };
    const near = Math.hypot(at.x - him.x, at.y - him.y, at.z - him.z);
    if (near < (within > 0 ? SEEN.nearIn : SEEN.near) || level.nearest(at.x, at.z, at.y - SEEN.air, at.y + SEEN.air, SEEN.air) || !isClear(at, isInOpen ? him : within > 0 ? before(him, -1) : before(him, 1)) ) continue;
    const past = within > 0 ? offMiddle(at) : isClear(at, goal) ? 0 : undefined;
    if (past === undefined) continue;
    const yawTo = (to: Vec) => Math.atan2(at.x - to.x, at.z - to.z);
    const pitchTo = (to: Vec) => Math.atan2(to.y - at.y, Math.hypot(to.x - at.x, to.z - at.z));
    const off = Math.atan2(Math.sin(yawTo(him) - yawTo(goal)), Math.cos(yawTo(him) - yawTo(goal)));
    if (Math.abs(off) > SEEN.apart) continue;
    const worth = -Math.abs(Math.abs(off) - (within > 0 ? SEEN.bestIn : SEEN.best)) * 2 - past * 4 - Math.max(0, near - SEEN.far)
      // From outside the rope is seen as well: from in the room, only where there is no place out there.
      - (within > 0 ? 9 : 0);
    if (!best || worth > best.worth) best = { view: { ...at, yaw: yawTo(goal) + off / 2, pitch: (pitchTo(him) + pitchTo(goal)) / 2 }, worth };
  }
  return best?.view;
}

/** Round the place, so far off and so steeply over it. */
const SHOWN = [4, 5.5, 7, 9, 11, 14].flatMap((far) => [0.12, 0.3, 0.5, 0.75, 1].flatMap((up) => Array.from({ length: 16 }, (_, k) => ({ far: metres(far), up, turn: (k * Math.PI) / 8 }))));
/** What is looked at as the scene opens: the middle of the gap, or the window. */
export const shownAt = ({ window, sill, rope: { ends: [{ at: a }, { at: b }] }, isBridge }: Pick<Over, 'window' | 'sill' | 'rope' | 'isBridge'>): Vec => (isBridge ? { x: (a.x + b.x) / 2, y: sill.y + metres(0.9), z: (a.z + b.z) / 2 } : { x: window.x, y: window.y + metres(0.6), z: window.z });
/** The best place for that, from which there is air to `next`, the first place on the way back. */
function shownFrom(level: Level, own: Pick<Over, 'window' | 'sill' | 'rope' | 'isBridge'>, next: Vec): Vec | undefined {
  const goal = shownAt(own);
  const isClear = (from: Vec, to: Vec) => {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.hypot(dx, dy, dz);
    return far < 1e-6 || !level.cast!(from.x, from.y, from.z, dx / far, dy / far, dz / far, Math.max(0, far - metres(0.3)));
  };
  const [{ at: a }, { at: b }] = own.rope.ends;
  const across = Math.atan2(b.x - a.x, b.z - a.z);
  let best: { at: Vec; worth: number } | undefined;
  for (const { far, up, turn } of SHOWN) {
    const at = { x: goal.x + Math.sin(turn) * Math.cos(up) * far, y: goal.y + Math.sin(up) * far, z: goal.z + Math.cos(turn) * Math.cos(up) * far };
    // From the side of a gap; from before a window.
    const isAside = own.isBridge ? Math.abs(Math.sin(turn - across)) : Math.sin(turn) * own.window.out.x + Math.cos(turn) * own.window.out.z;
    if (isAside < 0.25) continue;
    const worth = isAside * 2 - Math.abs(far - metres(10)) * 0.2 - up;
    if (best && worth <= best.worth) continue;
    if (level.nearest(at.x, at.z, at.y - metres(0.4), at.y + metres(0.4), metres(0.4)) || !isClear(at, goal) || !isClear(at, next) || !isClear(next, at)) continue;
    // Each end of the gap, at the height of its lamps: one is far better than none, and both than one.
    const seen = own.isBridge ? [a, b].filter(({ x, y, z }) => isClear(at, { x, y: y + metres(1.3), z })).length : 2;
    if (!seen) continue;
    // With nothing close before the eye to either side, or over or under it, such as another bridge's post.
    const [rx, rz] = [Math.cos(turn), -Math.sin(turn)];
    const shut = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]].filter(([aside, up]) => {
      const by = { x: rx * metres(0.6) * aside, y: metres(0.6) * up, z: rz * metres(0.6) * aside };
      return !isClear({ x: at.x + by.x, y: at.y + by.y, z: at.z + by.z }, { x: goal.x + by.x, y: goal.y + by.y, z: goal.z + by.z });
    }).length;
    const whole = worth - (2 - seen) * 3 - shut * 0.5;
    if (!best || whole > best.worth) best = { at, worth: whole };
  }
  return best?.at;
}

/** Whether he has come to the window; or to an end of a bridge, over its gap or on its deck. */
export const isAtWindow = ({ x, y, z }: Vec, { window, sill, isBridge }: Pick<Over, 'window' | 'sill' | 'isBridge'>): boolean => (Math.hypot(x - window.x, z - window.z) < OVER.comes && Math.abs(y - window.y) < OVER.up)
  || (isBridge === true && Math.hypot(x - sill.x, z - sill.z) < OVER.lands && Math.abs(y - sill.y) < OVER.up);
/** Which side of the gap he has come to, if any. */
export const sideAt = (at: Vec, over: Over): OverSide | undefined => [over, ...(over.either ? [over.either] : [])].find((side) => isAtWindow(at, { ...side, isBridge: over.isBridge }));
/** The other half of a bridge, as the first is. */
function otherHalf(level: Level, { sill, rope, window: { out } }: OverEnd): OverSide | undefined {
  const { top, foot } = rope.stands!;
  const own = Math.hypot(top.x - sill.x, top.z - sill.z) < Math.hypot(foot.x - sill.x, foot.z - sill.z) ? foot : top;
  const end = bridgeEnds(rope).find((one) => one.sill === own && one.window.out.x * out.x + one.window.out.z * out.z > 0);
  const seat = end && seatFor(level, own, out, end.other, true);
  return end && seat && { window: end.window, sill: own, along: Math.atan2(-(end.other.x - own.x), -(end.other.z - own.z)), seat };
}

/** Whether wings alone bring one there, as it is flown out beforehand, with no fall on the way; every press `late` by so many ticks. */
function* isFlown(level: Level, over: Over, late: number): Generator<void, boolean> {
  const kit = startKit(level, over.begins, undefined, true);
  let isBy = !over.by;
  for (let ticks = 0; ticks < OVER.seconds * 60; ticks++) {
    if (ticks % 120 === 0) yield;
    const goal = isBy ? over.window : over.by!;
    if (!isBy && Math.hypot(goal.x - kit.at.x, goal.z - kit.at.z) < OVER.turnsIn) isBy = true;
    kit.tick(1 / 60, pilot(kit, goal, ticks + late));
    if (isAtWindow(kit.at, over)) return true;
    if (kit.doing === 'runs' && kit.at.y < over.window.y - OVER.up) return false;
  }
  return false;
}

/** Where he comes to: a window, or an end of a bridge that is let down. */
export type OverEnd = Pick<Over, 'window' | 'inside' | 'sill' | 'rope' | 'isBridge'> & { readonly other: Vec };

/** At one of the two windows of the castle's ropeway, if nothing is in the way of the rope. */
export function windowEnd(ropeway: Ropeway, level: Level, end: 0 | 1): OverEnd | undefined {
  const rope = ropeOf(ropeway, level);
  if (!rope) return undefined;
  const { at: [wx, wy], out: [ox, oy] } = ropeway.ends[end];
  return {
    window: { x: wx + ox * metres(0.8), y: ropeway.foot + metres(0.3), z: -(wy + oy * metres(0.8)), out: { x: ox, z: -oy } },
    inside: end === 0 ? rope.stands!.top : rope.stands!.foot, sill: { x: wx, y: ropeway.foot, z: -wy }, other: rope.ends[end === 0 ? 1 : 0].at, rope,
  };
}
/** At either end of a rope over a bridge that is let down, come to over the gap from either side. */
export function bridgeEnds(rope: Strung): OverEnd[] {
  const { stands: { top, foot } = {}, ends: [one, other] } = rope;
  if (!top || !foot) return [];
  return [{ stand: top, far: other.at }, { stand: foot, far: one.at }].flatMap(({ stand, far }) => {
    const long = Math.hypot(far.x - stand.x, far.z - stand.z);
    const [x, z] = [(far.x - stand.x) / long, (far.z - stand.z) / long];
    // He comes to the gap itself, for one stands in a doorway as like as not, and lands from there.
    const on = Math.min(long / 2, metres(2.4));
    return [{ x: -z, z: x }, { x: z, z: -x }].map((out): OverEnd => ({ window: { x: stand.x + x * on, y: stand.y + metres(0.8), z: stand.z + z * on, out }, inside: stand, sill: stand, other: far, rope, isBridge: true }));
  });
}

/** Where it can be, for one of these. It stops now and then, for a page that has pictures to draw meanwhile. */
export function* layOver({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, end: OverEnd, seed: number): Generator<void, Over | undefined> {
  if (!level.cast) return undefined;
  const { other, ...own } = end;
  const { window, sill } = own;
  const { out } = window;
  const along = Math.atan2(-(other.x - sill.x), -(other.z - sill.z));
  const seat = seatFor(level, sill, out, other, end.isBridge === true);
  if (!seat) return undefined;
  const rng = createRng(seed * 131 + 17);
  const { radius } = storeys.plan.footprint;
  /** Whether his wings have air all along a line, and to each side of it. */
  const isOpen = (from: Vec, to: Vec, short: number) => {
    const [ux, uy, uz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const [long, flat] = [Math.hypot(ux, uy, uz), Math.hypot(ux, uz)];
    return [0, 1, -1].every((k) => !level.cast!(from.x + (uz / flat) * k * metres(0.6), from.y, from.z - (ux / flat) * k * metres(0.6), ux / long, uy / long, uz / long, long - short));
  };
  const bridges = new Set(storeys.plan.rooms.filter(({ kind }) => kind === 'bridge').flatMap(({ floor, cells }) => cells.map((cell) => `${floor} ${cell}`)));
  const goal = { x: window.x, y: window.y + metres(0.6), z: window.z };
  const turns = OVER.turns.flatMap((far) => TURNS.flatMap((turn) => OVER.rises.map((rise): Vec => ({ x: goal.x + (out.x * Math.cos(turn) - out.z * Math.sin(turn)) * far, y: goal.y + far * rise, z: goal.z + (out.z * Math.cos(turn) + out.x * Math.sin(turn)) * far }))))
    .filter((place) => isOpen(place, goal, metres(0.3)))
    // Or from right over it, where it is open to the sky, to drop.
    .concat(OVER.drops.map((up): Vec => ({ x: goal.x, y: goal.y + up, z: goal.z })).filter(({ y }) => !level.cast!(goal.x, goal.y, goal.z, 0, 1, 0, y - goal.y + metres(1))));
  yield;
  const found: { begins: Spot; by: Vec | undefined; long: number; worth: number }[] = [];
  const span = ({ x, y, z }: Vec, to: Vec) => Math.hypot(x - to.x, y - to.y, z - to.z);
  for (let x = -radius; x <= radius; x += OVER.grid) for (let z = -radius; z <= radius; z += OVER.grid) {
    yield;
    const far = Math.hypot(x - window.x, z - window.z);
    if (far < OVER.least || far > OVER.most) continue;
    const y = level.surfaceBelow(x, z, OVER.from, OVER.lowest);
    if (y === undefined || y - window.y < far * OVER.sinks || !fits(level, { x, y, z })) continue;
    // On a roof, a tower or a wall: on another high bridge he would begin among lamps that are not the ones he is told of.
    const under = storeys.cellAt(x, -z);
    if (under !== undefined && bridges.has(`${Math.floor(y / FLOOR + 0.2) + 1} ${under}`)) continue;
    // Room for his feet.
    if ([0, 1, 2, 3].some((k) => level.surfaceBelow(x + Math.cos((k * Math.PI) / 2) * metres(0.7), z + Math.sin((k * Math.PI) / 2) * metres(0.7), y + metres(0.8), y - metres(0.8)) === undefined)) continue;
    // Up from a leap, straight there; or else to a turn.
    const eye = { x, y: y + metres(2.2), z };
    const isBefore = (x - window.x) * out.x + (z - window.z) * out.z >= OVER.before * far;
    const falls = (to: Vec) => (eye.y - to.y) / Math.hypot(eye.x - to.x, eye.z - to.z);
    const isDown = (to: Vec) => falls(to) >= OVER.sinks && falls(to) <= OVER.steepest;
    const worth = rng() * metres(6) - Math.abs(far - OVER.best);
    const isStraight = isBefore && isDown(goal) && isOpen(eye, goal, metres(0.3));
    const by = isStraight ? undefined : turns.find((place) => Math.hypot(place.x - x, place.z - z) > metres(6) && isDown(place) && isOpen(eye, place, 0));
    if (!isStraight && !by) continue;
    const to = by ?? goal;
    found.push({ begins: { x, y, z, yaw: Math.atan2(x - to.x, z - to.z) }, by, long: by ? span(eye, by) + span(by, goal) : span(eye, goal), worth: worth + (by ? 0 : OVER.straight) });
  }
  for (const { begins, by, long } of found.sort((a, b) => b.worth - a.worth).slice(0, OVER.flown)) {
    const over: Over = { begins, ...own, ...(by && { by }), along, seat, long };
    // However one times it, and not by one lucky press.
    let isSure = true;
    for (const late of OVER.late) if (!(yield* isFlown(level, over, late))) { isSure = false; break; }
    if (!isSure) continue;
    const shown = shownFrom(level, own, by ?? { x: begins.x, y: begins.y + metres(2.2), z: begins.z });
    const either = end.isBridge && otherHalf(level, end);
    return { ...over, ...(shown && { shownFrom: shown }), ...(either && { either }) };
  }
  return undefined;
}

/** The seconds it is meant to take: the look back from there, a run and a leap, the way through the air, and the rope. */
export const parOfOver = ({ long }: Pick<Over, 'long'>): number => Math.round(9 + long / metres(7) + 9);
