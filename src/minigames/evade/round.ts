// A guard's round in the scene past the guards: up and down a line, standing at each end and looking about. It is the same
// each time, so that it can be watched and learnt. Plain data and one function of the time.
import type { GuardBody } from '../../guards/guards';
import { facing, turnBetween, yawTowards } from '../../guards/senses';
import { EVADE } from './measures';

export interface Spot { readonly x: number; readonly y: number; readonly z: number }

/** One end of a round: where he stands, which way he looks from there, and for how long. */
export interface Post extends Spot { readonly yaw: number; readonly stands: number }

export interface GuardRound {
  readonly posts: readonly [Post, Post];
  readonly pace: number;
}

export interface Pose extends Spot {
  /** The way his body faces, and how far his head is turned from it. He sees the way his head points. */
  readonly yaw: number;
  readonly head: number;
  readonly speed: number;
  /** How far he has walked, in steps, for his legs. */
  readonly stride: number;
}

/** Steps for each grid unit walked. */
const STEPS = 2.7;

/** The parts of a round in turn: standing at one end, turning about, walking to the other, turning to look; and back. */
function partsOf({ posts, pace }: GuardRound) {
  return [0, 1].flatMap((i) => {
    const [from, to] = [posts[i], posts[1 - i]];
    const along = yawTowards(from, to);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const turn = (a: number, b: number) => Math.max(0.2, Math.abs(turnBetween(a, b)) / EVADE.turns);
    return [
      { kind: 'stand' as const, from, to, a: from.yaw, b: from.yaw, seconds: from.stands },
      { kind: 'turn' as const, from, to: from, a: from.yaw, b: along, seconds: turn(from.yaw, along) },
      { kind: 'walk' as const, from, to, a: along, b: along, seconds: length / pace },
      { kind: 'turn' as const, from: to, to, a: along, b: to.yaw, seconds: turn(along, to.yaw) },
    ];
  });
}

/** How long a round takes before it begins again. */
export const lengthOf = (round: GuardRound): number => partsOf(round).reduce((sum, { seconds }) => sum + seconds, 0);

/** Where he is `time` seconds into his rounds, whichever of them it is. */
export function poseAt(round: GuardRound, time: number): Pose {
  const parts = partsOf(round);
  const whole = parts.reduce((sum, { seconds }) => sum + seconds, 0);
  const walked = parts.reduce((sum, { kind, seconds }) => sum + (kind === 'walk' ? seconds * round.pace * STEPS : 0), 0);
  let left = ((time % whole) + whole) % whole;
  let stride = Math.floor(time / whole) * walked;
  for (const { kind, from, to, a, b, seconds } of parts) {
    const k = Math.min(1, left / seconds);
    if (left > seconds) {
      left -= seconds;
      if (kind === 'walk') stride += seconds * round.pace * STEPS;
      continue;
    }
    if (kind === 'walk') return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k, yaw: a, head: 0, speed: round.pace, stride: stride + left * round.pace * STEPS };
    if (kind === 'turn') {
      // The head goes first, and the body after it.
      const way = turnBetween(a, b);
      const ease = k * k * (3 - 2 * k);
      return { ...from, yaw: a + way * ease, head: way * 0.35 * Math.sin(Math.PI * k), speed: 0, stride };
    }
    // Looking about, and straight ahead again before he turns.
    const sweeps = Math.max(1, Math.round(seconds / EVADE.headSweep));
    return { x: from.x, y: from.y, z: from.z, yaw: a, head: EVADE.headTurn * Math.sin(2 * Math.PI * k * sweeps), speed: 0, stride };
  }
  return { ...round.posts[0], head: 0, speed: 0, stride };
}

/** The guards of a scene so many seconds before it begins, for whoever sees them through a gap: on their rounds, and troubled by nothing. */
export const guardsOnRound = ({ guards, begins, dinner }: { readonly guards: readonly GuardRound[]; readonly begins: number; readonly dinner?: string }, seconds: number): GuardBody[] => guards.map((round) => {
  const { x, y, z, yaw, head, stride, speed } = poseAt(round, begins + seconds);
  return { x, y, z, yaw, head, stride, speed, ...(dinner && { hasNapkin: true }), state: 'patrolling', awareness: 0, down: 0, hasLantern: true };
});

/** Which way he looks. */
export const lookOf = ({ yaw, head }: Pose): number => yaw + head;
export const wayOf = (pose: Pose) => facing(lookOf(pose));
