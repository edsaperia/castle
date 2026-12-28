// Mouse's clockwork on the plate of the castle's clock (docs/MACHINES.md, *The clock*): one part of that machine, a train of
// loose cogs that goes from the wheel that drives to the one that turns the hands. It is whole in any castle; where a heist
// has Mouse mend it, its cogs lie beside it from the start and the clock stands still. Plain data, for whoever draws it,
// plays it or places it.
import { hastenOn } from '../../machines/clock';
import { machinesInPlay } from '../../machines/live';
import type { Machine, Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import { benchAt, type BenchPlace } from '../../minigames/bench';
import { BENCH } from '../../minigames/cogs/measures';
import { layWorks, type Placed, type Works } from '../../minigames/cogs/works';
import type { Level } from '../../player/level';
import { FRAME } from '../../props/clockFrame';
import { metres } from '../../scale';

/** What it and the wheel that drives it are called in the machine, and which of the clockwork's rounds it is: the one that a heist's first asks for. */
export const TRAIN = { id: 'going train', what: 'train', drive: 'drive', round: 2 } as const;
/** The star clock's is mended later in a heist, and so is a harder one. */
export const STAR_TRAIN = 3;
/** The clockwork's bench, at the height of the plate. */
export const CLOCK_BENCH = { ...BENCH, top: metres(FRAME.plate) } as const;

export interface Train {
  readonly works: Works;
  /** Which peg each cog is on. */
  placed: Placed;
  isMissing: boolean;
  /** While Mouse is at it, who draws it herself. */
  isPlayed: boolean;
}
const trains = new WeakMap<Part, Train>();
/** A clock's train as it is now: whole, until somebody says otherwise. */
export function trainOf(part: Part): Train {
  let own = trains.get(part);
  if (!own) {
    const works = layWorks(part.works!.round, part.works!.seed);
    trains.set(part, own = { works, placed: works.answer, isMissing: false, isPlayed: false });
  }
  return own;
}
export const trainIn = (machines: readonly Machine[]): Part | undefined => machines.flatMap(({ parts }) => parts).find(({ id }) => id === TRAIN.id);

/** Its cogs are off their pegs, and lie beside it. */
export const takeApart = (part: Part): void => { Object.assign(trainOf(part), { placed: trainOf(part).works.cogs.map(() => undefined), isMissing: true }); };
/** Whole again as it was laid, for a heist that begins anew. */
export const putTogether = (part: Part): void => { Object.assign(trainOf(part), { placed: trainOf(part).works.answer, isMissing: false }); };

/** Has the machine stand still while its train is apart. */
export function tendTrain(run: MachineRun): () => void {
  const part = trainIn([run.machine]);
  return () => {
    if (!part) return;
    const { isMissing } = trainOf(part);
    if (isMissing !== (run.faultOf(part.id) !== undefined)) isMissing ? run.fail(part.id, 'missing') : run.mend(part.id);
  };
}

/** Mended, with its cogs on these pegs: it goes on from where the wheel that drives is, and soon strikes the next quarter. */
export function mendTrain(dressed: object, part: Part, placed: Placed, angle: number, strikesIn: number): void {
  Object.assign(trainOf(part), { placed: [...placed], isMissing: false });
  const run = machinesInPlay(dressed).find(({ machine }) => machine.parts.includes(part));
  if (!run) return;
  run.put(part.by![0], angle);
  hastenOn(run, strikesIn);
}

/** Where Mouse stands at it, if there is room before it. */
export function trainPlace(level: Level, part: Part): BenchPlace | undefined {
  const { at, yaw, room } = part;
  return benchAt(level, CLOCK_BENCH, room!, { ...at, y: at.y - CLOCK_BENCH.top }, yaw);
}
