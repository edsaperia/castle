// The gaoler at the dungeon's table (docs/GUARDS.md, *The gaoler*): asleep, unless somebody makes a noise. Plain data, no
// drawing: a scene tells him what he hears and what is done to him, and `body` is what is drawn. What comes of his waking
// is the scene's to say.
import type { Spot } from '../castle/dungeon';
import type { GuardBody } from './guards';
import { metres } from '../scale';

export type GaolerState = 'asleep' | 'stirring' | 'awake' | 'up' | 'down';

export interface Gaoler {
  readonly state: GaolerState;
  /** Whether any noise wakes him, or he only stirs. */
  readonly canWake: boolean;
  /** How near he is to waking, 0 to 1. */
  readonly roused: number;
  /** Whether the keys are on his belt. */
  readonly hasKeys: boolean;
  readonly body: GuardBody;
  /** A noise, as loud as he has it at his table, 0 to 1. Noises add up, and are forgotten in a while. */
  hears(loud: number): void;
  /** Turns over of himself, with nothing heard, and is no nearer to waking. */
  stirs(): void;
  /** Sleeps lightly from now on, however soundly until then: what he slept over has been taken from him. As he stirs there is a moment to stop in, for a stranger who slowed at once was heard all the same (#569). */
  lightens(): void;
  /** Up, and content that it was nothing: he is soon off again. */
  settles(): void;
  /** By hand from behind, or by something dropped: he sleeps on, and nothing wakes him. */
  knockDown(): void;
  takeKeys(): void;
  /** Up from his stool, if he is awake. He then stands where the dungeon has him, and is any guard. */
  rise(): void;
  tick(seconds: number): void;
  reset(): void;
}

export interface GaolerSetting {
  /** Where the dungeon has him: behind his stool, facing his table. */
  readonly at: Spot;
  /** How soundly he sleeps, 0 to 1. At 1 nothing wakes him: he only stirs. */
  readonly soundness: number;
  readonly hasKeys?: boolean;
  /** How he sleeps: at a table, unless it is said. */
  readonly how?: HowAsleep;
  /** Without a halberd: a guest, and no guard. */
  readonly isUnarmed?: boolean;
}

/** How one of a house sleeps, by the names of his movements: asleep, disturbed, woken, and off again. */
export interface HowAsleep { readonly asleep: string; readonly stirs: string; readonly wakes: string; readonly nods: string; /** How far he turns to and fro as he is disturbed, where no movement of his shows that. */ readonly sways?: number; readonly isAtTable?: true; /** Awake he sits, for which his feet are so far below what he lies on, in metres. */ readonly sinks?: number }
export const HOW_ASLEEP = {
  /** On a stool, his head on the table. */
  seated: { asleep: 'seated asleep', stirs: 'stirs', wakes: 'snorts', nods: 'nods off', isAtTable: true },
  /** Flat on his back, on a floor or a bed. Woken, he is on his feet beside himself. */
  lying: { asleep: 'asleep', stirs: 'asleep', wakes: 'get up', nods: 'fall', sways: 0.12 },
  /** In a bed, on their front and the wrong way round. Woken they sit up in it, their legs under the covers. */
  inBed: { asleep: 'asleep', stirs: 'asleep', wakes: 'snorts', nods: 'asleep', sways: 0.1, sinks: 0.42 },
  /** The same, in a very small bed. */
  onBack: { asleep: 'asleep', stirs: 'asleep', wakes: 'get up', nods: 'fall', sways: 0.12 },
  /** The bats, upside down from a bar. */
  hanging: { asleep: 'asleep hanging', stirs: 'asleep hanging', wakes: 'habit', nods: 'asleep hanging', sways: 0.35 },
  /** A goose on a cushion, her head back under her wing. She has no movements of these names: they are for her voice (docs/SOUNDS.md), and she is drawn by herself. */
  curled: { asleep: 'seated asleep', stirs: 'stirs', wakes: 'snorts', nods: 'nods off', sways: 0.1 },
} as const satisfies Record<string, HowAsleep>;

/** Sitting up, or lying down again, takes so long. */
const SITS_UP = 0.35;
/** How soundly one sleeps who can be woken (`SLEEPER.soundness`). */
const LIGHTLY = 0.5;
/** He stirs at half of what wakes him. */
const STIRS_AT = 0.5;
/** How much of a noise he forgets in a second. */
const FORGETS = 0.12;
/** As long as his movements of those names take (art/guards/moves.py). */
export const GAOLER_TAKES = { stirs: 2.4, snorts: 1.5, 'nods off': 2.6, slumps: 0.5, rises: 1 } as const;
/** Awake, with nothing to hear, he is asleep again after so long. */
const NODS_AFTER = 9;
/** Content that it was a dream, after so long; and so long is nothing more counted as he stirs, once he has been robbed. */
const [SETTLES, GRACE] = [2, 1.2];

