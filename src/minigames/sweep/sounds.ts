// What is heard of the sweep (docs/SOUNDS.md): the lanterns' chains as they turn back, the dash, and whoever sees Fox. With
// sounds from the others until it has its own.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TREADS, type HeardAt } from '../../sounds/ears';
import { placeAt, type Gallery } from './place';
import type { SweepRun } from './sweep';

export function createSweepEars(run: SweepRun, gallery: Gallery): (animal: string) => HeardAt[] {
  const rng = createRng(gallery.seed * 53 + 9);
  /** Twice in each to and fro a light turns back. */
  const turns = () => run.lanes.lights.map(({ every, phase }) => Math.floor((run.time / every + phase - 0.25) * 2));
  let [told, last] = [0, turns()];
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * (0.94 + 0.12 * rng()), pitch: high * (0.98 + 0.04 * rng()), ...more });
    const now = turns();
    now.forEach((turn, i) => {
      // One of a pair is enough.
      if (turn === last[i] || run.lanes.lights.findIndex(({ far }) => far === run.lanes.lights[i].far) !== i) return;
      add('rope creaks', 0.55, 1.35, { at: placeAt(gallery, run.lanes.lights[i], gallery.hangs), near: metres(2.5), far: metres(12) });
    });
    last = now;
    for (const { kind, number } of run.happenings) {
      if (number <= told) continue;
      if (kind === 'crouched') add('breath in', 0.6 * loud, pitch);
      else if (kind === 'dashed') add('leap', loud, 1.1 * pitch);
      else if (kind === 'landed') add('paws catch', 0.7 * loud, pitch);
      else if (kind === 'whisker') add('clean spring', 1, 1.2);
      else if (kind === 'seen') add('who is there', 1, 1, { at: placeAt(gallery, { far: run.lanes.long, side: 0 }, metres(1.5)), near: metres(10) });
      else if (kind === 'across') add('clean spring', 0.8, 1.5);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
