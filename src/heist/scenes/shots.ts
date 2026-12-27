// The camera of a change between two scenes, as plain numbers over the level: round to the face as a scene ends, and from
// a wide shot of the next room in behind the shoulder of whoever is next. It is always on a straight line from whoever is
// looked at, no further out than that line is clear, so that it never goes through stone. Places are the drawing's: y up.
import { freeShare } from '../../player/followCamera';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/** Where a camera is from what it looks at: round it as a yaw (0 is on its -z side), how high, as an angle, and how far. */
export interface Round { readonly about: Spot; readonly round: number; readonly high: number; readonly far: number }

/** A shot: where the camera is at a share of its time, from 0 to 1. */
export type Shot = (share: number) => View;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** From 0 to 1, still at both ends. */
export const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * k * (k * (k * 6 - 15) + 10); };

/** The way from what is looked at out to the camera, of length 1. */
const outward = (round: number, high: number) => [-Math.sin(round) * Math.cos(high), Math.sin(high), -Math.cos(round) * Math.cos(high)] as const;

/** How far out the line is clear, up to `far`. */
export function clearTo(level: Level, { x, y, z }: Spot, round: number, high: number, far: number): number {
  const [dx, dy, dz] = outward(round, high);
  return far * freeShare(level, [x, y, z], [dx * far, dy * far, dz * far]);
}

/** The view of a camera that is so far round. */
export function viewOf({ about, round, high, far }: Round): View {
  const [dx, dy, dz] = outward(round, high);
  return { x: about.x + dx * far, y: about.y + dy * far, z: about.z + dz * far, yaw: Math.atan2(dx, dz), pitch: Math.asin(-dy) };
}

/** A view as a place round something: `yaw` and `pitch` need not be straight at it, and what is left over is kept. */
export function roundOf(view: View, about: Spot): Round & { readonly aside: number; readonly under: number } {
  const [dx, dy, dz] = [view.x - about.x, view.y - about.y, view.z - about.z];
  const far = Math.max(1e-4, Math.hypot(dx, dy, dz));
  const [round, high] = [Math.atan2(-dx, -dz), Math.asin(dy / far)];
  return { about, round, high, far, aside: wrap(view.yaw - Math.atan2(dx, dz)), under: view.pitch + Math.asin(dy / far) };
}

/** How near the camera comes to a face: 1 m, less than which is inside it. */
const NEAREST = metres(0.75);
/** The faces' heights over the feet, and so what a close shot looks at. */
export const FACE: Readonly<Record<CrewName, number>> = { fox: metres(1.38), mouse: metres(0.86), bat: metres(1.2), dachshund: metres(1.02) };

/** Whom a shot is of: where the feet are, and the way they face. */
export interface Subject { readonly who: CrewName; readonly at: Spot; readonly facing: number }
const faceOf = ({ who, at }: Subject, share = 1): Spot => ({ x: at.x, y: at.y + FACE[who] * share, z: at.z });

/** Angles tried for the camera round a face, from straight before it, by which is best: a little to one side. */
const BEFORE = [0.55, -0.55, 0.3, -0.3, 0.85, -0.85, 1.15, -1.15, 1.5, -1.5, 0];

/**
 * From behind the shoulder round to the face and the paws, as they take what they came for: `from` is the camera as it
 * was. It goes round by whichever side is the more open, and drifts on a little at the end, for a still camera is a dead one.
 */
export function closingShot(level: Level, from: View, subject: Subject): Shot {
  const want = metres(1.75);
  const about = faceOf(subject, 0.86);
  const start = roundOf(from, about);
  let [best, most] = [subject.facing + BEFORE[0], -1];
  BEFORE.forEach((off, i) => {
    const free = clearTo(level, about, subject.facing + off, 0.12, want) / want;
    // The side the camera is on already is the shorter way round.
    const worth = Math.min(1, free) - i * 0.03 - Math.abs(wrap(subject.facing + off - start.round)) * 0.05;
    if (worth > most) [best, most] = [subject.facing + off, worth];
  });
  // The more open way round, for the shorter may be along a wall.
  const short = wrap(best - start.round);
  const openness = (turn: number) => [0.25, 0.5, 0.75].reduce((sum, k) => sum + clearTo(level, about, start.round + turn * k, mix(start.high, 0.12, k), want), 0);
  const long = short - Math.sign(short || 1) * 2 * Math.PI;
  const turn = openness(long) > openness(short) * 1.8 ? long : short;
  return (share) => {
    const k = ease(share / 0.62);
    const drift = Math.max(0, share - 0.45) * 0.16 * Math.sign(turn || 1);
    const [round, high] = [start.round + turn * k + drift, mix(start.high, 0.12, k)];
    const far = Math.max(NEAREST, Math.min(clearTo(level, about, round, high, want), mix(start.far, want, k)));
    const view = viewOf({ about, round, high, far });
    return { ...view, yaw: view.yaw + start.aside * (1 - k), pitch: view.pitch + start.under * (1 - k) };
  };
}

/** How each of them is found in a room: how high the camera looks from, how far off, and how long it stays wide, as a share. */
const FOUND: Readonly<Record<CrewName, { readonly high: readonly number[]; readonly far: number; readonly stays: number }>> = {
  // The fox as on a stage; the mouse from far above, small in a large room; the bat from below, up to its ears; the dachshund level and in no hurry.
  fox: { high: [0.32, 0.18, 0.5], far: metres(6.5), stays: 0.2 },
  mouse: { high: [0.75, 0.55, 0.35], far: metres(6), stays: 0.22 },
  bat: { high: [-0.08, 0.08, 0.25], far: metres(5.5), stays: 0.18 },
  dachshund: { high: [0.12, 0.25, 0.4], far: metres(5.5), stays: 0.28 },
};

/**
 * Into the next scene: the room with them in it, from as far off as it lets one stand, their face to be seen; then in and
 * round behind their shoulder, to end exactly at `to`, where the page's own camera takes over.
 */
export function openingShot(level: Level, subject: Subject, to: View): Shot {
  const about = faceOf(subject, 0.9);
  const end = roundOf(to, about);
  const { high: heights, far, stays } = FOUND[subject.who];
  let best: { round: number; high: number; far: number } | undefined;
  let most = -Infinity;
  for (const high of heights) {
    for (let i = 0; i < 24; i++) {
      const off = ((i - 12) / 12) * Math.PI;
      const free = clearTo(level, about, subject.facing + off, high, far);
      // From before them, or from the side: whom it is of is the first thing to be seen.
      const worth = free / far + 0.45 * Math.cos(off * 0.8) - (Math.abs(off) < 0.25 ? 0.15 : 0) - heights.indexOf(high) * 0.08;
      if (worth > most) [best, most] = [{ round: subject.facing + off, high, far: free }, worth];
    }
  }
  const start = best!;
  const turn = wrap(end.round - start.round);
  return (share) => {
    const k = ease((share - stays) / (1 - stays));
    // It is never quite still, even while it is wide.
    const creep = Math.min(share, stays) * 0.35 * Math.sign(turn || 1);
    const [round, high] = [start.round + creep * (1 - k) + turn * k, mix(start.high, end.high, k)];
    const want = mix(start.far * (1 - 0.1 * Math.min(1, share / stays)), end.far, k);
    const far = k >= 1 ? end.far : Math.max(Math.min(NEAREST, want), Math.min(clearTo(level, about, round, high, Math.max(want, 1e-3)), want));
    const view = viewOf({ about, round, high, far });
    return { ...view, yaw: view.yaw + end.aside * k, pitch: view.pitch + end.under * k };
  };
}
