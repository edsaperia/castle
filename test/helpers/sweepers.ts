// Players for the sweep, played by a script: each sees a way through as it is just now, and goes as near its moment as its
// kind can. An instrument for tuning, and for the tests.
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { pressed } from '../../src/minigames/pressed';
import { wayThrough, type Lanes, type Step } from '../../src/minigames/sweep/floor';
import { startSweep, type SweepRun } from '../../src/minigames/sweep/sweep';
import { createRng } from '../../src/rng';
import { metres } from '../../src/scale';

export type Sweeper = (run: SweepRun) => Asked;
export const TICK = 1 / 60;

interface Skill {
  /** Seconds to look before each dash; how unsure of the moment, in seconds; and what is kept clear of the light. */
  looks: number;
  late: number;
  spare: number;
}
const SKILLS = {
  master: { looks: 0.1, late: 0, spare: metres(0.08) },
  practised: { looks: 0.5, late: 0.08, spare: metres(0.18) },
  careful: { looks: 1.2, late: 0.16, spare: metres(0.25) },
  poor: { looks: 0.6, late: 0.34, spare: metres(0.08) },
} satisfies Record<string, Skill>;
export const SWEEPERS = ['master', 'practised', 'careful', 'poor'] as const;
const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function sweeper(name: keyof typeof SKILLS, seed: number): Sweeper {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 277 + 3);
  let step: Step | undefined;
  let goes = 0;
  let wait = skill.looks;
  return (run) => {
    if (run.dash || run.caught !== undefined || run.isAcross) {
      [step, wait] = [undefined, skill.looks];
      return NOTHING_ASKED;
    }
    // Let go where it already was, nothing comes of it, and it looks again.
    if (step && run.time > goes + 0.2) [step, wait] = [undefined, skill.looks];
    if ((wait -= TICK) > 0) return NOTHING_ASKED;
    if (!step) {
      step = (wayThrough(run.lanes, run.time, run.fox, skill.spare) ?? wayThrough(run.lanes, run.time, run.fox))?.[0];
      if (!step) { wait = 0.2; return NOTHING_ASKED; }
      goes = Math.max(run.time + 0.06, step.leaves + Math.abs(normal(rng)) * skill.late);
    }
    if (run.time < goes) return NOTHING_ASKED;
    // The arrow at the place that it goes to.
    const { far, side } = step;
    const { id } = run.reach.find(({ to }) => Math.hypot(to.far - far, to.side - side) < 0.01)!;
    return { ...NOTHING_ASKED, deeds: pressed(run.reach, id) };
  };
}

export function sweepOut(lanes: Lanes, who: Sweeper): SweepRun {
  const run = startSweep(lanes);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
