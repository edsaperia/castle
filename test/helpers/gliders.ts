// Players of the glide that are scripts, each as quick and as steady as its kind. They see what a player sees: where the
// next hoop is from where they are, a little late and a little wrong.
import { createRng } from '../../src/rng';
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { asideAt } from '../../src/minigames/glide/hoops';
import type { GlideRun } from '../../src/minigames/glide/glide';
import { FLYING } from '../../src/minigames/glide/measures';

export interface Kind {
  /** Seconds until what is seen is answered, and how often the thumb is moved. */
  readonly late: number;
  readonly often: number;
  /** How far beside the middle of a hoop it aims, in shares of its radius. */
  readonly wide: number;
  /** How hard it pushes: more than 1 is too hard, and swings past. */
  readonly pushes: number;
  /** Whether it flaps when it is slow. */
  readonly flaps: boolean;
}
export const GLIDERS = {
  master: { late: 0.12, often: 0.05, wide: 0.12, pushes: 1.1, flaps: true },
  practised: { late: 0.22, often: 0.12, wide: 0.45, pushes: 1.2, flaps: true },
  middling: { late: 0.32, often: 0.2, wide: 0.85, pushes: 1.3, flaps: false },
  poor: { late: 0.6, often: 0.4, wide: 1.5, pushes: 2.6, flaps: false },
} as const satisfies Record<string, Kind>;

export const TICK = 1 / 60;
export type Glider = (run: GlideRun) => Asked;

export function glider(kind: Kind, seed = 1): Glider {
  const rng = createRng(seed * 101 + 7);
  let [thought, stick, miss, about] = [-1, { right: 0, up: 0 }, { right: 0, up: 0 }, -1];
  const seen: { at: number; right: number; up: number }[] = [];
  return (run) => {
    const { glide: { hoops, course }, next, time, s, right, up, speed } = run;
    seen.push({ at: time, right, up });
    while (seen.length > 1 && seen[1].at <= time - kind.late) seen.shift();
    const hoop = hoops[next];
    if (next !== about) {
      about = next;
      const angle = rng() * 2 * Math.PI;
      const far = Math.sqrt(rng()) * kind.wide * (hoop?.radius ?? 0);
      miss = { right: Math.cos(angle) * far, up: Math.sin(angle) * far };
    }
    if (time - thought >= kind.often) {
      thought = time;
      const far = Math.max(0.6, (hoop?.s ?? course.length) - s);
      const aim = hoop ? { right: asideAt(hoop, time - kind.late + far / speed) + miss.right, up: hoop.up + miss.up } : { right: 0, up: 0 };
      const push = (is: number, to: number, most: number) => Math.max(-1, Math.min(1, (Math.atan((to - is) / Math.min(far, 5)) / most) * kind.pushes));
      stick = { right: push(seen[0].right, aim.right, FLYING.turns), up: push(seen[0].up, aim.up, FLYING.dips) };
    }
    return { ...stick, press: kind.flaps && run.pace < 0.85 && run.flaps > 0 && run.sinceFlap > 1, isHeld: false };
  };
}
export const IDLE: Glider = () => NOTHING_ASKED;
/** Pushes any way at all, and presses as fast as it can. */
export function wild(seed = 1): Glider {
  const rng = createRng(seed);
  let stick = { right: 0, up: 0 };
  return () => {
    if (rng() < 0.05) stick = { right: rng() * 2 - 1, up: rng() * 2 - 1 };
    return { ...stick, press: rng() < 0.2, isHeld: false };
  };
}

export function glideOut(run: GlideRun, by: Glider, most = 180): GlideRun {
  for (let i = 0; i < most / TICK && !run.result; i++) run.tick(TICK, by(run));
  return run;
}
