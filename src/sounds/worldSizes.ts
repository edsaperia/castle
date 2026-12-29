// What `worldWorker.ts` makes and `world.ts` plays.
import { mapped, type EffectName, type LoopName } from './effects';

type Samples = Float32Array<ArrayBuffer>;
/** What the worker is asked to make, and the mixer's sampling rate if the echo is wanted, which has to have it. */
export interface WorldAsked { readonly effects: readonly EffectName[]; readonly loops: readonly LoopName[]; readonly echoAt?: number }
export interface WorldMade {
  readonly effects: Partial<Record<EffectName, Samples[]>>;
  readonly loops: Partial<Record<LoopName, Samples>>;
  /** The room's, only when it is asked for. */
  readonly echo?: [Samples, Samples];
}

/** How loud each is close by, in decibels: its highest point for one sound, its average for a loop. */
export const EFFECT_LEVELS: Readonly<Record<EffectName, number>> = {
  'step on stone': -13, 'step on tile': -12, 'step on wood': -11, 'step on rug': -17, 'step on grass': -18, 'step on gravel': -14, claws: -18, 'board creaks': -22,
  landing: -9, jump: -18, climbing: -19,
  'hook thrown': -19, 'hook bites': -16, 'rope creaks': -25,
  'bow looses': -12, 'bow winds': -22, 'bolt on stone': -10, 'bolt in a target': -10,
  taken: -18, 'put down': -18,
  'paws catch': -13, 'clean spring': -14, leap: -17, 'paws scrabble': -15, leaves: -19, 'ivy tears': -12, 'stone breaks': -12, 'stone lands': -9, 'rope falls': -17, 'who is there': -10,
  'breath in': -23, 'breath out': -24, gasps: -19, strains: -19, 'catches a breath': -23, 'heart beats': -17, 'bow is ready': -17,
  'glass breaks': -12, 'flame goes out': -21, 'rope is cut': -13, 'sack lands': -9, 'bell rings': -12,
  'armour clinks': -19, 'armour lands': -8, 'vase chinks': -19, 'vase breaks': -7, 'lid rings': -15, 'churn lands': -8, 'pail lands': -10,
  'guard mutters': -17, 'guard shouts': -7, 'guard grumbles': -14, 'guard groans': -13, bonk: -8, 'guard snores': -17, thunder: -9,
  ...mapped(({ level }) => level),
  'horn calls': -12,
  blackbird: -22, sparrows: -25, rook: -22, owl: -19, 'owl calls': -22,
};
export const LOOP_LEVELS: Readonly<Record<LoopName, number>> = { fire: -36, torch: -40, wind: -30, rain: -31, river: -30, lapping: -39, sea: -29, fountain: -36, millstones: -27 };
