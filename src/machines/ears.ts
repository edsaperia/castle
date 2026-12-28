// What is heard of a castle's machines, from what happens to them: a pendulum's tick in its room, a mill's creaks and clack,
// and a bell all over the castle. What goes on without a break, as its stones do, is a
// loop (`src/castle/toHear.ts`). Plain data, with no browser.
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import type { Part } from './machine';
import type { MachineRun } from './run';

/** As loud as close by up to here, and heard to there. A bell is made to be heard in the fields. */
const TICK = { near: metres(2.2), far: metres(18) } as const;
const BELL = { near: metres(26), far: metres(220) } as const;
/**
 * What a part is heard doing each time it has gone so far round, or up and down: with sounds that the castle has. The axle of
 * a wheel groans four times a turn, a mill's shoe knocks against its shaft three times, and its hoist creaks with a sack at the
 * top and sets it down on the floor.
 */
const TURNS: readonly { readonly suits: (part: Part) => boolean; readonly every: number; readonly sound: (count: number) => Pick<HeardAt, 'name' | 'loud' | 'pitch'>; readonly near: number; readonly far: number }[] = [
  { suits: ({ kind }) => kind === 'water wheel', every: Math.PI / 2, sound: (count) => ({ name: 'rope creaks', loud: 1, pitch: 0.42 + 0.05 * (count % 3) }), near: metres(3), far: metres(30) },
  { suits: ({ what }) => what === 'millstones', every: (2 * Math.PI) / 3, sound: (count) => ({ name: 'bow is ready', loud: 0.6, pitch: count % 3 ? 0.62 : 0.56 }), near: metres(2), far: metres(20) },
  { suits: ({ what }) => what === 'sack hoist', every: 1, sound: (count) => (count % 2 ? { name: 'rope creaks', loud: 1, pitch: 0.8 } : { name: 'put down', loud: 1, pitch: 0.6 }), near: metres(2), far: metres(18) },
];
/** The bell that the others' notes are told from: a smaller one is higher. */
const MIDDLE = { radius: metres(0.7), pitch: 0.8 } as const;

/** Listens to a castle's machines. Called each picture, it gives what is new. */
export function createMachineEars(runs: readonly MachineRun[]): () => HeardAt[] {
  const pendulums = runs.flatMap((run) => run.machine.parts.filter(({ kind }) => kind === 'pendulum').map((part) => ({ run, part, swings: NaN })));
  const turning = runs.flatMap((run) => run.machine.parts.flatMap((part) => TURNS.filter(({ suits }) => suits(part)).map((own) => ({ run, part, own, count: NaN }))));
  const told = runs.map((run) => run.happenings.at(-1)?.number ?? 0);
  return () => {
    const heard: HeardAt[] = [];
    for (const one of pendulums) {
      // At the end of each swing.
      const swings = Math.floor(one.run.movedOf(one.part.id) / Math.PI + 0.5);
      if (swings === one.swings + 1) heard.push({ name: 'bow is ready', loud: 0.5, pitch: swings % 2 ? 0.5 : 0.56, at: one.part.at, room: one.part.room, ...TICK });
      one.swings = swings;
    }
    for (const one of turning) {
      const { every, sound, near, far } = one.own;
      const count = Math.floor(Math.abs(one.run.movedOf(one.part.id)) / every);
      if (count === one.count + 1) heard.push({ ...sound(count), at: one.part.at, ...(one.part.room !== null && { room: one.part.room }), near, far });
      one.count = count;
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
