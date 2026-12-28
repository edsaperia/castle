// What is heard of a castle's machines, from what happens to them: a pendulum's tick in its room, and a bell all over the
// castle. Plain data, with no browser.
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import type { MachineRun } from './run';

/** As loud as close by up to here, and heard to there. A bell is made to be heard in the fields. */
const TICK = { near: metres(2.2), far: metres(18) } as const;
const BELL = { near: metres(26), far: metres(220) } as const;
/** The bell that the others' notes are told from: a smaller one is higher. */
const MIDDLE = { radius: metres(0.7), pitch: 0.8 } as const;

/** Listens to a castle's machines. Called each picture, it gives what is new. */
export function createMachineEars(runs: readonly MachineRun[]): () => HeardAt[] {
  const pendulums = runs.flatMap((run) => run.machine.parts.filter(({ kind }) => kind === 'pendulum').map((part) => ({ run, part, swings: NaN })));
  const told = runs.map((run) => run.happenings.at(-1)?.number ?? 0);
  return () => {
    const heard: HeardAt[] = [];
    for (const one of pendulums) {
      // At the end of each swing.
      const swings = Math.floor(one.run.movedOf(one.part.id) / Math.PI + 0.5);
      if (swings === one.swings + 1) heard.push({ name: 'bow is ready', loud: 0.5, pitch: swings % 2 ? 0.5 : 0.56, at: one.part.at, room: one.part.room, ...TICK });
      one.swings = swings;
    }
    runs.forEach((run, i) => {
      for (const { kind, part: id, number } of run.happenings) {
        if (number <= told[i]) continue;
        told[i] = number;
        const { at, size } = run.part(id);
        // No wall keeps it in.
        if (kind === 'rings') heard.push({ name: 'bell rings', loud: 0.9, pitch: MIDDLE.pitch * Math.sqrt(MIDDLE.radius / size), at, ...BELL });
      }
    });
    return heard;
  };
}
