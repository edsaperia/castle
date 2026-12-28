// How the crew's animals move their bodies: plain numbers in, a pose out, with no drawing. The pose is a handful of joint angles that
// the drawing (`figure.ts`) only applies, so anything else (an ability that aims, climbs or carries) can set some of
// them in place of these with `pose(overrides)`.
//
// The fox moves just so. Another animal has `Habits`: its own stride, and its own way of standing, walking and falling.
//
// It turns to face the way it goes, strides at the walk and the jog, breathes and sways its tail and flicks an ear when
// still, throws its arms out when it falls and crouches when it lands.
import { aimPose, carryPose, ceilingPose, ledgePose, mixPoses, ropePose, throwPose, wallPose, type Doing } from './acts';
import { createRng } from '../rng';
import { metres, METRES_PER_UNIT } from '../scale';
import { FAST_SPEED, WALK_SPEED } from '../player/measures';
import type { Player } from '../player/movement';
import { createPerformer, type Performance, type Performer, type Repertoire, type Temper } from './storybook/performer';

/** Radians. Swing is forward, spread is out to the side, bend is at the elbow or the knee. */
export interface Limb { readonly swing: number; readonly spread: number; readonly bend: number }
/** Radians: laid back, and turned outwards. */
export interface Ear { readonly back: number; readonly turn: number }

export interface Pose {
  /** How far the hips are above where they rest, in grid units. */
  readonly bob: number;
  /** Radians the body leans forward from the hips, and to the left into a turn. */
  readonly lean: number;
  readonly roll: number;
  /** Radians the chest is turned to the left against the hips, as it is in a stride. */
  readonly twist: number;
  /** From -1, breathed out, to 1, breathed in. */
  readonly breath: number;
  /** Radians: up, to the left, and tipped to the left. */
  readonly head: { readonly pitch: number; readonly yaw: number; readonly roll: number };
  /** Left, then right. */
  readonly arms: readonly [Limb, Limb];
  readonly legs: readonly [Limb, Limb];
  /** Radians: to the left, up from hanging, and how much more each joint curls up than the one before. */
  readonly tail: { readonly sway: number; readonly lift: number; readonly curl: number };
  readonly ears: readonly [Ear, Ear];
  /** Radians the cloak lifts out behind. */
  readonly cloak: number;
  /** Where the crossbow is: 0 on the back, 1 in the paws; and in the paws, radians it is raised from level. */
  readonly bow: number;
  readonly bowPitch: number;
  /** From 0 to 1, how much it holds on to a wall, a ceiling or the rope, for the drawing to bring its paws to them. */
  readonly grip: { readonly wall: number; readonly ceiling: number; readonly rope: number };
  /** An animal's own small thing, from 0 to 1, such as a sniff. */
  readonly fidget: number;
  /** What an animal with a model file plays for this pose, and the pose it goes with: joints given in place of those are followed instead. */
  readonly performance?: Performance & { readonly of: Pose };
}

/** What an animal's own habits are told, besides the pose. Shares are from 0 to 1. */
export interface Moment {
  /** Seconds since it began. */
  readonly time: number;
  /** How much of a walk, and beyond that of the faster pace, it is at; and how much it stands still. */
  readonly move: number;
  readonly jog: number;
  readonly rest: number;
  /** How far through a stride, as an angle: at 0 the left leg comes through. */
  readonly angle: number;
  readonly falling: number;
  readonly crouched: number;
}
export interface Habits {
  /** The length of its stride, and how far its legs swing, as shares of the fox's: short legs take short, quick strides. */
  readonly stride: number;
  readonly swing: number;
  /** The clips it plays of its own, if it has them and they have come. */
  clips?(): Repertoire | undefined;
  /** What it feels in what it does, when it plays them. */
  readonly temper?: Temper;
  /** Its own way of standing, walking and falling, in place of the fox's, before any act of the paws. */
  own?(pose: Pose, now: Moment): Pose;
}
const AS_THE_FOX: Habits = { stride: 1, swing: 1 };

export interface Motion {
  /** The way it faces, in radians as a yaw: 0 is along -z, and it grows to the left. */
  readonly facing: number;
  /** How many times a foot has come down as it is drawn, for the sound of it. */
  readonly steps: number;
  /**
   * Lets `seconds` pass for a player in this state. `facing`, if it is given, is where it must face (in first
   * person, where the player looks); otherwise it turns to the way it goes, or to the wall it climbs or what it aims at.
   * `doing` is what the prototypes have its paws doing (`acts.ts`).
   */
  advance(player: Player, seconds: number, facing?: number, doing?: Doing): void;
  /** The pose now, with any joints given in place of the motion's own. */
  pose(overrides?: Partial<Pose>): Pose;
}

