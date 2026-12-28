// What the crew do besides walking, with the prototypes (docs/PROTOTYPES.md): climbing a wall, hanging from a ceiling,
// on the rope, pulling up over a ledge, aiming the crossbow, carrying something and throwing it. Each is a pose, as plain
// numbers, made from how far through its own cycle it is; `motion.ts` blends them with the walk.
import type { Pose, Limb } from './motion';

/** What an animal with a face can show. */
export type Feeling = 'neutral' | 'alert' | 'sly' | 'afraid' | 'delighted' | 'straining';

/** What the hands are doing, as the page tells it from the prototypes, each picture. Plain numbers, in the drawing's coordinates. */
export interface Doing {
  /** What the hands hold on to, if anything: a wall (the level way out of it), a ceiling, or the rope (the way from the chest to its hold, of length 1). */
  readonly hold?: { readonly on: 'wall'; readonly out: readonly [number, number] }
    | { readonly on: 'ceiling' }
    | { readonly on: 'rope'; readonly up: readonly [number, number, number]; readonly isPulled: boolean };
  /** Aiming the crossbow along this yaw and pitch: the bow is in the paws, raised to the shoulder. */
  readonly aim?: { readonly yaw: number; readonly pitch: number };
  /** Something carried in front, in both paws. */
  readonly isCarrying?: boolean;
  /** Set for the one picture in which a bolt is loosed, or a thing thrown. */
  readonly shot?: boolean;
  readonly threw?: boolean;
  /** Set for the one picture in which it takes something it came for, which is put away at once. */
  readonly took?: boolean;
  /** Flying, its whole body turned about its middle, in radians: leaning over to its left, and its nose up. */
  readonly flies?: { readonly left: number; readonly up: number };
  /** What its face shows, in place of what comes of itself: for a cut, a briefing, or a guard that has seen it. */
  readonly feels?: Feeling;
  /** A clip of its own to play for as long as this is set, such as `sit`, for an animal that has it. One that does not go round stays at its end. */
  readonly play?: string;
  /** With `sit`: how high over its own place what it sits on is, in metres: 0 on the floor. As it is made, the movement is for a seat 0.46 m high. */
  readonly seat?: number;
  /** With `take`: how high the thing stands over the feet, in metres, from 0.6 to 0.9. */
  readonly tableAt?: number;
  /** With `glide` or `glide laden`: how far it banks, from -1 (to its right) to 1 (to its left). Only the wings and the head do: the body leans by other means. */
  readonly banks?: number;
  /** With `hug`: how much taller the other is than it, at the shoulder, in metres; less than none if it is shorter (`tallerBy` in `storybook/together.ts`). */
  readonly beside?: number;
  /** With `bonk`: how high over the feet, in metres, the helmet is that it comes down on, from 1.2 to 1.75 (`HELMETS` in `src/guards/storybook/holds.ts`). */
  readonly strikesAt?: number;
}

const limb = (swing: number, spread: number, bend: number): Limb => ({ swing, spread, bend });
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixLimb = (a: Limb, b: Limb, k: number): Limb => limb(mix(a.swing, b.swing, k), mix(a.spread, b.spread, k), mix(a.bend, b.bend, k));

