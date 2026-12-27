// What is to be heard of the player, worked out from what they do: plain data in, plain data out. A foot is heard as it comes
// down, as loud as it is hard, on what it comes down on; a landing as hard as the fall; the hook, the bow and what is
// picked up as they happen. `world.ts` plays what this gives.
import type { Doing } from '../crew/acts';
import { createRng } from '../rng';
import type { EffectName, Surface } from './effects';
import type { Spot } from './places';

/** One sound, now or a little later: its loudness as a multiple of its own, and how fast it is played, which is its pitch. */
export interface Heard {
  readonly name: EffectName;
  readonly loud: number;
  readonly pitch: number;
  /** Seconds from now. */
  readonly after?: number;
}

/** One that comes from somewhere: `near` is how far off it is still as loud as close by, for what has to be heard from far. */
export interface HeardAt extends Heard {
  readonly at?: Spot;
  readonly near?: number;
  /** Where it is heard no more, if nearer than most. */
  readonly far?: number;
  /** The room it is in, or null outside: a wall between takes most of it. Without it, none is thought of. */
  readonly room?: string | null;
}

/** What each of the crew sounds like on their feet, against the fox. */
export interface Tread { readonly loud: number; readonly pitch: number; /** How much of their claws is heard on hard floors. */ readonly claws: number }
export const TREADS: Readonly<Record<string, Tread>> = {
  fox: { loud: 1, pitch: 1, claws: 0.12 },
  mouse: { loud: 0.6, pitch: 1.4, claws: 0.22 },
  bat: { loud: 0.75, pitch: 1.16, claws: 0.35 },
  dachshund: { loud: 1.1, pitch: 0.86, claws: 0.55 },
};

/** How loud a step is, by how it is taken. A guard hears the same: running carries, and creeping hardly does (src/guards/tuning.ts). */
export const PACES = { creeping: 0.22, walking: 0.5, running: 1.15 } as const;

export interface Moment {
  readonly seconds: number;
  readonly animal: string;
  /** Where the feet are, in grid units, y up. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  /** How many times a foot has come down, as drawn (src/crew/motion.ts), and how fast they go, in grid units a second. */
  readonly steps: number;
  readonly speed: number;
  readonly standing: boolean;
  readonly crouching: boolean;
  /** Up is above 0. */
  readonly vy: number;
  readonly surface: Surface;
  readonly doing: Doing;
}

/** Walking no faster than this is walking. */
const RUNS = 1.1;
const STANDS_STILL = 0.12;
/** So long off the ground is a fall or a jump, not a step down. */
const OFF = 0.18;
/** So far along a wall for each reach of a paw. */
const REACH = 0.32;
const HARD: ReadonlySet<Surface> = new Set(['stone', 'tile', 'wood']);

export function createEars(seed = 1): (moment: Moment) => Heard[] {
  const rng = createRng(seed);
  const vary = (by: number) => 1 + by * (2 * rng() - 1);
  let before: Moment | undefined;
  let [air, fell, climbed, swung] = [0, 0, 0, 0];

  return (now) => {
    const last = before;
    before = now;
    if (!last) return [];
    const heard: Heard[] = [];
    const tread = TREADS[now.animal] ?? TREADS.fox;
    const add = (name: EffectName, loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * vary(0.12), pitch: pitch * vary(0.05), ...(after === undefined ? {} : { after }) });
    const moved = Math.hypot(now.at.x - last.at.x, now.at.y - last.at.y, now.at.z - last.at.z);
    // Put somewhere else, or a new castle: nothing of that is heard.
    if (moved > 1.5) {
      [air, fell, climbed, swung] = [0, 0, 0, 0];
      return [];
    }
    const { hold } = now.doing;

    if (now.standing && !hold) {
      if (air > OFF) {
        const hard = Math.min(1, Math.max(0.25, fell / 4.5));
        add('landing', 0.35 + 0.9 * hard, tread.pitch);
        add(`step on ${now.surface}`, 0.8 * hard, tread.pitch);
      } else if (now.speed > STANDS_STILL && last.standing) {
        if (now.steps > last.steps) {
          const pace = PACES[now.crouching ? 'creeping' : now.speed > RUNS ? 'running' : 'walking'];
          add(`step on ${now.surface}`, pace * tread.loud, tread.pitch);
          if (HARD.has(now.surface)) add('claws', pace * tread.claws, tread.pitch);
          // Old boards give, now and then, however softly one goes.
          if (now.surface === 'wood' && rng() < 0.07) add('board creaks', 0.35 + 0.4 * pace, 1, 0.03);
        }
      }
    }
    if (now.standing || hold) [air, fell] = [0, 0];
    else {
      if (last.standing && now.vy > 0) add('jump', 0.6 * tread.loud, tread.pitch);
      air += now.seconds;
      fell = Math.max(0, -now.vy);
    }

    if (hold && hold.on !== 'rope') {
      climbed += moved;
      if (climbed > REACH) {
        climbed = 0;
        add('climbing', 0.6 * tread.loud, tread.pitch);
      }
    }
    if (hold?.on === 'rope') {
      if (last.doing.hold?.on !== 'rope') {
        add('hook thrown', 0.8);
        add('hook bites', 1, 1, 0.26);
        swung = 0;
      }
      swung += now.seconds;
      if (swung > 1.5) {
        swung = 0.5 * rng();
        add('rope creaks', 0.7);
      }
    }
    if (now.doing.shot) {
      add('bow looses', 1);
      // It is wound again at once.
      add('bow winds', 0.45, 1, 0.2);
    }
    if (now.doing.isCarrying && !last.doing.isCarrying) add('taken', 0.8);
    if (!now.doing.isCarrying && last.doing.isCarrying && !now.doing.threw) add('put down', 0.7);
    return heard;
  };
}
