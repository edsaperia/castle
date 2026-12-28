// What is heard of balancing (docs/SOUNDS.md): the gust as it comes, the beam underfoot, and a slip. With sounds from the
// others until it has its own.
import { createRng } from '../../rng';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { BalanceRun } from './balance';

/** A paw is heard to come down so often in a unit of the way. */
const STEPS = 3.2;

export function createBalanceEars(run: BalanceRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.course.seed * 31 + 3);
  let [told, step] = [0, 0];
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * (0.94 + 0.12 * rng()), pitch: high * (0.98 + 0.04 * rng()), ...more });
    const on = Math.floor((run.on * 100 + run.far) * STEPS);
    if (on !== step && run.isUp) {
      const isBeam = run.course.stretches[run.on].kind === 'beam';
      add(isBeam ? 'step on wood' : 'step on stone', 0.45 * loud, pitch);
      if (isBeam && rng() < 0.12) add('board creaks', 0.6);
    }
    step = on;
    for (const { kind, number } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'gust comes') add('leaves', 0.8, 0.6);
      else if (kind === 'gust') {
        add('leaves', 1.4, 0.5);
        add('leaves', 1.2, 0.42, { after: 0.25 });
      } else if (kind === 'down') add('paws catch', 0.7 * loud, pitch);
      else if (kind === 'whisker' || kind === 'stood it') add('clean spring', 1, 1.2);
      else if (kind === 'slipped') {
        add('paws scrabble', 1.1 * loud, pitch);
        add('gasps', 1, pitch);
      }
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
