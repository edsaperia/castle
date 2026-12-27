// People who play the drop, as scripts: they see where it would fall, or guess, are late by so much, and push the stick
// towards whoever it is for.
import type { Asked } from '../../src/minigames/frame';
import type { DropRun } from '../../src/minigames/drop/drop';
import { createRng } from '../../src/rng';

export interface Dropper { /** Seconds between seeing and doing. */ readonly late: number; /** How far off their eye for the place is, in units. */ readonly off: number; /** How well they steer, 0 to 1. */ readonly steers: number }
export const DROPPERS = {
  practised: { late: 0.1, off: 0.03, steers: 1 },
  usual: { late: 0.2, off: 0.14, steers: 0.8 },
  poor: { late: 0.32, off: 0.3, steers: 0.4 },
} as const satisfies Record<string, Dropper>;
export const TICK = 1 / 60;
/** How far ahead of somebody who walks they aim, in seconds: about as long as a thing falls. */
const LEADS = 0.9;

export function dropper({ late, off, steers }: Dropper, seed: number): (run: DropRun) => Asked {
  const rng = createRng(seed * 13 + 1);
  let [wrongX, wrongZ, was, pressAt] = [0, 0, -1, Infinity];
  return (run) => {
    const { held, mark, drop, guards, which, misses, yaw, time } = run;
    if (which * 100 + misses !== was) {
      was = which * 100 + misses;
      [wrongX, wrongZ] = [(2 * rng() - 1) * off, (2 * rng() - 1) * off];
    }
    if (!held || !mark) {
      pressAt = Infinity;
      return { right: 0, up: 0, press: false, isHeld: false };
    }
    const all = held.for === 'friend' ? [drop.friend!] : guards.filter(({ downAt }) => downAt === undefined).map(({ at, yaw: goes, speed }) => ({ x: at.x - Math.sin(goes) * speed * LEADS * steers, z: at.z - Math.cos(goes) * speed * LEADS * steers }));
    const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
    // Whoever is next ahead of where it would fall.
    const seen = all.map((at) => {
      const [dx, dz] = [at.x + wrongX - mark.x, at.z + wrongZ - mark.z];
      return { ahead: dx * fx + dz * fz, aside: -dx * fz + dz * fx, far: Math.hypot(dx, dz) };
    }).sort((a, b) => a.far - b.far)[0];
    // Let go as it passes them by, if it is near enough to be worth it; and that comes late.
    if (pressAt === Infinity && seen.far < 0.42 + off && seen.ahead < late * 2.2) pressAt = time + late;
    const press = time >= pressAt;
    if (press) pressAt = Infinity;
    const near = seen.ahead > -0.5 && seen.ahead < 5;
    return { right: near ? Math.max(-1, Math.min(1, seen.aside * 2.4 * steers)) : 0, up: 0, press, isHeld: press };
  };
}
/** Never touches the stick, and lets go as soon as there is anything to. */
export const heedless = () => (run: DropRun): Asked => ({ right: 0, up: 0, press: run.held !== undefined, isHeld: false });
export const idle = () => (): Asked => ({ right: 0, up: 0, press: false, isHeld: false });

export function playOut(run: DropRun, by: (run: DropRun) => Asked, most = 400): DropRun {
  while (!run.result && run.time < most) run.tick(TICK, by(run));
  return run;
}