/** What the page tells of a noise, as a `heist-noise` event's detail: where it was, and how far it is heard, in grid units. */
export interface Noise {
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly carries: number;
  /** Whether it gets to somebody at a place at all, where a wall is to keep it from them. */
  readonly reaches?: (to: { readonly x: number; readonly y: number; readonly z: number }) => boolean;
}

/** How loud a noise is to somebody at a place: 1 beside them, 0.4 at the end of its reach, and beyond that nothing. */
export function loudnessOf({ at, carries, reaches }: Noise, to: { readonly x: number; readonly y: number; readonly z: number }): number {
  const far = Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z);
  return far < carries && (reaches?.(to) ?? true) ? 1 - (0.6 * far) / carries : 0;
}

export function createGaoler({ at, soundness, hasKeys: carries = false, how = HOW_ASLEEP.seated, isUnarmed = false }: GaolerSetting): Gaoler {
  let state: GaolerState = 'asleep';
  let clip: string = how.asleep;
  let [roused, since, hasKeys, sleeps, grace] = [0, 0, carries, soundness, 0];
  /** How far he has sat up, 0 to 1. */
  let sat = 0;
  const go = (to: GaolerState, does: string) => { [state, clip, since] = [to, does, 0]; };
  return {
    get state() { return state; },
    get canWake() { return sleeps < 1; },
    lightens() { [sleeps, grace] = [Math.min(sleeps, LIGHTLY), GRACE]; },
    settles() { if (state === 'awake') since = Math.max(since, NODS_AFTER - SETTLES); },
    get roused() { return roused; },
    get hasKeys() { return hasKeys; },
    get body(): GuardBody {
      return {
        x: at.x, y: at.y - metres(how.sinks ?? 0) * sat, z: at.z, yaw: at.yaw + (state === 'stirring' ? (how.sways ?? 0) * Math.sin(since * 7) * (1 - since / GAOLER_TAKES.stirs) : 0), state: state === 'down' ? 'stunned' : 'patrolling', awareness: roused, stride: 0, speed: 0, down: 0,
        hasLantern: false, isByCandle: how.isAtTable ?? false, isBareheaded: true, ...((isUnarmed || !how.isAtTable) && { isUnarmed: true }), hasKeys, act: { clip },
      };
    },
    hears(loud) {
      if (state === 'up' || state === 'down') return;
      if (state === 'awake') { if (loud > 0 && since < NODS_AFTER - SETTLES) since = Math.min(since, GAOLER_TAKES.snorts); return; }
      if (state === 'stirring' && since < grace) return;
      // The sounder he sleeps, the less of it he has; a crash beside him stirs anybody, but one who sleeps like a stone never wakes.
      const most = sleeps >= 1 ? STIRS_AT + 0.25 : 1;
      roused = Math.min(most, roused + Math.max(0, loud) * Math.max(0.6, 1.25 - sleeps));
      if (roused >= 1) go('awake', how.wakes);
      else if (roused >= STIRS_AT && state === 'asleep') go('stirring', how.stirs);
    },
    stirs() { if (state === 'asleep') go('stirring', how.stirs); },
    knockDown() { if (state !== 'down') go('down', state === 'awake' ? 'slumps' : state === 'up' ? 'fall' : how.asleep); },
    takeKeys() { hasKeys = false; },
    rise() { if (state === 'awake') go('up', 'rises'); },
    tick(seconds) {
      since += seconds;
      sat = Math.min(1, Math.max(0, sat + (state === 'awake' ? seconds : -seconds) / SITS_UP));
      if (state === 'asleep' || state === 'stirring') roused = Math.max(0, roused - FORGETS * seconds);
      // Stirred, he is asleep again; if the noise goes on he wakes the next time.
      if (state === 'stirring' && since >= GAOLER_TAKES.stirs) go('asleep', how.asleep);
      if (state === 'awake' && since >= NODS_AFTER) { go('asleep', how.nods); roused = 0; }
    },
    reset() {
      go('asleep', how.asleep);
      sat = 0;
      [roused, hasKeys, sleeps, grace] = [0, carries, soundness, 0];
    },
  };
}
