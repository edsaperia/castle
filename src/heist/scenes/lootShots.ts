// The film's shots of what there is to take, where it stands in its own room (#408): before the heist one of each, and at
// the offer of what the next round has. Near enough to know the thing again, wide enough to know the room, and never still.
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';
import { AIR, FACE, mix, viewOf, type Spot } from './shots';

/** The camera at a share of a shot's time. It narrows, as a long lens does. */
export type LootShot = (share: number) => View;

/** How far off it stands at the most, and at the least, whatever it is a shot of; and the shares of what suits its size that are tried: further off too, where a desk has a row of books on it. */
const [FURTHEST, NEAREST] = [metres(1.3), metres(0.5)];
const FAR = [1, 0.88, 0.77, 0.65, 0.5, 1.35, 1.8, 2.4];
/** The larger side of a thing is to be about so much of the picture's height: at 1.3 m a silver frog was 42 dots on a phone, and two strangers never saw it (#462). */
const FILLS = 0.22;
/** What stands so near the thing itself does not hide it in the level, for a desk or the crown's own stand is a plain box there, with the thing on it or in it: no more than is needed. What is on the desk is seen to by its own shape (`Seen.around`). */
const BY_IT = [0.3, 0.55, 0.8].map((near) => metres(near));
/** How much higher over it the camera goes to see it past what stands before it. */
const LIFTS = [0, 0.22, 0.45];
/** How much better a thing with a front is seen from before it than from behind. It is less than what hides it counts for. */
const FACED = 0.8;
/** So much of it in sight, from first to last, is enough to look no further. */
const ENOUGH = 0.85;
/** A great prize as tall as Bearbridge's honey pot is seen from further off than that, or its top is cut off as the shot begins, near to it (#408): the most of the picture's height it may have then, and how far up it the camera looks. */
const TALL = { fills: 0.53, up: 0.36 } as const;
const ROOM = metres(6);
const LENS = 1.35;
/** And at the most so many times as much. */
const LONGEST = 2;
/** What is looked at is a little over the foot of the thing. */
const OVER = metres(0.1);

interface Move { readonly turn: readonly [number, number]; readonly high: readonly [number, number]; readonly far: readonly [number, number] }
/** Each shot of a film has a move of its own: along it, in on it, up over it, along the other way, and out from it, for the last. */
const MOVES: readonly Move[] = [
  { turn: [-0.28, 0.24], high: [0.46, 0.42], far: [1, 0.92] },
  { turn: [0.07, -0.07], high: [0.55, 0.42], far: [1, 0.72] },
  { turn: [-0.05, 0.1], high: [0.34, 0.72], far: [0.92, 1] },
  { turn: [0.28, -0.24], high: [0.5, 0.4], far: [0.94, 1] },
  { turn: [0.14, -0.14], high: [0.3, 0.42], far: [0.72, 1.15] },
];
const LAST = MOVES.length - 1;

/** Something to be seen: where its foot is, and whether a place is in the same room, where the castle can tell: a thing by a wall is seen from beyond it as well, in the dark. */
export interface Seen {
  readonly at: Spot;
  isIn?(x: number, z: number): boolean;
  /** For one of the crew, at the bars of their cell (friend.ts): who, and the way they face. They are seen from before them, lower and further off, through the bars. */
  readonly friend?: { readonly who: CrewName; readonly facing: number };
  /** How large it is as it lies, across, from front to back and up, and how it is turned: a fan from its edge is a stick. */
  readonly size?: Size;
  /** The triangles, nine numbers each, of what stands about it: the dishes, the candles and the books that may hide it. */
  readonly around?: Float32Array;
}
export interface Size { readonly wide: number; readonly deep: number; readonly high: number; readonly turn: number; /** It has a front, and from behind it is nothing that anybody knows: a music box is its lid. */ readonly isFaced?: boolean }