/** A full stride, left foot to left foot, at the walk and at the faster pace: 1.3 m and 2.2 m. */
const WALK_STRIDE = metres(1.3);
const JOG_STRIDE = metres(2.2);
/** Crouched: a short stride, and how far the hips and knees bend. */
const CROUCH_STRIDE = metres(0.9);
const CROUCH_BEND = 0.75;
/** The lengths of thigh and shin, for how far the hips drop when the knees bend. Kept with the fox's bones. */
export const THIGH = metres(0.4);
export const SHIN = metres(0.42);
/** Slower than this, it is standing. */
const STILL = metres(0.1);
/** How quickly it turns to its way: the share of the turn left after a second. */
const TURNING = Math.exp(-10);
/** Longer than this off the ground is a fall, not the top of a step. */
const FALL_AFTER = 0.15;
/** How long a landing takes to stand up from. */
const LANDING = 0.45;
/** Seconds of a breath, and of a sway of the tail. */
const BREATH = 3.6;
const TAIL_SWAY = 4.3;
/** How long an ear is laid back for in a twitch, and the shortest and longest waits between twitches. */
const TWITCH = 0.2;
const TWITCH_WAIT = [2.2, 5.5] as const;
/** How far the head turns towards where the camera looks, and the neck's own limit. */
const HEAD_FOLLOWS = 0.6;
const NECK = 0.7;
/** Climbing, the way covered for a reach of each paw; and how fast a hold or an act comes and goes, a share a second. */
const CLIMB_CYCLE = metres(0.9);
const BLEND = 5;
/** How long pulling up over a ledge, a throw and the kick of a shot take. */
const LEDGE = 0.55;
const THROW = 0.45;
const KICK = 0.25;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** `habits` can be asked for at each use, for a player who becomes another animal. */
export function createMotion(startFacing: number, habits: Habits | (() => Habits) = AS_THE_FOX, seed = 1): Motion {
  const now = typeof habits === 'function' ? habits : () => habits;
  let facing = startFacing;
  let lookYaw = startFacing;
  /** Seconds since it began: for breathing and swaying. */
  let time = 0;
  /** How far through a stride, from 0 to 1, and how fast it is going over the ground. */
  let [phase, speed, steps] = [0, 0, 0];
  /** Where it was at the last picture, and how fast it has really gone since, smoothed: a wall can hold it back. */
  let last: { x: number; z: number } | undefined;
  let gone = 0;
  /** How fast it is turning, smoothed, in radians a second to the left. */
  let turning = 0;
  /** Seconds off the ground, how fast it was last falling, and how much of a fall it is, 0 to 1, eased. */
  let [air, fallSpeed, falling] = [0, 0, 0];
  /** How hard the last landing was, 0 to 1, and how long ago. */
  let [impact, sinceLanding] = [0, LANDING];
  /** The ear twitches: which, from when, and when the next. */
  const rng = createRng(seed);
  let twitch: { ear: number; at: number; next: number } = { ear: 0, at: -1, next: TWITCH_WAIT[0] };
  let headYaw = 0;
  /** How far down into a crouch, 0 to 1, eased. */
  let low = 0;
  /** What the paws do now, and how much of each hold and act is in the pose, 0 to 1, eased. */
  let doing: Doing = {};
  const weight = { wall: 0, ceiling: 0, rope: 0, aim: 0, carry: 0 };
  /** Climbing: how far through a reach, and how fast it goes in any direction, smoothed. */
  let [climb, climbing] = [0, 0];
  let lastY: number | undefined;
  /** Seconds since pulling up over a ledge, a throw and a shot began. */
  let [sinceLedge, sinceThrow, sinceShot] = [LEDGE, THROW, KICK];
  let ropeUp: readonly [number, number, number] = [0, 1, 0];
  /** How much of a jump's rise is in the pose, 0 to 1, eased. */
  let rising = 0;
  /** For an animal with clips of its own, and how fast it goes up and to its left, smoothed. */
  let performer: { readonly of: Repertoire; readonly own: Performer } | undefined;
  let [riseRate, asideRate] = [0, 0];

  return {
    get facing() { return facing; },
    get steps() { return steps; },

    advance(player, seconds, fixed, act = {}) {
      time += seconds;
      const pace = Math.hypot(player.vx, player.vz);
      const ease = 1 - Math.exp(-15 * seconds);
      const rose = lastY === undefined ? 0 : player.y - lastY;
      const [goneX, goneZ] = last ? [player.x - last.x, player.z - last.z] : [0, 0];
      const isOverLedge = doing.hold?.on === 'wall' && !act.hold && player.standing && rose > metres(0.15);
      let landed: number | undefined;
      if (last && seconds > 0) {
        const level = Math.hypot(player.x - last.x, player.z - last.z);
        gone += (level / seconds - gone) * ease;
        climbing += (Math.hypot(level, rose) / seconds - climbing) * ease;
      } else if (!last) gone = pace;
      last = { x: player.x, z: player.z };
      lastY = player.y;
      // Off the wall and up on to its top in one go: pulling up over the ledge.
      if (isOverLedge) sinceLedge = 0;
      if (act.threw) sinceThrow = 0;
      if (act.shot) sinceShot = 0;
      [sinceLedge, sinceThrow, sinceShot] = [sinceLedge + seconds, sinceThrow + seconds, sinceShot + seconds];
      doing = act;
      const toward = (is: number, want: boolean) => is + ((want ? 1 : 0) - is) * (1 - Math.exp(-BLEND * seconds));
      weight.wall = toward(weight.wall, doing.hold?.on === 'wall');
      weight.ceiling = toward(weight.ceiling, doing.hold?.on === 'ceiling');
      weight.rope = toward(weight.rope, doing.hold?.on === 'rope');
      weight.aim = toward(weight.aim, doing.aim !== undefined);
      weight.carry = toward(weight.carry, doing.isCarrying === true && !doing.aim);
      if (doing.hold) climb = (climb + (climbing * seconds) / CLIMB_CYCLE) % 1;
      // The stride goes with the ground, never faster than the pace: a place given anew is not a stride.
      speed = Math.min(pace, gone);
      lookYaw = player.yaw;
      const before = facing;
      const hold = doing.hold;
      if (fixed !== undefined) facing = wrap(fixed);
      // To the wall it climbs, and to what it aims at, quickly.
      else if (hold?.on === 'wall') facing = wrap(facing + wrap(Math.atan2(hold.out[0], hold.out[1]) - facing) * (1 - (TURNING ** 2) ** seconds));
      else if (doing.aim) facing = wrap(facing + wrap(doing.aim.yaw - facing) * (1 - (TURNING ** 2) ** seconds));
      else if (pace > STILL) facing = wrap(facing + wrap(Math.atan2(-player.vx, -player.vz) - facing) * (1 - TURNING ** seconds));
      if (hold?.on === 'rope') {
        const [ux, uy, uz] = hold.up;
        const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
        ropeUp = [ux * cos - uz * sin, uy, -ux * sin - uz * cos];
      }
      if (seconds > 0) turning += (wrap(facing - before) / seconds - turning) * (1 - Math.exp(-12 * seconds));

      const jog = clamp((speed - WALK_SPEED) / (FAST_SPEED - WALK_SPEED), 0, 1);
      low += ((player.crouching ? 1 : 0) - low) * (1 - Math.exp(-8 * seconds));
      const stride = WALK_STRIDE + (JOG_STRIDE - WALK_STRIDE) * jog;
      const [phaseBefore, stepsBefore] = [phase, steps];
      phase += (speed * seconds) / (stride + (CROUCH_STRIDE - stride) * low) / now().stride;
      // A leg is furthest forward, and its foot comes down, a quarter and three quarters through.
      steps += Math.floor(phase * 2 + 0.5) - Math.floor(phaseBefore * 2 + 0.5);
      phase %= 1;

      // Holding on is not falling, and letting go is the start of a fall.
      if (player.standing || hold) {
        if (air > FALL_AFTER && !hold) {
          [impact, sinceLanding] = [clamp(-fallSpeed / metres(8), 0.25, 1), 0];
          landed = impact;
        }
        air = 0;
      } else {
        air += seconds;
        fallSpeed = player.vy;
      }
      sinceLanding += seconds;
      // Going up from a jump, it tucks; coming down, the arms go out as in any fall.
      rising += ((!player.standing && !hold && player.vy > 0 ? 1 : 0) - rising) * (1 - Math.exp(-14 * seconds));
      falling += ((air > FALL_AFTER && player.vy <= 0 ? 1 : 0) - falling) * (1 - Math.exp(-10 * seconds));

      // An ear now and then, only while it stands; the other one sometimes.
      if (time >= twitch.next) {
        twitch = { ear: rng() < 0.5 ? 0 : 1, at: time, next: time + TWITCH_WAIT[0] + rng() * (TWITCH_WAIT[1] - TWITCH_WAIT[0]) };
      }
      const wantHead = speed > STILL ? 0 : clamp(wrap(lookYaw - facing), -NECK, NECK) * HEAD_FOLLOWS;
      headYaw += (wantHead - headYaw) * (1 - Math.exp(-6 * seconds));

      const clips = now().clips?.();
      if (!clips) performer = undefined;
      else if (performer?.of !== clips) performer = { of: clips, own: createPerformer(clips, seed, now().temper) };
      if (!performer || seconds <= 0) return;
      const [sinF, cosF] = [Math.sin(facing), Math.cos(facing)];
      if (!isOverLedge) {
        riseRate += (rose / seconds - riseRate) * ease;
        asideRate += ((goneZ * sinF - goneX * cosF) / seconds - asideRate) * ease;
      }
      const performed = performer.own.steps;
      performer.own.advance({
        seconds, speed: hold?.on === 'ceiling' ? Math.min(gone, WALK_SPEED) : speed, rise: riseRate, aside: asideRate, turning,
        lookLeft: wrap(lookYaw - facing), lookUp: player.pitch, standing: player.standing, crouching: player.crouching === true, fallSpeed: player.vy,
        // The rope's way by the way it faces: to its right, up and ahead.
        doing: hold?.on === 'rope' ? { ...act, hold: { ...hold, up: ropeUp } } : act,
        ...(landed !== undefined && { landed }),
        // How far that was, the way it faces: to its right, up and back.
        ...(isOverLedge && { overLedge: [(goneX * cosF - goneZ * sinF) * METRES_PER_UNIT, rose * METRES_PER_UNIT, (goneX * sinF + goneZ * cosF) * METRES_PER_UNIT] as const }),
      });
      steps = stepsBefore + performer.own.steps - performed;
    },

    pose(overrides = {}) {
      const move = clamp(speed / WALK_SPEED, 0, 1);
      const jog = clamp((speed - WALK_SPEED) / (FAST_SPEED - WALK_SPEED), 0, 1);
      const rest = 1 - move;
      const angle = phase * 2 * Math.PI;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];

      // The stride: legs swing opposite, the knee bends as the leg comes through, arms swing against the legs.
      const { swing: swings, own: ownWay } = now();
      const legSwing = swings * move * (0.42 + 0.3 * jog) * (1 - 0.4 * low) * sin;
      const knee = (s: number) => move * (0.12 + (0.45 + 0.65 * jog) * Math.max(0, s));
      const armSwing = move * (0.32 + 0.35 * jog);
      const elbow = 0.12 + move * (0.15 + 1.1 * jog);
      const breath = Math.sin((time / BREATH) * 2 * Math.PI);

      // The landing: down fast, up again more slowly. Hips, knees and ankles bend together.
      const crouch = sinceLanding < LANDING
        ? impact * (sinceLanding < 0.08 ? smooth(sinceLanding / 0.08) : 1 - smooth((sinceLanding - 0.08) / (LANDING - 0.08)))
        : 0;
      const squat = crouch * 0.75;
      // Crouched, the hips and knees bend as in a landing, and stay bent.
      const bent = CROUCH_BEND * low;
      const drop = (THIGH + SHIN) * (1 - Math.cos(squat + bent));

      const flick = (ear: number) => (twitch.ear === ear && time - twitch.at < TWITCH ? Math.sin(((time - twitch.at) / TWITCH) * Math.PI) : 0);
      const ear = (side: number): Ear => ({
        back: 0.1 + 0.25 * move + 0.25 * jog + 0.5 * falling + 0.2 * low + 0.75 * rest * flick(side),
        turn: 0.12 + 0.05 * Math.sin(time * 0.9 + side * 2),
      });

      const limb = (swing: number, spread: number, bend: number): Limb => ({ swing, spread, bend });
      const fall = falling;
      /** The walk's pose with the jump's tuck, then each hold and act blended in by how much of it there is now. */
      const acting = (walking: Pose): Pose => {
        let pose = walking;
        if (rising > 0.001) {
          pose = mixPoses(pose, {
            ...pose, lean: 0.15, bob: 0,
            arms: [limb(0.9, 0.3, 0.9), limb(0.9, 0.3, 0.9)],
            legs: [limb(1.0, 0.05, 1.5), limb(0.6, 0.05, 1.1)],
            tail: { ...pose.tail, lift: 0.9 }, ears: [{ back: 0.5, turn: 0.1 }, { back: 0.5, turn: 0.1 }],
          }, rising);
        }
        const moving = clamp(climbing / metres(0.4), 0, 1);
        if (weight.wall > 0.001) pose = mixPoses(pose, wallPose(pose, climb), smooth(weight.wall));
        if (weight.ceiling > 0.001) pose = mixPoses(pose, ceilingPose(pose, climb, moving), smooth(weight.ceiling));
        const rope = doing.hold?.on === 'rope' ? doing.hold : undefined;
        if (weight.rope > 0.001) pose = mixPoses(pose, ropePose(pose, climb, moving, ropeUp, rope?.isPulled ?? false), smooth(weight.rope));
        if (sinceLedge < LEDGE) pose = mixPoses(pose, ledgePose(pose, sinceLedge / LEDGE), Math.min(1, (LEDGE - sinceLedge) / 0.12));
        if (weight.carry > 0.001) pose = mixPoses(pose, carryPose(pose), smooth(weight.carry));
        if (weight.aim > 0.001) pose = mixPoses(pose, aimPose(pose, doing.aim?.pitch ?? 0, Math.max(0, 1 - sinceShot / KICK)), smooth(weight.aim));
        if (sinceThrow < THROW) pose = mixPoses(pose, throwPose(pose, sinceThrow / THROW), Math.min(1, (THROW - sinceThrow) / 0.1));
        return pose;
      };
      const own: Pose = {
        bob: move * (metres(0.025) + metres(0.04) * jog) * (Math.abs(cos) * 2 - 1) * (1 - fall) - drop + rest * metres(0.004) * breath,
        lean: move * (0.05 + 0.22 * jog) + crouch * 0.35 + 0.45 * low - fall * 0.1,
        roll: clamp(turning * 0.05 * (0.3 + move + jog), -0.3, 0.3) + rest * 0.02 * Math.sin((time / 7) * 2 * Math.PI),
        twist: move * 0.14 * sin,
        breath,
        head: { pitch: -move * 0.05 + crouch * 0.2 + fall * 0.2 + 0.35 * low, yaw: headYaw, roll: 0 },
        arms: [
          limb(-armSwing * sin * (1 - fall) + fall * 0.5 + crouch * 0.3 + 0.3 * low, 0.08 + fall * 1.1, elbow + fall * 0.3 + 0.5 * low),
          limb(armSwing * sin * (1 - fall) + fall * 0.4 + crouch * 0.3 + 0.3 * low, 0.08 + fall * 1.0, elbow + fall * 0.2 + 0.5 * low),
        ],
        legs: [
          limb(legSwing * (1 - fall) + fall * 0.4 + squat + bent, 0.02, knee(cos) * (1 - fall) + fall * 0.7 + (squat + bent) * 2),
          limb(-legSwing * (1 - fall) - fall * 0.1 + squat + bent, 0.02, knee(-cos) * (1 - fall) + fall * 0.2 + (squat + bent) * 2),
        ],
        tail: {
          sway: rest * (0.3 * Math.sin((time / TAIL_SWAY) * 2 * Math.PI) + 0.08 * Math.sin(time * 1.7)) + move * 0.22 * Math.sin(angle + 0.8),
          lift: 0.45 + 0.15 * move + 0.45 * jog + 0.7 * fall - crouch * 0.2 - 0.15 * low,
          curl: 0.25 + rest * 0.08 * Math.sin(time * 1.1) - 0.15 * jog,
        },
        ears: [ear(0), ear(1)],
        cloak: 0.06 + 0.2 * move + 0.5 * jog + 0.9 * fall + move * 0.06 * Math.sin(angle * 2) + 0.5 * rising,
        bow: 0,
        bowPitch: 0,
        grip: { wall: 0, ceiling: 0, rope: 0 },
        fidget: 0,
      };
      const moment: Moment = { time, move, jog, rest, angle, falling, crouched: low };
      const of = acting(ownWay ? ownWay(own, moment) : own);
      return { ...of, ...(performer && { performance: { ...performer.own.performance, of } }), ...overrides };
    },
  };
}
