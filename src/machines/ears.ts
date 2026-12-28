// What is heard of a castle's machines, from what happens to them: a pendulum's tick in its room, and a bell all over the
// castle; a treadwheel's creak, the steps of whoever walks in it and the clack of its catch; a chain, a bridge and a grille;
// a mill's creaks and clack; a lift's rope, and its floor as it comes to an end. All but the bell are sounds that the
// castle has already, played lower or slower. What goes on without a break, as millstones do, is a loop
// (`src/castle/toHear.ts`). Plain data, with no browser.
import { TREADWHEEL_FLOOR } from './wheels';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import type { Part } from './machine';
import type { MachineRun } from './run';

/** As loud as close by up to here, and heard to there. A bell is made to be heard in the fields. */
const TICK = { near: metres(2.2), far: metres(18) } as const;
const BELL = { near: metres(26), far: metres(220) } as const;
/** A small one, in a room: heard there, and through a door or two. */
const HUNG = { near: metres(4), far: metres(32) } as const;
/** The bell that the others' notes are told from: a smaller one is higher. */
const MIDDLE = { radius: metres(0.7), pitch: 0.8 } as const;

/** A wooden wheel is heard about its room and the next, and what comes down at the gate all over the front of the castle. */
const WHEEL = { near: metres(2.5), far: metres(26) } as const;
const TREADS = { near: metres(1.5), far: metres(13) } as const;
const CHAIN = { near: metres(2.5), far: metres(30) } as const;
const GATE = { near: metres(9), far: metres(110) } as const;
/** Where in its turn a wheel creaks, as shares of it: unevenly, as something does that is a little out of true. */
const CREAKS = [0.08, 0.37, 0.79] as const;
/** A step for each of these on its floor, and a clack for each tooth of its catch, in radians. */
const STEP = metres(0.56) / metres(TREADWHEEL_FLOOR);
const TOOTH = (2 * Math.PI) / 12;
/** How often a chain clinks and a bridge groans on their way from end to end. */
const [CLINKS, GROANS] = [14, 6] as const;

/** A mill's wheel, whose axle groans; the shoe that knocks against its shaft three times a turn; and its hoist. */
const MILL = { wheel: { near: metres(3), far: metres(30) }, shoe: { near: metres(2), far: metres(20) }, hoist: { near: metres(2), far: metres(18) } } as const;

/** A lift, whose rope creaks so often on its way, heard in its stairwell and a little beyond. */
const LIFT = { creaks: 8, near: metres(2.5), far: metres(20) } as const;

/** The gate's drawbridge, and each half of a high bridge. */
const isBridge = (what: string | undefined): boolean => what === 'drawbridge' || what === 'bridge leaf';

/** Tells how many of something a movement has gone past since it was last asked: none at first, nor after a leap. */
function counter() {
  let last = NaN;
  return (moved: number, each: number, from = 0) => {
    const now = Math.floor(moved / each - from);
    const passed = Math.abs(now - last) === 1 ? 1 : 0;
    last = now;
    return passed;
  };
}

/** What a part of a kind is heard doing as it moves, from one moment to the next. */
function goingEars(run: MachineRun, part: Part): (() => HeardAt[]) | undefined {
  const { id, kind, what, at, room } = part;
  const own = { at, room } as const;
  if (kind === 'treadwheel') {
    const [creaks, steps, teeth] = [CREAKS.map(counter), counter(), counter()];
    const drum = run.machine.parts.find((one) => one.kind === 'drum' && one.by?.includes(id));
    return () => {
      const moved = Math.abs(run.movedOf(id));
      const heard: HeardAt[] = CREAKS.flatMap((share, i) => (creaks[i](moved, 2 * Math.PI, share) ? [{ name: 'board creaks', loud: 1, pitch: [0.5, 0.42, 0.56][i], ...own, ...WHEEL }] : []));
      if (steps(moved, STEP)) heard.push({ name: 'step on wood', loud: 0.6, pitch: 0.7, ...own, ...TREADS });
      // Its catch slips over the teeth while the drum stands.
      if (teeth(moved, TOOTH) && drum && run.speedOf(drum.id) === 0) heard.push({ name: 'bow is ready', loud: 0.35, pitch: 0.75, ...own, ...TREADS });
      return heard;
    };
  }
  // One for the whole chain, where it goes over the wall.
  if (kind === 'pulley' && part.to && run.part(part.by?.[0] ?? id).kind === 'drum') { const clinks = counter(); return () => (clinks(run.movedOf(id), 1 / CLINKS) ? [{ name: 'armour clinks', loud: 0.8, pitch: 0.7, ...own, ...CHAIN }] : []); }
  if (kind === 'works' && isBridge(what)) { const groans = counter(); return () => (groans(run.movedOf(id), 1 / GROANS) ? [{ name: 'rope creaks', loud: 1.2, pitch: 0.45, ...own, ...GATE }] : []); }
  if (what === 'lift') {
    // It is put where its floor is, and so has no happenings of its own at its ends.
    const creaks = counter();
    let last = run.movedOf(id);
    return () => {
      const moved = run.movedOf(id);
      const isThere = moved !== last && (moved === 0 || moved === 1);
      last = moved;
      const creaking = creaks(moved, 1 / LIFT.creaks);
      if (isThere) return [{ name: 'put down', loud: 0.9, pitch: 0.5, ...own, near: LIFT.near, far: LIFT.far }];
      return creaking ? [{ name: 'rope creaks', loud: 0.8, pitch: 0.6, ...own, near: LIFT.near, far: LIFT.far }] : [];
    };
  }
  if (kind === 'water wheel') { const groans = counter(); return () => (groans(Math.abs(run.movedOf(id)), Math.PI / 2) ? [{ name: 'rope creaks', loud: 1, pitch: 0.45, ...own, ...MILL.wheel }] : []); }
  if (what === 'millstones') { const knocks = counter(); return () => (knocks(Math.abs(run.movedOf(id)), (2 * Math.PI) / 3) ? [{ name: 'bow is ready', loud: 0.6, pitch: 0.6, ...own, ...MILL.shoe }] : []); }
  if (what === 'spit') { const clicks = counter(); return () => (clicks(run.movedOf(id), Math.PI / 2) ? [{ name: 'bow is ready', loud: 0.3, pitch: 0.9, ...own, ...TICK }] : []); }
  // Once for the two rooms it is seen in: the hall's part tells of the rest (`arrivesAs`).
  if (what === 'dumb waiter') { const creaks = counter(); return () => (creaks(run.movedOf(id), 1 / 4) ? [{ name: 'rope creaks', loud: 0.5, pitch: 1, ...own, ...MILL.hoist }] : []); }
  if (what === 'sack hoist') {
    // Its sack is at the top at each odd one, and down on the floor at each even.
    const ends = counter();
    return () => {
      const moved = run.movedOf(id);
      if (!ends(moved, 1)) return [];
      return [Math.floor(moved) % 2 ? { name: 'rope creaks', loud: 1, pitch: 0.8, ...own, ...MILL.hoist } : { name: 'put down', loud: 1, pitch: 0.6, ...own, ...MILL.hoist }];
    };
  }
  return undefined;
}