/** A pose part of the way, `k` from 0 to 1, from one to another, joint by joint. */
export function mixPoses(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return {
    bob: mix(a.bob, b.bob, k), lean: mix(a.lean, b.lean, k), roll: mix(a.roll, b.roll, k), twist: mix(a.twist, b.twist, k),
    breath: mix(a.breath, b.breath, k),
    head: { pitch: mix(a.head.pitch, b.head.pitch, k), yaw: mix(a.head.yaw, b.head.yaw, k), roll: mix(a.head.roll, b.head.roll, k) },
    arms: [mixLimb(a.arms[0], b.arms[0], k), mixLimb(a.arms[1], b.arms[1], k)],
    legs: [mixLimb(a.legs[0], b.legs[0], k), mixLimb(a.legs[1], b.legs[1], k)],
    tail: { sway: mix(a.tail.sway, b.tail.sway, k), lift: mix(a.tail.lift, b.tail.lift, k), curl: mix(a.tail.curl, b.tail.curl, k) },
    ears: [
      { back: mix(a.ears[0].back, b.ears[0].back, k), turn: mix(a.ears[0].turn, b.ears[0].turn, k) },
      { back: mix(a.ears[1].back, b.ears[1].back, k), turn: mix(a.ears[1].turn, b.ears[1].turn, k) },
    ],
    cloak: mix(a.cloak, b.cloak, k),
    bow: mix(a.bow, b.bow, k),
    bowPitch: mix(a.bowPitch, b.bowPitch, k),
    grip: { wall: mix(a.grip.wall, b.grip.wall, k), ceiling: mix(a.grip.ceiling, b.grip.ceiling, k), rope: mix(a.grip.rope, b.grip.rope, k) },
    fidget: mix(a.fidget, b.fidget, k),
  };
}

/**
 * Climbing a wall it faces, `cycle` from 0 to 1 for a reach of each paw. The paws reach up in turn, the knees go out to
 * the sides (a frog's, so that they stay off the wall), the head is up and to one side, and the tail swings for balance.
 */
export function wallPose(base: Pose, cycle: number): Pose {
  const s = Math.sin(cycle * 2 * Math.PI);
  return {
    ...base,
    bob: 0, lean: -0.05, roll: 0.04 * s, twist: 0.08 * s,
    head: { pitch: 0.75, yaw: 0.45, roll: 0 },
    arms: [limb(2.55 + 0.3 * s, 0.35, 0.75 - 0.35 * s), limb(2.55 - 0.3 * s, 0.35, 0.75 + 0.35 * s)],
    legs: [limb(0.25 - 0.2 * s, 0.8, 1.0 - 0.4 * s), limb(0.25 + 0.2 * s, 0.8, 1.0 + 0.4 * s)],
    tail: { sway: 0.55 * s, lift: 0.35, curl: 0.35 },
    ears: [{ back: 0.45, turn: 0.2 }, { back: 0.45, turn: 0.2 }],
    cloak: 0.05,
    bow: 0,
    grip: { wall: 1, ceiling: 0, rope: 0 },
  };
}

/**
 * Hanging from a ceiling by the paws and going along it, `cycle` from 0 to 1 for a step of each paw, paw over paw: the
 * arms up, the legs drawn up, the head ducked and the ears flat, so that nothing is in the ceiling.
 */
export function ceilingPose(base: Pose, cycle: number, moving: number): Pose {
  const s = Math.sin(cycle * 2 * Math.PI) * moving;
  return {
    ...base,
    bob: 0, lean: 0.05, roll: 0.05 * s, twist: 0,
    head: { pitch: -0.45, yaw: 0, roll: 0 },
    arms: [limb(Math.PI - 0.3 - 0.25 * s, 0.22, 1.15 + 0.2 * Math.max(0, s)), limb(Math.PI - 0.3 + 0.25 * s, 0.22, 1.15 + 0.2 * Math.max(0, -s))],
    legs: [limb(0.7 + 0.15 * s, 0.12, 1.4), limb(0.7 - 0.15 * s, 0.12, 1.4)],
    tail: { sway: 0.25 * s, lift: 0.05, curl: 0.3 },
    ears: [{ back: 1.1, turn: 0.1 }, { back: 1.1, turn: 0.1 }],
    cloak: 0,
    bow: 0,
    grip: { wall: 0, ceiling: 1, rope: 0 },
  };
}

/**
 * On the rope: the arms up it, paw over paw as it climbs (`cycle`), the legs together and bent round it, and the body
 * hanging along it. `up` is the way to the hold, in the fox's own frame: to its right, up, and ahead. Pulled in by the
 * hook, the legs trail.
 */
