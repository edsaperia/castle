// The levers of a castle's machines, for a heist: what a lever opens is found shut, and the machine still, until one of the
// crew comes up to it. Any machine with a part of the kind `lever` has it so: what drives the lever is what it opens.
import type { Vec } from '../clatter/clatter';
import { metres } from '../scale';
import type { MachineRun } from './run';

/** A lever is thrown by coming within this of it, on its own floor. */
export const LEVER_REACH = metres(1.4);
const FLOOR_APART = metres(3);
/** Seconds in which a machine has come to rest, part by part: less than a waiter takes to go up. */
const SETTLES = 5;

export interface Levers {
  /** Shuts whatever is new here, and throws the lever that somebody has come up to. Gives the machine that it set going. */
  come(runs: readonly MachineRun[], at: Vec): MachineRun | undefined;
  /** All of them shut again, for another go. */
  reset(): void;
  /** Everything open, as one finds a castle without a heist. */
  open(): void;
}

export function createLevers(): Levers {
  let shut = new Set<MachineRun>();
  const levers = (run: MachineRun) => run.machine.parts.filter(({ kind }) => kind === 'lever');
  const thrown = (run: MachineRun, set: (id: string) => void) => levers(run).forEach(({ by = [] }) => by.forEach(set));
  return {
    come(runs, at) {
      for (const run of runs) {
        if (shut.has(run) || !levers(run).length) continue;
        shut.add(run);
        // What is wrong with it besides is left as it is.
        thrown(run, (id) => { if (!run.faultOf(id)) run.fail(id, 'shut'); });
        // It has come to rest long since, and what goes to and fro is found where it sets out from, wherever it had got to.
        const setOut = () => run.machine.parts.forEach(({ id, rests }) => { if (rests !== undefined) run.put(id, 0); });
        setOut();
        run.tick(SETTLES);
        setOut();
      }
      for (const run of runs) {
        const near = levers(run).find((lever) => Math.hypot(lever.at.x - at.x, lever.at.z - at.z) < LEVER_REACH && Math.abs(lever.at.y - at.y) < FLOOR_APART / 2 + metres(0.5));
        const opens = near?.by?.filter((id) => run.faultOf(id) === 'shut') ?? [];
        if (!opens.length) continue;
        opens.forEach((id) => run.mend(id));
        return run;
      }
      return undefined;
    },
    reset() { shut = new Set(); },
    open() {
      for (const run of shut) thrown(run, (id) => { if (run.faultOf(id) === 'shut') run.mend(id); });
      shut = new Set();
    },
  };
}
