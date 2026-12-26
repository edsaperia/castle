/** A seeded random generator: returns the next number in [0, 1) each time it is called. */
export type Rng = () => number;

/** The same seed (a whole number, taken modulo 2^32) always gives the same sequence. The algorithm is mulberry32. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