export function ropePose(base: Pose, cycle: number, moving: number, up: readonly [number, number, number], isPulled: boolean): Pose {
  const s = Math.sin(cycle * 2 * Math.PI) * moving;
  const [right, height, ahead] = up;
  // The body hangs along the rope: leaning towards where it goes, and rolled towards its side.
  const lean = Math.atan2(ahead, Math.max(0.2, height));
  const roll = -Math.atan2(right, Math.max(0.2, height));
  return {
    ...base,
    bob: 0, lean: lean * 0.8, roll: roll * 0.8, twist: 0,
    head: { pitch: 0.4, yaw: 0, roll: 0 },
    arms: [limb(Math.PI - 0.15 + 0.3 * s, 0.05, 0.35 - 0.25 * s), limb(Math.PI - 0.15 - 0.3 * s, 0.05, 0.35 + 0.25 * s)],
    legs: isPulled
      ? [limb(-0.15, 0.03, 0.35), limb(0.1, 0.03, 0.6)]
      : [limb(0.65, -0.06, 1.15), limb(0.55, -0.06, 1.25)],
    tail: { sway: base.tail.sway * 0.5, lift: isPulled ? 0.6 : 0.15, curl: 0.25 },
    ears: [{ back: 0.35, turn: 0.15 }, { back: 0.35, turn: 0.15 }],
    cloak: isPulled ? 0.7 : 0.1,
    bow: 0,
    grip: { wall: 0, ceiling: 0, rope: 1 },
  };
}

/**
 * Pulling up over a ledge, `done` from 0 to 1: the paws press down on the top, a knee comes up over the edge, and the
 * body rises out of a crouch to stand.
 */
export function ledgePose(base: Pose, done: number): Pose {
  const up = Math.sin(Math.min(1, done) * Math.PI);
  return {
    ...base,
    bob: -0.08 * (1 - done), lean: 0.6 * up, roll: 0,
    head: { pitch: 0.3 * up, yaw: 0, roll: 0 },
    arms: [limb(0.9 - 0.6 * done, 0.25, 1.3 * (1 - done)), limb(0.9 - 0.6 * done, 0.25, 1.3 * (1 - done))],
    legs: [limb(1.3 * up, 0.15, 1.8 * up), limb(0.3 * up, 0.05, 0.6 * up)],
    tail: { ...base.tail, lift: 0.6 * up + base.tail.lift * (1 - up) },
    cloak: 0.3 * up,
    bow: 0,
  };
}

/**
 * Aiming the crossbow, raised to the right shoulder along `pitch` (radians up): the right paw at the grip, the left under
 * the bow, the head down to the stock, and the bow in the paws. `kick` from 0 to 1 is the shot just loosed.
 */
export function aimPose(base: Pose, pitch: number, kick: number): Pose {
  return {
    ...base,
    lean: base.lean * 0.3 + 0.05 + 0.08 * kick,
    twist: -0.25,
    head: { pitch: pitch * 0.8 - 0.1, yaw: 0.3, roll: 0.15 },
    arms: [limb(1.45 + pitch - 0.1 * kick, -0.4, 0.35), limb(1.2 + pitch - 0.15 * kick, -0.15, 1.1)],
    ears: [{ back: 0.25 + 0.3 * kick, turn: 0.1 }, { back: 0.25 + 0.3 * kick, turn: 0.1 }],
    bow: 1,
    bowPitch: pitch + 0.12 * kick,
  };
}

/** Carrying something in front in both paws: the elbows bent, the paws together before the chest. */
export function carryPose(base: Pose): Pose {
  return { ...base, arms: [limb(0.85, -0.3, 1.0), limb(0.85, -0.3, 1.0)], bow: 0 };
}

/** Throwing, `done` from 0 to 1: the right paw back, then over and forward, the body turning with it. */
export function throwPose(base: Pose, done: number): Pose {
  const back = done < 0.35 ? done / 0.35 : 1 - (done - 0.35) / 0.65;
  const forward = done < 0.35 ? 0 : Math.min(1, (done - 0.35) / 0.3);
  return {
    ...base,
    twist: 0.4 * back - 0.35 * forward,
    lean: base.lean + 0.15 * forward,
    arms: [limb(0.6 * forward, -0.1, 0.6), limb(-1.0 * back + 2.4 * forward * (1 - back), 0.25, 1.4 * back + 0.2)],
    bow: 0,
  };
}