/** What is heard as something comes to its end, or back to where it was. */
function arrivesAs({ what, at, room }: Part, kind: 'there' | 'back'): HeardAt[] {
  const own = { at, room, ...GATE };
  // A bridge comes down on stone, and up against it.
  if (isBridge(what)) return kind === 'there'
    ? [{ name: 'sack lands', loud: 1.6, pitch: 0.5, ...own }, { name: 'stone lands', loud: 0.9, pitch: 0.6, after: 0.03, ...own }, { name: 'armour clinks', loud: 1, pitch: 0.6, after: 0.12, ...own }]
    : [{ name: 'sack lands', loud: 1, pitch: 0.7, ...own }];
  if (what === 'portcullis') return kind === 'there'
    ? [{ name: 'lid rings', loud: 0.6, pitch: 0.5, ...own }]
    : [{ name: 'armour lands', loud: 1.6, pitch: 0.5, ...own }, { name: 'stone lands', loud: 1, pitch: 0.8, after: 0.02, ...own }];
  // A tray set down: above in the hall, and below in the kitchen.
  if (what === (kind === 'there' ? 'hall waiter' : 'dumb waiter')) return [{ name: 'put down', loud: 0.6, pitch: 1.1, at, room, ...MILL.hoist }];
  return [];
}

/** Listens to a castle's machines. Called each picture, it gives what is new. */
export function createMachineEars(runs: readonly MachineRun[]): () => HeardAt[] {
  const pendulums = runs.flatMap((run) => run.machine.parts.filter(({ kind }) => kind === 'pendulum').map((part) => ({ run, part, swings: NaN })));
  const going = runs.flatMap((run) => run.machine.parts.flatMap((part) => goingEars(run, part) ?? []));
  const told = runs.map((run) => run.happenings.at(-1)?.number ?? 0);
  return () => {
    const heard: HeardAt[] = [];
    for (const one of pendulums) {
      // At the end of each swing.
      const swings = Math.floor(one.run.movedOf(one.part.id) / Math.PI + 0.5);
      if (swings === one.swings + 1) heard.push({ name: 'bow is ready', loud: 0.5, pitch: swings % 2 ? 0.5 : 0.56, at: one.part.at, room: one.part.room, ...TICK });
      one.swings = swings;
    }
    for (const one of going) heard.push(...one());
    runs.forEach((run, i) => {
      for (const { kind, part: id, number } of run.happenings) {
        if (number <= told[i]) continue;
        told[i] = number;
        const { at, size, what, room } = run.part(id);
        if (kind === 'there' || kind === 'back') heard.push(...arrivesAs(run.part(id), kind));
        // No wall keeps it in.
        if (kind === 'rings' && what === 'hung') heard.push({ name: 'bell rings', loud: 0.45, pitch: 1.7, at, room, ...HUNG });
        else if (kind === 'rings') heard.push({ name: 'bell rings', loud: 0.9, pitch: MIDDLE.pitch * Math.sqrt(MIDDLE.radius / size), at, ...BELL });
      }
    });
    return heard;
  };
}
