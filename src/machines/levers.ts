// The levers of a castle's machines, for a heist: what a lever opens is found shut, and the machine still, until one of the
// crew throws it (`src/heist/leverScene.ts`). Any machine with a part of the kind `lever` has it so: what drives the lever is what it opens.
import type { Vec } from '../clatter/clatter';
import { metres } from '../scale';
import type { Part } from './machine';
import type { MachineRun } from './run';

/** A lever is in reach within this of it, on its own floor: for whoever is there for it; and for anybody else, who has to go right up to it. */
export const LEVER_REACH = metres(1.4);
export const LEVER_PASSED = metres(0.95);
const FLOOR_APART = metres(3);
/** Radians it leans out from the wall it is on, as it is found and thrown over; and how far out from its foot it is pinned. */
export const LEVER_LEANS = { from: 0.7, to: 2 } as const;
export const LEVER_PIN = metres(0.07);
/** Where its knob is, `moved` from 0 to 1 of its way over. */
export function knobOf({ at, yaw, size }: Part, moved: number): Vec {
  const leans = LEVER_LEANS.from + (LEVER_LEANS.to - LEVER_LEANS.from) * moved;
  const out = LEVER_PIN + Math.sin(leans) * size;
  return { x: at.x + Math.sin(yaw) * out, y: at.y + Math.cos(leans) * size, z: at.z + Math.cos(yaw) * out };
}

/** A lever that somebody has come up to, and how far off it is, as a share of the reach: `throws` has it over, and what it opens is open. */
export interface AtLever { readonly run: MachineRun; readonly lever: Part; readonly far: number; throws(): void }

/** Seconds in which a machine has come to rest, part by part: less than a waiter takes to go up. */
const SETTLES = 5;

export interface Levers {
  /** Shuts whatever is new here, and gives the lever that somebody has come up to, if it is still to be thrown; from so many times its reach. */
  come(runs: readonly MachineRun[], at: Vec, isSent: boolean, within?: number): AtLever | undefined;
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
    come(runs, at, isSent, within = 1) {
      const reach = isSent ? LEVER_REACH : LEVER_PASSED;
      const farOf = (lever: Part) => Math.hypot(lever.at.x - at.x, lever.at.z - at.z) / reach;
      for (const run of runs) {
        if (shut.has(run) || !levers(run).length) continue;
        shut.add(run);
        for (const { id } of run.machine.parts) run.bare(id, false);
        // What is wrong with it besides is left as it is.
        thrown(run, (id) => { if (!run.faultOf(id)) run.fail(id, 'shut'); });
        // It has come to rest long since, and what goes to and fro is found where it sets out from, wherever it had got to.
        const setOut = () => run.machine.parts.forEach(({ id, kind, rests }) => { if (rests !== undefined || kind === 'lever') run.put(id, 0); });
        setOut();
        run.tick(SETTLES);
        setOut();
      }
      for (const run of runs) {
        // One that is stuck is of no use to anybody.
        const near = levers(run).find((lever) => !run.faultOf(lever.id) && farOf(lever) < within && Math.abs(lever.at.y - at.y) < FLOOR_APART / 2 + metres(0.5));
        const opens = near?.by?.filter((id) => run.faultOf(id) === 'shut') ?? [];
        if (!near || !opens.length) continue;
        return { run, lever: near, far: farOf(near), throws() { run.put(near.id, 1); opens.forEach((id) => run.mend(id)); } };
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
