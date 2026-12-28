// Where Bat is set down to try his kit: on a roof or a walk in the open, high over the castle, with room to run and the
// rest of the castle before him.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import { fits } from '../../play/body';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Spot } from '../minigame';

/** It is looked for on a grid this wide, from so high. */
const GRID = 1;
const FROM = 60;
/** Level round him for so far, and so high over the ground at least. */
const ROOM = metres(2);
const LEAST = metres(8);

export function* findRoof({ dressed, level }: { dressed: Pick<DressedCastle, 'storeys'>; level: Level }, seed: number): Generator<void, Spot | undefined> {
  const { radius } = dressed.storeys.plan.footprint;
  const rng = createRng(seed * 71 + 9);
  const open: { x: number; y: number; z: number }[] = [];
  for (let x = -radius; x <= radius; x += GRID) {
    yield;
    for (let z = -radius; z <= radius; z += GRID) {
      const y = level.surfaceBelow(x, z, FROM, -FROM);
      if (y === undefined || y < LEAST || !fits(level, { x, y, z })) continue;
      const round = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => level.surfaceBelow(x + Math.cos((k * Math.PI) / 4) * ROOM, z + Math.sin((k * Math.PI) / 4) * ROOM, y + metres(3), y - metres(3)));
      if (round.filter((one) => one !== undefined && Math.abs(one - y) < 0.12).length >= 5) open.push({ x, y, z });
    }
  }
  if (open.length === 0) return undefined;
  // Neither the highest nor the lowest: with something to go up to, and far to fly down.
  open.sort((a, b) => a.y - b.y);
  const at = open[Math.floor((0.55 + 0.35 * rng()) * (open.length - 1))];
  return { ...at, yaw: Math.atan2(at.x, at.z) };
}
