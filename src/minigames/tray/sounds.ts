// What is heard of Dog's tray (docs/SOUNDS.md), from what happens in it, with sounds there are already: iron over stone,
// quicker as she goes quicker and louder on a stair, crockery, and the loot. Plain data.
import { woundUpSound } from '../windUp';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import { at } from './course';
import { PACE } from './measures';
import type { TrayKind, TrayRun } from './run';

export function createTrayEars(run: TrayRun): (animal: string) => HeardAt[] {
  const rng = createRng(Math.round(run.course.length * 100));
  let told = -1;
  let [rattled, scraped] = [0, 0];
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud = 1, pitch = 1, after?: number) => heard.push({ name, loud: loud * (0.9 + 0.2 * rng()), pitch: pitch * (0.95 + 0.1 * rng()), ...(after !== undefined && { after }) });
    const SOUNDS: Readonly<Partial<Record<TrayKind, () => void>>> = {
      'wound up': () => woundUpSound(add, run.force),
      goes: () => add('leap', 1.2, 0.7),
      jar() {
        add('vase breaks', 1.4, 0.9 + rng() * 0.3);
        for (const after of [0.25, 0.36]) add('vase chinks', 0.6, 1.3, after);
      },
      barrels() { add('sack lands', 1.8, 0.45); add('board creaks', 1.3, 0.7); add('armour lands', 0.9, 0.8); },
      wall() { add('armour lands', 1.1, 0.9); add('sack lands', 1, 0.7); },
      drops() { add('lid rings', 1.1, 1.2, 0.08); add('armour clinks', 0.8, 1.4, 0.3); },
      charged: () => add('clean spring', 0.9, 1.5),
      shoots: () => { add('leap', 1.2, 0.8); add('clean spring', 0.9, 2); },
      ends: () => { add('paws scrabble', 1.3, 0.6); add('clean spring', 1.2, 2, 0.3); },
    };
    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]?.();
    told = run.happenings.at(-1)?.number ?? told;
    if (run.isOff && run.endedAt === undefined) {
      // The iron on the floor: every step of a stair, and a scrape on the level.
      const steep = Math.min(1, Math.abs(at(run.course, run.s).drop) * 1.6);
      rattled += (run.pace * (0.5 + steep)) / 60;
      if (rattled > 0.62) { rattled = 0; add('armour clinks', 0.25 + 0.55 * steep, 0.7 + 0.25 * (run.pace / PACE.cruise)); }
    }
    if ((run.isDug || run.wound !== undefined) && run.time - scraped > 0.14) { scraped = run.time; add('paws scrabble', 0.6 + 0.4 * run.charge, 0.9 + 0.5 * run.charge); }
    return heard;
  };
}
