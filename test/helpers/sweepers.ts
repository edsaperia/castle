// Players for the sweep, played by a script: each sees a way through as it is just now, and goes as near its moment as its
// kind can. An instrument for tuning, and for the tests.
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { wayThrough, type Lanes, type Step } from '../../src/minigames/sweep/floor';
import { DASH } from '../../src/minigames/sweep/measures';
import { startSweep, type SweepRun } from '../../src/minigames/sweep/sweep';
import { createRng } from '../../src/rng';
import { metres } from '../../src/scale';

export type Sweeper = (run: SweepRun) => Asked;
export const TICK = 1 / 60;

interface Skill {
  /** Seconds to look before each dash; how unsure of the moment, in seconds; how unsure of the place; and what is kept clear of the light. */
  looks: number;
  late: number;
  aims: number;
  spare: number;
}
const SKILLS = {
  master: { looks: 0.1, late: 0, aims: 0, spare: metres(0.08) },
  practised: { looks: 0.5, late: 0.08, aims: metres(0.1), spare: metres(0.18) },
  careful: { looks: 1.2, late: 0.16, aims: metres(0.18), spare: metres(0.25) },
  poor: { looks: 0.6, late: 0.34, aims: metres(0.35), spare: metres(0.08) },
} satisfies Record<string, Skill>;
export const SWEEPERS = ['master', 'practised', 'careful', 'poor'] as const;
const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function sweeper(name: keyof typeof SKILLS, seed: number): Sweeper {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 277 + 3);
  let step: Step | undefined;
  let [goes, off, from] = [0, { far: 0, side: 0 }, 0];
  let wait = skill.looks;
  return (run) => {
    if (run.dash || run.caught !== undefined || run.isAcross) {
      [step, wait] = [undefined, skill.looks];
      return NOTHING_ASKED;
    }
    if ((wait -= TICK) > 0) return NOTHING_ASKED;
    if (!step) {
      step = (wayThrough(run.lanes, run.time, run.fox, skill.spare) ?? wayThrough(run.lanes, run.time, run.fox))?.[0];
      if (!step) { wait = 0.2; return NOTHING_ASKED; }
      from = run.time;
      goes = Math.max(run.time + 0.06, step.leaves + Math.abs(normal(rng)) * skill.late);
      off = { far: normal(rng) * skill.aims, side: normal(rng) * skill.aims };
    }
    const to = { far: Math.min(run.lanes.long + metres(0.2), step.far + off.far) - run.fox.far, side: step.side + off.side - run.fox.side };
    const long = Math.hypot(to.far, to.side) || 1;
    const push = Math.min(1, 0.15 + (0.8 * (Math.min(long, DASH.most) - DASH.least)) / (DASH.most - DASH.least) + 0.002);
    const asked = { right: (to.side / long) * push, up: (to.far / long) * push, press: false };
    return { ...asked, isHeld: run.time < goes || run.time - from < 0.04 };
  };
}

export function sweepOut(lanes: Lanes, who: Sweeper): SweepRun {
  const run = startSweep(lanes);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