/** The things of a castle's plan, each with its own room. */
export function seenIn(storeys: { readonly plan: { readonly rooms: readonly { readonly id: string; readonly cells: readonly string[] }[] }; cellAt(x: number, y: number): string | undefined }, at: Spot, room: string): Seen {
  const cells = new Set(storeys.plan.rooms.find(({ id }) => id === room)?.cells);
  return { at, isIn: (x, z) => cells.has(storeys.cellAt(x, -z) ?? '') };
}

/** Whether the thing is seen from there, with free air round the camera. */
function sees(level: Level, { x, y, z }: View, about: Spot, byIt: number): boolean {
  if (level.nearest(x, z, y - AIR, y + AIR, AIR)) return false;
  if (!level.cast) return true;
  const [dx, dy, dz] = [about.x - x, about.y - y, about.z - z];
  const long = Math.hypot(dx, dy, dz);
  return (level.cast(x, y, z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - byIt;
}

/** How far off its own size has the camera stand, for the thing to fill its share of the picture. */
function farFor(size: Size | undefined): number {
  if (!size) return FURTHEST;
  const long = Math.max(size.wide, size.deep, size.high);
  return Math.min(FURTHEST, Math.max(NEAREST, (long * LENS) / (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * FILLS)));
}

/** How far off a great prize has the camera stand, for all of it to be in the picture from the first moment. */
function farForPrize(size: Size | undefined): number {
  if (!size) return FURTHEST;
  return Math.max(FURTHEST, (size.high * LENS) / (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * TALL.fills * MOVES[LAST].far[0]));
}

/** How wide it is from a side, of its widest. */
const broadFrom = ({ wide, deep, turn }: Size, round: number) => (Math.abs(Math.cos(round - turn)) * wide + Math.abs(Math.sin(round - turn)) * deep) / Math.max(wide, deep);

/** The share of a thing that nothing about it hides from a camera, by nine places on it. */
export function shareSeen({ at, size, around }: Pick<Seen, 'at' | 'size' | 'around'>, { x, y, z }: Spot): number {
  if (!size || !around?.length) return 1;
  const round = Math.atan2(at.x - x, at.z - z);
  const half = (broadFrom(size, round) * Math.max(size.wide, size.deep)) / 2;
  // Beside it, as the camera has it.
  const [sideX, sideZ] = [Math.cos(round), -Math.sin(round)];
  const left = [0.2, 0.5, 0.85].flatMap((up) => [-0.65, 0, 0.65].map((aside) => [at.x + sideX * half * aside, at.y + size.high * up, at.z + sideZ * half * aside]));
  const all = left.length;
  const [ax, ay, az] = [x - at.x, y - at.y - size.high / 2, z - at.z];
  const [long, about] = [ax * ax + ay * ay + az * az, Math.max(half, size.high / 2)];
  for (let i = 0; i < around.length && left.length; i += 9) {
    const [px, py, pz, qx, qy, qz, rx, ry, rz] = [around[i], around[i + 1], around[i + 2], around[i + 3], around[i + 4], around[i + 5], around[i + 6], around[i + 7], around[i + 8]];
    // Far from the line between the two, as nearly all of them are, it is in nobody's way.
    const [mx, my, mz] = [(px + qx + rx) / 3 - at.x, (py + qy + ry) / 3 - at.y - size.high / 2, (pz + qz + rz) / 3 - at.z];
    const k = Math.min(1, Math.max(0, (mx * ax + my * ay + mz * az) / long));
    const reach = about + Math.sqrt(Math.max((px - at.x - mx) ** 2 + (py - at.y - size.high / 2 - my) ** 2 + (pz - at.z - mz) ** 2, (qx - at.x - mx) ** 2 + (qy - at.y - size.high / 2 - my) ** 2 + (qz - at.z - mz) ** 2, (rx - at.x - mx) ** 2 + (ry - at.y - size.high / 2 - my) ** 2 + (rz - at.z - mz) ** 2));
    if ((mx - ax * k) ** 2 + (my - ay * k) ** 2 + (mz - az * k) ** 2 > reach * reach) continue;
    const [ux, uy, uz, vx, vy, vz] = [qx - px, qy - py, qz - pz, rx - px, ry - py, rz - pz];
    for (let n = left.length - 1; n >= 0; n--) {
      const [ox, oy, oz] = left[n];
      const [dx, dy, dz] = [x - ox, y - oy, z - oz];
      const [hx, hy, hz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
      const det = ux * hx + uy * hy + uz * hz;
      if (Math.abs(det) < 1e-12) continue;
      const [sx, sy, sz] = [ox - px, oy - py, oz - pz];
      const u = (sx * hx + sy * hy + sz * hz) / det;
      if (u < 0 || u > 1) continue;
      const [cx, cy, cz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
      const v = (dx * cx + dy * cy + dz * cz) / det;
      const t = (vx * cx + vy * cy + vz * cz) / det;
      if (v >= 0 && u + v <= 1 && t > 0.01 && t < 1) left.splice(n, 1);
    }
  }
  return left.length / all;
}

/** The crown on its hook: how far round from straight behind the chair, the best first; how high, and how far off, as it draws back; and how far over the crown's foot it looks. */
const HUNG = { aside: [-0.98, -0.85, -1.12, -0.7, -1.25], high: 0.15, far: [metres(0.94), metres(1.2)], turns: 0.16, over: metres(0.2), lens: 1.25 } as const;
/** The prize hangs so high over its floor at the most. The camera is so near that floor that it would else be taken for somebody's eye on the one below, and that one drawn. */
const LOW = metres(0.55);

/**
 * The last shot, and the greatest, where the crown hangs behind the chair of somebody asleep: it in the middle of the picture,
 * and him behind it, his cheek on the table. `behind` is the way from him to straight behind his chair, as a yaw round the
 * crown. None where there is no room for it.
 */
export function shotOfHung(level: Level, { at, isIn = () => true }: Seen, behind: number): LootShot | undefined {
  const about = { x: at.x, y: at.y + HUNG.over, z: at.z };
  for (const aside of HUNG.aside) {
    const shot: LootShot = (share) => {
      const k = Math.min(1, Math.max(0, share));
      return { ...viewOf({ about, round: behind + aside + (k - 0.5) * HUNG.turns, high: HUNG.high, far: mix(...HUNG.far, k) }), zoom: HUNG.lens, over: at.y - LOW };
    };
    if ([0, 0.5, 1].every((share) => { const { x, y, z } = shot(share); return isIn(x, z) && !level.nearest(x, z, y - AIR, y + AIR, AIR); })) return shot;
  }
  return undefined;
}

/** A shot of a thing, the `nth` of its film; `isLast` is the crown's, which draws back to show the room. */
export function shotOfThing(level: Level, seen: Seen, nth = 0, isLast = false): LootShot {
  const { at, isIn = () => true, friend, size } = seen;
  const { turn, high, far } = MOVES[isLast ? LAST : nth % LAST];
  const furthest = isLast ? farForPrize(size) : FURTHEST;
  const about = { x: at.x, y: at.y + (friend ? FACE[friend.who] * 0.8 : furthest > FURTHEST ? size!.high * TALL.up : isLast || !size ? OVER : size.high * 0.55), z: at.z };
  const [lower, further] = friend ? [0.35, 1.35] : [1, 1];
  const most = isLast || friend ? furthest : farFor(size);
  const tried = [...new Set(FAR.map((one) => Math.min(furthest, Math.max(NEAREST, one * most))))];
  /** `moves`: how much of its own move it makes. Still in the middle of it, it is where the whole move would have it. */
  const from = (round: number, off: number, k: number, moves: number, lift: number) => { const on = mix(0.5, k, moves); return viewOf({ about, round: round + mix(...turn, on), high: mix(...high, on) * lower + lift, far: off * further * mix(...far, on) }); };
  let best = { round: friend?.facing ?? 0, off: Math.min(...tried), moves: 1, lift: 0, share: 0, worth: -Infinity };
  // In a room too tight for that, as a cloister's walk, it moves less; and where something hides the thing, it looks from higher.
  for (const lift of LIFTS) for (const moves of [1, 0.4]) for (const byIt of BY_IT) {
    if (best.share >= ENOUGH) break;
    for (let i = 0; i < 32; i++) {
      const round = (i / 32) * 2 * Math.PI;
      // The more of the room is behind the thing, over what stands on its table, the better it is known.
      const behind = level.cast?.(about.x, about.y + metres(0.35), about.z, Math.sin(round), 0, Math.cos(round), ROOM)?.distance ?? ROOM;
      const side = (friend ? 2 * Math.cos(round - friend.facing) : (Math.min(ROOM, behind) / ROOM) * 0.7) + (size && !isLast ? broadFrom(size, round) * 1.4 : 0) + (size?.isFaced ? -Math.cos(round - size.turn) * FACED : 0) - (1 - moves) * 0.5 - lift * 0.6;
      for (const off of tried) {
        // Too far off, it is lost in the picture; too near, only the room is.
        const known = side + 1 - Math.abs(Math.log(off / most)) * (off > most ? 1.8 : 1);
        // What could not be the best though all of it were seen need not be looked at.
        if (known + 3 <= best.worth) continue;
        // It is in the room, and clear, all along the move.
        if (![0, 0.25, 0.5, 0.75, 1].every((k) => { const view = from(round, off, k, moves, lift); return isIn(view.x, view.z) && sees(level, view, about, byIt); })) continue;
        const share = Math.min(...[0, 0.5, 1].map((k) => shareSeen(seen, from(round, off, k, moves, lift))));
        const worth = known + share * 3;
        if (worth > best.worth) best = { round, off, moves, lift, share, worth };
      }
    }
  }
  // Where it has to stand further off than suits the thing, as over a desk with a row of books on it, a longer lens has it as large.
  const lens = LENS * Math.min(LONGEST, Math.max(1, best.off / most));
  return (share) => ({ ...from(best.round, best.off, Math.min(1, Math.max(0, share)), best.moves, best.lift), zoom: lens });
}

/** Somebody asleep, in a bed from beyond its foot, where their face is: how far off and how much to the side, the best first, how high over the covers, and how far the camera goes round and in. */
const BED = { far: [2.5, 2.2, 1.9].map((far) => metres(far)), aside: [0.12, -0.12, 0.35, -0.35, 0.6, -0.6], high: 0.42, turns: 0.12, comes: 0.16 } as const;
const HANGING_HIGH = 0.05;
/** A shot of somebody asleep, whose face is there and that way, as a yaw. None where there is no room for it. */
export function shotOfSleeper(level: Level, { at, isIn = () => true }: Seen, facing: number, how: 'inBed' | 'hanging' = 'inBed'): LootShot | undefined {
  // One who hangs is seen from about as high as he is, and not through the canopy of his bed, which one in bed is under.
  const isHidden = (view: View) => {
    const [dx, dy, dz] = [view.x - about.x, view.y - about.y, view.z - about.z];
    const long = Math.hypot(dx, dy, dz);
    return how === 'hanging' && level.cast?.(about.x, about.y, about.z, dx / long, dy / long, dz / long, long) !== undefined;
  };
  const high = how === 'hanging' ? HANGING_HIGH : BED.high;
  // The bed is a plain box in the level, posts and canopy and all, so only the air round the camera is asked for.
  const about = { x: at.x, y: at.y + metres(0.15), z: at.z };
  for (const far of BED.far) for (const aside of BED.aside) {
    const shot = (at: number) => { const share = Math.min(1, Math.max(0, at)); return { ...viewOf({ about, round: facing + aside + (share - 0.5) * BED.turns, high, far: far * (1 - share * BED.comes) }), zoom: LENS }; };
    if ([0, 0.5, 1].every((share) => { const { x, y, z } = shot(share); return isIn(x, z) && !level.nearest(x, z, y - AIR, y + AIR, AIR) && !isHidden(shot(share)); })) return shot;
  }
  return undefined;
}
