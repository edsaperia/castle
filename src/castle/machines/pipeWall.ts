// The pipes on the wall of a cloister (docs/MACHINES.md, *The water*), as they are turned now: from the tank they run to the
// fountain in the garden, or, once Mouse has turned them, out at the copper goose beside it (`src/minigames/pipes/`). Plain
// data, for whoever draws them, plays them, or looks after the fountain.
import { machinesInPlay } from '../../machines/live';
import type { Machine, Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import type { Round } from '../../minigames/frame';
import { flowOf, layCourse, type Course, type Outlet, type Turns } from '../../minigames/pipes/course';

/** What they are called in the machine, and which of the pipes' rounds they are: the third, for fresh players found the second too easy. */
export const PIPES = { id: 'panel', fountain: 'fountain', goose: 'goose', round: 3 } as const;

export interface PipeWall {
  /** The castle's own, or while they are played by themselves another round's. */
  course: Course;
  turns: Turns;
  /** The same as they are seen, going round, and how many squares the water has got to; none for all that it can. */
  shown: Turns;
  filled: number | undefined;
}
const walls = new WeakMap<Part, PipeWall>();
/** A castle's pipes as they are now: running to the fountain, until somebody turns them. */
export function pipeWallOf(part: Part): PipeWall {
  let own = walls.get(part);
  if (!own) {
    const course = layCourse(part.works!.round, part.works!.seed);
    walls.set(part, own = { course, turns: course.found, shown: course.found, filled: undefined });
  }
  return own;
}
export const pipesIn = (machines: readonly Machine[]): Part | undefined => machines.flatMap(({ parts }) => parts).find(({ id, works }) => id === PIPES.id && works);

/** Laid as another round and seed have them, over the same goose, and running to the fountain. */
export function layPipes(part: Part, round: Round, seed: number): PipeWall {
  const own = pipeWallOf(part);
  const { round: at, seed: from } = part.works!;
  const castles = layCourse(at, from);
  const course = round === at && seed === from ? castles : layCourse(round, seed, castles.outlets.goose);
  return Object.assign(own, { course, turns: course.found, shown: course.found, filled: undefined });
}

/** The castle's own pipes, turned back as they were found, for a heist that begins anew. */
export const turnBack = (part: Part): PipeWall => layPipes(part, part.works!.round, part.works!.seed);

/** Where the water comes out now, if it has got so far. */
export function outletOf(part: Part): Outlet | undefined {
  const { course, turns, filled } = pipeWallOf(part);
  const flow = flowOf(course, turns);
  return filled === undefined || filled >= flow.squares.length ? flow.out : undefined;
}

/** Has the fountain and the goose run by where the water comes out. */
export function tendPipes(run: MachineRun): () => void {
  const part = pipesIn([run.machine]);
  return () => {
    if (!part) return;
    const out = outletOf(part);
    for (const one of [PIPES.fountain, PIPES.goose] as const) {
      const fault = run.faultOf(one);
      if (out === one && fault === 'shut') run.mend(one);
      if (out !== one && fault === undefined) run.fail(one, 'shut');
    }
  };
}

/** Whether a castle's fountain has had its water turned away from it. */
export const isFountainOff = (dressed: object): boolean => machinesInPlay(dressed).some(({ machine }) => { const part = pipesIn([machine]); return part !== undefined && outletOf(part) !== PIPES.fountain; });
