// What `worldWorker.ts` makes and `world.ts` plays.
import type { EffectName, LoopName } from './effects';

type Samples = Float32Array<ArrayBuffer>;
export interface WorldMade {
  readonly effects: Record<EffectName, Samples[]>;
  readonly loops: Record<LoopName, Samples>;
  readonly echo: [Samples, Samples];
}

/** How loud each is close by, in decibels: its highest point for one sound, its average for a loop. */
export const EFFECT_LEVELS: Readonly<Record<EffectName, number>> = {
  'step on stone': -17, 'step on tile': -16, 'step on wood': -15, 'step on rug': -20, 'step on grass': -21, 'step on gravel': -17, claws: -20, 'board creaks': -24,
  landing: -12, jump: -20, climbing: -21,
  'hook thrown': -19, 'hook bites': -16, 'rope creaks': -25,
  'bow looses': -12, 'bow winds': -22, 'bolt on stone': -10, 'bolt in a target': -10,
  taken: -18, 'put down': -18,
  blackbird: -11, sparrows: -13, rook: -11, owl: -9, 'owl calls': -12,
};
export const LOOP_LEVELS: Readonly<Record<LoopName, number>> = { fire: -30, torch: -40, wind: -30 };
