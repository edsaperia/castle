// The film's shots of what there is to take, where it stands in its own room (#408): before the heist one of each, and at
// the offer of what the next round has. Near enough to know the thing again, wide enough to know the room, and never still.
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';
import { AIR, FACE, mix, viewOf, type Spot } from './shots';

/** The camera at a share of a shot's time. It narrows, as a long lens does. */
export type LootShot = (share: number) => View;

/** How far off it stands, whichever is the furthest that is clear; what stands so near the thing itself does not hide it, for a desk or the crown's own stand is a plain box in the level, with the thing on it or in it: no more than is needed; and how much of the room behind counts. */
const FAR = [1.3, 1.15, 1, 0.85, 0.65].map((far) => metres(far));
const BY_IT = [0.3, 0.55, 0.8].map((near) => metres(near));
const ROOM = metres(6);
const LENS = 1.35;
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
}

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

/** A shot of a thing, the `nth` of its film; `isLast` is the crown's, which draws back to show the room. */
export function shotOfThing(level: Level, { at, isIn = () => true, friend }: Seen, nth = 0, isLast = false): LootShot {
  const { turn, high, far } = MOVES[isLast ? LAST : nth % LAST];
  const about = { x: at.x, y: at.y + (friend ? FACE[friend.who] * 0.8 : OVER), z: at.z };
  const [lower, further] = friend ? [0.35, 1.35] : [1, 1];
  /** `moves`: how much of its own move it makes. Still in the middle of it, it is where the whole move would have it. */
  const from = (round: number, off: number, k: number, moves: number) => { const on = mix(0.5, k, moves); return viewOf({ about, round: round + mix(...turn, on), high: mix(...high, on) * lower, far: off * further * mix(...far, on) }); };
  let best = { round: friend?.facing ?? 0, off: FAR[FAR.length - 1], moves: 1, worth: -Infinity };
  // In a room too tight for that, as a cloister's walk, it moves less.
  for (const moves of [1, 0.4]) for (const byIt of BY_IT) for (let i = 0; i < 32 && (i > 0 || best.worth === -Infinity); i++) {
    const round = (i / 32) * 2 * Math.PI;
    // As far off as it is seen from all along the move.
    const off = FAR.find((one) => [0, 0.25, 0.5, 0.75, 1].every((k) => { const view = from(round, one, k, moves); return isIn(view.x, view.z) && sees(level, view, about, byIt); }));
    if (off === undefined) continue;
    // The more of the room is behind the thing, over what stands on its table, the better it is known.
    const behind = level.cast?.(about.x, about.y + metres(0.35), about.z, Math.sin(round), 0, Math.cos(round), ROOM)?.distance ?? ROOM;
    const worth = off / FAR[0] + (friend ? 2 * Math.cos(round - friend.facing) : (Math.min(ROOM, behind) / ROOM) * 0.7);
    if (worth > best.worth) best = { round, off, moves, worth };
  }
  return (share) => ({ ...from(best.round, best.off, Math.min(1, Math.max(0, share)), best.moves), zoom: LENS });
}

/** Somebody asleep in a bed, from beyond its foot, where their face is: how far off and how much to the side, the best first, how high over the covers, and how far the camera goes round and in. */
const BED = { far: [2.5, 2.2, 1.9].map((far) => metres(far)), aside: [0.12, -0.12, 0.35, -0.35, 0.6, -0.6], high: 0.42, turns: 0.12, comes: 0.16 } as const;
/** A shot of somebody asleep, whose face is there and that way, as a yaw. None where there is no room for it. */
export function shotOfSleeper(level: Level, { at, isIn = () => true }: Seen, facing: number): LootShot | undefined {
  // The bed is a plain box in the level, posts and canopy and all, so only the air round the camera is asked for.
  const about = { x: at.x, y: at.y + metres(0.15), z: at.z };
  for (const far of BED.far) for (const aside of BED.aside) {
    const shot = (at: number) => { const share = Math.min(1, Math.max(0, at)); return { ...viewOf({ about, round: facing + aside + (share - 0.5) * BED.turns, high: BED.high, far: far * (1 - share * BED.comes) }), zoom: LENS }; };
    if ([0, 0.5, 1].every((share) => { const { x, y, z } = shot(share); return isIn(x, z) && !level.nearest(x, z, y - AIR, y + AIR, AIR); })) return shot;
  }
  return undefined;
}
