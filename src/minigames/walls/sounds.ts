// What is heard inside the walls, with sounds there are already. Plain data, with no browser.
import type { GuardBody } from '../../guards/guards';
import { createRng } from '../../rng';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { WallsKind, WallsRun } from './walls';

export function createWallsEars(run: WallsRun, outside: () => GuardBody | undefined = () => undefined): (animal: string) => HeardAt[] {
  const rng = createRng(run.maze.seed * 17 + 9);
  let told = 0;
  let stepped = 0;
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.mouse;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1) => heard.push({ name, loud: size * (0.9 + 0.2 * rng()), pitch: high * (0.95 + 0.1 * rng()) });
    for (const { number, kind } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const SOUNDS: Readonly<Partial<Record<WallsKind, () => void>>> = {
        in: () => add('paws scrabble', 0.6, 1.3),
        pads: () => add('step on stone', loud * 0.8, pitch * 1.15),
        blocked: () => add('stone lands', 0.5, 1.5),
        turns: () => add('claws', 0.5, 1.3),
        shows: () => add('clean spring', 0.6),
        out: () => add('clean spring', 0.9, 1.4),
      };
      SOUNDS[kind]?.();
    }
    // Two steps to a stride, from beyond the wall.
    const guard = outside();
    const steps = guard ? Math.floor(guard.stride * 2) : 0;
    if (guard && steps > stepped) heard.push({ name: 'step on stone', loud: 1.1, pitch: 0.62 + 0.06 * rng(), at: { x: guard.x, y: guard.y, z: guard.z } });
    stepped = steps;
    return heard;
  };
}
