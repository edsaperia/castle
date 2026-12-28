// Players for the sweep, played by a script: each sees a way through as it is just now, and goes as near its moment as its
// kind can. An instrument for tuning, and for the tests.
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { wayThrough, type Lanes, type Step } from '../../src/minigames/sweep/floor';
import { FOX } from '../../src/minigames/sweep/measures';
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
  let [goes, off, from] = [0, { side: 0 }, 0];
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
      from = run.time;
      goes = Math.max(run.time + 0.06, step.leaves + Math.abs(normal(rng)) * skill.late);
      off = { side: normal(rng) * skill.aims };
    }
    const here = run.lanes.strips.findIndex((far) => Math.abs(far - run.fox.far) < 0.05);
    const there = run.lanes.strips.findIndex((far) => Math.abs(far - step!.far) < 0.05);
    const wide = run.lanes.half - FOX;
    const side = Math.max(-1, Math.min(1, (step.side + off.side) / wide)) * 0.92;
    const asked = { right: Math.abs(side) < 0.13 && Math.abs(run.fox.side) > 0.02 ? 0.13 : side, up: there - here === 2 ? 1 : there === here ? -1 : 0, press: false };
    return { ...asked, isHeld: run.time < goes || run.time - from < 0.04 };
  };
}

export function sweepOut(lanes: Lanes, who: Sweeper): SweepRun {
  const run = startSweep(lanes);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
