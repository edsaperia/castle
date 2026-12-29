// The gaoler who sleeps lightly (docs/HEIST.md, *The jail*): from Belfry Crag on, whoever runs near his table, or walks
// close by it for long, rouses him. Creeping he never hears. He stirs first, and is asleep again if it is quiet; if not, he
// wakes and looks about, and if he sees anybody he has them up, which costs time. Then he takes it for a dream. How a
// gaoler sleeps and wakes is src/guards/gaoler.ts. Plain data.
import type { Gaoler } from '../guards/gaoler';
import type { DrawnCurtain, SunLine } from '../guards/live';
import type { Player } from '../player/movement';
import { BODY_HEIGHT, WALK_SPEED } from '../player/measures';
import { metres } from '../scale';

export const SLEEPER = {
  /** How soundly he sleeps where he can be woken. */
  soundness: 0.5,
  /** How far a run and a walk are heard, and how loud each is beside him, for each second. A walk past is nothing; about his table for long, it is something. */
  run: { heard: metres(9), loud: 1.1 },
  walk: { heard: metres(3.5), loud: 0.34 },
  /** How far he sees by his candle, and for how long he has to. */
  sees: metres(7),
  /** And in a room that is light, as Belfry Crag's top room: right across it. */
  seesInLight: metres(14),
  notices: 0.7,
  /** What being had up costs, in seconds. */
  costs: 12,
} as const;

/** A curtain that is brushed past swings, and the day comes in: that wakes who sleeps by day as a noise does (docs/ASLEEP.md). */
export const CURTAIN = {
  /** Brushed by whoever goes by it this near, faster than this, creeping or not. */
  near: metres(0.75),
  speed: 0.15,
  /** It swings for so long after, in seconds, and for each of those wakes them by so much. */
  swings: 1.6,
  light: 0.7,
} as const;

/** Whether a player brushes past a curtain. */
export function brushes({ from, to, floor }: Pick<DrawnCurtain, 'from' | 'to' | 'floor'>, { x, y, z, vx, vz }: Pick<Player, 'x' | 'y' | 'z' | 'vx' | 'vz'>): boolean {
  if (Math.hypot(vx, vz) < CURTAIN.speed || Math.abs(y - floor) > metres(1.5)) return false;
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const t = Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(from.x + dx * t - x, from.z + dz * t - z) < CURTAIN.near;
}

/** The line of sun between two curtains (docs/ASLEEP.md): whoever goes through it, creeping or not, makes it flicker, and the sleeper feels that. */
export const SUNBEAM = {
  /** So near its middle one is in it. */
  near: metres(0.3),
  /** Each time one steps into it, and for each second in it. Through it once is nothing; to and fro, or standing there, has them stir. */
  steps: 0.4,
  stands: 0.3,
} as const;

/** Whether a player stands in a line of sun: it falls as it goes, and is over their head by the window and in the floor further in. */
export function isInSun({ x, z, dx, dz, falls, low, high, reach }: SunLine, floor: number, player: Pick<Player, 'x' | 'y' | 'z'>): boolean {
  if (Math.abs(player.y - floor) > metres(1.5)) return false;
  const [ax, az] = [player.x - x, player.z - z];
  const along = ax * dx + az * dz;
  return along > 0 && along < reach && Math.abs(ax * dz - az * dx) < SUNBEAM.near && high - falls * along > player.y && low - falls * along < player.y + BODY_HEIGHT;
}

/** A moment of a room's curtains: those brushed past begin to swing, and how much that day, and the flicker of the line of sun wakes who sleeps there. */
export function stirCurtains(curtains: readonly DrawnCurtain[], player: Pick<Player, 'x' | 'y' | 'z' | 'vx' | 'vz'>, seconds: number): { light: number; isBrushed: boolean; isLit: boolean } {
  let [light, isBrushed, isLit] = [0, false, false];
  for (const one of curtains) {
    one.swings = Math.max(0, one.swings - seconds);
    if (brushes(one, player)) {
      isBrushed ||= one.swings === 0;
      one.swings = CURTAIN.swings;
    }
    if (one.swings > 0) light = Math.max(light, CURTAIN.light * seconds);
    const isIn = one.sun !== undefined && isInSun(one.sun, one.floor, player);
    if (isIn) {
      light += SUNBEAM.stands * seconds + (one.isIn ? 0 : SUNBEAM.steps);
      isLit ||= !one.isIn;
    }
    one.isIn = isIn;
  }
  return { light, isBrushed, isLit };
}

export type SleeperTells = 'stirs' | 'wakes' | 'sees';

/** What a footstep's noise is to him, a second of it, at so far off. */
export function footsteps({ vx, vz, standing, crouching }: Pick<Player, 'vx' | 'vz' | 'standing' | 'crouching'>, far: number): number {
  const speed = Math.hypot(vx, vz);
  if (!standing || crouching || speed < WALK_SPEED * 0.4) return 0;
  const { heard, loud } = speed > WALK_SPEED * 1.3 ? SLEEPER.run : SLEEPER.walk;
  return far < heard ? loud * (1 - far / heard) : 0;
}

