// What is heard of the bank shot (docs/SOUNDS.md): the bow, each shield it leaves, a note higher than the last, the rope
// and its sack, and the bell. With sounds from the others until it has its own.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TREADS, type HeardAt } from '../../sounds/ears';
import type { BankRun } from './bank';
import { SACK_FALLS } from './measures';

/** Up a fifth in two steps, and an octave. */
const NOTES = [1, 1.25, 1.5, 2, 2.5];

export function createBankEars(run: BankRun): (animal: string) => HeardAt[] {
  const rng = createRng(run.bank.seed * 41 + 7);
  let [told, bounces, wasHeld] = [0, 0, false];
  return (animal) => {
    const { pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * (0.95 + 0.1 * rng()), pitch: high, ...more });
    if (run.isHeld && !wasHeld) add('breath in', 0.8, pitch);
    wasHeld = run.isHeld;
    for (const { kind, number, at3 } of run.happenings) {
      if (number <= told) continue;
      const there = at3 && { at: at3, near: metres(9) };
      if (kind === 'loosed') {
        bounces = 0;
        add('bow looses');
      } else if (kind === 'bounced') {
        const high = NOTES[Math.min(bounces++, NOTES.length - 1)];
        add('lid rings', 1.5, high, there);
        add('armour clinks', 1.1, high * 0.8, there);
      } else if (kind === 'whisker') add('clean spring', 1, 1.2);
      else if (kind === 'cut') {
        add('rope is cut', 1.2, 1, there);
        const which = run.cutAt.lastIndexOf(Math.max(...run.cutAt.map((at) => at ?? -1)));
        const { x, z, foot, floor } = run.bank.ropes[which];
        add('sack lands', 1.1, 1, { at: { x, y: floor, z }, near: metres(9), after: Math.sqrt(Math.max(0, foot - floor - metres(0.62)) / SACK_FALLS) });
      } else if (kind === 'rang') add('bell rings', 1, 1, there);
      else if (kind === 'missed') add('bolt on stone', 1, 1, there);
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
