// Small sums that many parts of the game use, plain numbers and nothing drawn: one of each, for what is one thing in the
// game is one thing in the code (#267).

/** Held between `low` and `high`: 0 and 1 unless told. */
export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));

/** From 0 to 1 as `k` goes from 0 to 1, smoothly at both ends, and still before and after (smoothstep). */
export const ease = (k: number): number => {
  const t = clamp(k);
  return t * t * (3 - 2 * t);
};

/** The least turn from one way to another, in radians, from -π to π. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