export interface LightSleeper {
  /** What comes of a moment, with the player where they are; `isClear` is whether nothing stands between his eyes and them, and `isInHisRoom` that they are in the room where he sleeps, however long it is; `sees` is how far he does. */
  tick(seconds: number, gaoler: Gaoler, player: Player, isClear: () => boolean, isInHisRoom?: boolean, sees?: number): SleeperTells | undefined;
  reset(): void;
}

/**
 * `ears` is how sharp his are for a footstep, for a gaoler's 1. One with sharper ones hears how gently somebody goes, too: a
 * player who had slowed down woke him, being heard as loud as at a walk and for twice as long. And nothing is said of him to
 * one who can't see him.
 */
export function createLightSleeper(ears = 1): LightSleeper {
  let [was, seenFor, hasSeen] = ['asleep', 0, false];
  return {
    reset() { [was, seenFor, hasSeen] = ['asleep', 0, false]; },
    tick(seconds, gaoler, player, isClear, isInHisRoom = false, sees = SLEEPER.sees) {
      const { x, y, z } = gaoler.body;
      const isOnHisFloor = Math.abs(player.y - y) < metres(1.5);
      const far = Math.hypot(player.x - x, player.z - z);
      const gently = ears === 1 ? 1 : Math.min(1, Math.hypot(player.vx, player.vz) / WALK_SPEED) ** 2;
      const loud = isOnHisFloor ? footsteps(player, far) * seconds * ears * gently : 0;
      // Not through a wall, for whoever is told that he stirs is to see who it is.
      if (loud > 0 && isClear()) gaoler.hears(loud);
      const { state } = gaoler;
      const [before] = [was];
      was = state;
      // Far from him nothing is said of it: nobody is there to have done it, or to see it.
      const isNear = (isInHisRoom && ears === 1) || (isOnHisFloor && far < SLEEPER.run.heard && (ears === 1 || isClear()));
      if (state === 'stirring' && before !== 'stirring') return isNear ? 'stirs' : undefined;
      if (state !== 'awake') return void (hasSeen = false);
      if (before !== 'awake') {
        seenFor = 0;
        return isNear ? 'wakes' : undefined;
      }
      if (hasSeen || !isOnHisFloor || far > sees || !isClear()) return void (seenFor = Math.max(0, seenFor - seconds));
      seenFor += seconds;
      if (seenFor < SLEEPER.notices) return undefined;
      hasSeen = true;
      return 'sees';
    },
  };
}

/** What is said of him: once as they come to him, and as he stirs, wakes and sees. */
export type SleeperSays = Readonly<Record<SleeperTells | 'near', string>>;
export const SLEEPER_SAYS = {
  near: 'This one sleeps lightly. So nobody runs.',
  nearSun: 'Asleep. So nobody runs, and nobody steps in that line of sun.',
  curtain: 'Mind the curtains. It is the day that wakes this one.',
  sun: 'Not through the line of sun. This one feels it flicker.',
  stirs: 'He stirs. We go softly.',
  stirsByDay: 'He stirs. That was the light on him. We keep out of it.',
  wakes: 'He’s awake! That wasn’t in the plan.',
  sees: 'He has seen us. A dream, he decides. It took a while.',
} as const;
/** And of a guard asleep on the floor of a house that is out (dozing.ts), the first time: he was left behind. */
export const LEFT_BEHIND_SAYS = { ...SLEEPER_SAYS, near: 'Somebody had to stay and guard the place. He’s asleep, so nobody runs.' } as const satisfies SleeperSays;
/** And of the goose who stayed when the rest went out on the lake. */
export const GOOSE_SAYS = {
  near: 'One of them didn’t go. She sleeps lightly, so nobody runs.',
  stirs: 'She stirs. We go softly.',
  wakes: 'She’s awake! And she’s a goose.',
  sees: 'She has seen us. A dream, she decides. It took a while.',
} as const satisfies SleeperSays;
/** And of a bear, asleep until spring. */
export const BEAR_SAYS = {
  near: 'Asleep until spring, this one. Unless somebody runs.',
  stirs: 'He grumbles, and dreams on. We go softly.',
  wakes: 'He’s awake! It isn’t spring.',
  sees: 'He has seen us. A dream, he decides. He has had longer ones.',
} as const satisfies SleeperSays;
/** And of a mouse in his own bed, whom nothing wakes. */
export const MOUSE_SAYS = { ...SLEEPER_SAYS, near: 'Fast asleep, and nothing wakes him. Look at the size of that bed.', stirs: 'He turns over, and that is all he does.' } as const satisfies SleeperSays;
