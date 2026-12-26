export interface Sharpness {
  /** Pixels drawn to one on the page. */
  now(): number;
  /** Call with the time of each picture, in milliseconds. Returns whether the sharpness has just changed. */
  count(milliseconds: number): boolean;
}

/** Pictures further apart than this look jerky, so fewer pixels are drawn. */
const TOO_SLOW = 22;
/** How long it watches before it decides, and how long it first waits, while the page is still getting ready. */
const WATCH = 1500;

/** Draws as sharply as the device keeps up with, from `most` down to 1. It never goes back up, so that it cannot waver. */
export function createSharpness(most: number): Sharpness {
  let sharpness = most;
  let [since, last, pictures] = [NaN, NaN, 0];
  let isReady = false;
  return {
    now: () => sharpness,
    count(milliseconds) {
      // On the first picture, and after a gap in which the page was hidden, start afresh.
      if (!(milliseconds - last < 1000)) [since, pictures] = [milliseconds, -1];
      last = milliseconds;
      pictures++;
      const watched = milliseconds - since;
      if (watched < WATCH) return false;
      const isSlow = watched / pictures > TOO_SLOW;
      [since, pictures] = [milliseconds, 0];
      if (!isReady) {
        isReady = true;
        return false;
      }
      if (!isSlow || sharpness <= 1) return false;
      sharpness = Math.max(1, sharpness - 0.25);
      return true;
    },
  };
}
