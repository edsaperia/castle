import { createRng } from '../rng';

/** A number from 0 to 1 that depends only on the castle's seed and a name, so that one choice never moves another. */
export function chanceOf(seed: number): (name: string) => number {
  return (name) => {
    let hash = seed >>> 0;
    for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193) >>> 0;
    return createRng(hash)();
  };
}
