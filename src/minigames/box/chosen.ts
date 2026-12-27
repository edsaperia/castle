// Which lid the puzzle box has.
import { createRng } from '../../rng';
import type { Round } from '../frame';
import { lidOf, turnedOver, type Lid } from './lid';
import { LIDS } from './lids';

/** The lid for a round and a seed: one of its round's, half of them the other way up. */
export function lidFor(round: Round, seed: number): Lid {
  const own = LIDS[round - 1];
  const rng = createRng((seed * 911 + round * 37) ^ 0x5b);
  const lid = lidOf(...own[Math.floor(rng() * own.length)]);
  return rng() < 0.5 ? lid : turnedOver(lid);
}
