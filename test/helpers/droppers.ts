// People who play the drop, as scripts: they see where it would fall and the ring, or guess, are late by so much, and push the stick
// towards whoever it is for.
import type { Asked } from '../../src/minigames/frame';
import { pressed } from '../../src/minigames/pressed';
import { LET_GO, startDrop, type DropRun } from '../../src/minigames/drop/drop';
import type { Drop } from '../../src/minigames/drop/lay';
import { MEASURES } from '../../src/minigames/drop/measures';
import { landingOf } from '../../src/minigames/drop/space';
import { createRng } from '../../src/rng';

export interface Dropper { /** Seconds between seeing and doing. */ readonly late: number; /** How far off their eye for the place is, in units. */ readonly off: number; /** How well they steer, 0 to 1. */ readonly steers: number }
export const DROPPERS = {
  practised: { late: 0.1, off: 0.03, steers: 1 },
  usual: { late: 0.2, off: 0.14, steers: 0.8 },
  poor: { late: 0.32, off: 0.3, steers: 0.4 },
} as const satisfies Record<string, Dropper>;
export const TICK = 1 / 60;

export function dropper({ late, off, steers }: Dropper, seed: number): (run: DropRun) => Asked {
  const rng = createRng(seed * 13 + 1);
  let [wrongX, wrongZ, was, pressAt] = [0, 0, -1, Infinity];
  return (run) => {
    const { held, mark, drop, guards, which, misses, yaw, spent, reach } = run;
    if (which * 100 + misses !== was) {
      was = which * 100 + misses;
      [wrongX, wrongZ] = [(2 * rng() - 1) * off, (2 * rng() - 1) * off];
    }
    if (!held || !mark) {
      pressAt = Infinity;
      return { right: 0, up: 0, press: false, isHeld: false };
    }
    const all = held.for === 'friend' ? [drop.friend!] : guards.filter(({ downAt }) => downAt === undefined).map(({ will }) => will);
    const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
    // Whoever is next ahead of where it would fall.
    const seen = all.map((at) => {
      const [dx, dz] = [at.x + wrongX - mark.x, at.z + wrongZ - mark.z];
      return { ahead: dx * fx + dz * fz, aside: -dx * fz + dz * fx, far: Math.hypot(dx, dz) };
    }).sort((a, b) => a.far - b.far)[0];
    // Let go as it passes them by, if it is near enough to be worth it; and that comes late.
    if (pressAt === Infinity && seen.far < reach[held.for] + off / 2 && seen.ahead < late * 2.2) pressAt = spent + late;
    // With its button gone by then, there is nothing to press.
    const press = spent >= pressAt && run.deeds.length > 0;
    if (spent >= pressAt) pressAt = Infinity;
    const near = seen.ahead > -0.5 && seen.ahead < 4;
    return { right: near ? Math.max(-1, Math.min(1, seen.aside * 2.4 * steers)) : 0, up: 0, press: false, isHeld: false, ...(press && { deeds: pressed(run.deeds, LET_GO) }) };
  };
}
/** One who knows the hall by heart: goes where the thing falls nearest to the one it is for, wherever they are now, and never lets go. */
export function knowing(drop: Drop, level?: Parameters<typeof startDrop>[1]): (run: DropRun) => Asked {
  const [thing] = drop.things;
  const all = drop.room.flatMap(({ left, right: most }, i) => {
    const falls = [];
    for (let right = -left; right <= most; right += 0.08) falls.push({ right, ...landingOf(drop.oval, (i / drop.room.length) * drop.oval.length, right, 0, MEASURES[drop.round].speed, thing.drag, drop.oval.floor, level) });
    return falls;
  });
  let [ticks, to] = [0, 0];
  return (run) => {
    if (ticks++ % 20 === 0) {
      const at = thing.for === 'friend' ? drop.friend! : run.guards[0].will;
      let least = Infinity;
      for (const { right, x, z } of all) {
        const off = Math.hypot(x - at.x, z - at.z);
        if (off < least) [to, least] = [right, off];
      }
    }
    return { right: Math.max(-1, Math.min(1, (to - run.right) * 4)), up: 0, press: false, isHeld: false };
  };
}
/** Never touches the stick, and lets go as soon as there is a button for it. */
export const heedless = () => (run: DropRun): Asked => ({ ...idle()(), ...(run.deeds.length && { deeds: pressed(run.deeds, LET_GO) }) });
export const idle = () => (): Asked => ({ right: 0, up: 0, press: false, isHeld: false });

export function playOut(run: DropRun, by: (run: DropRun) => Asked, most = 400): DropRun {
  while (!run.result && run.time < most) run.tick(TICK, by(run));
  return run;
}
