// Players for the bank shot, played by a script: each lines a shot up as well as its eye allows, and does better after
// each miss, as a person does. An instrument for tuning, and for the tests.
import type { Level } from '../../src/player/level';
import { startBank, type BankRun } from '../../src/minigames/bank/bank';
import { SHOULDER } from '../../src/minigames/bank/measures';
import { cameraAt, sideOf, type Bank } from '../../src/minigames/bank/place';
import { turnTo } from '../../src/sums';
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { createRng } from '../../src/rng';

export type Banker = (run: BankRun) => Asked;
export const TICK = 1 / 60;

interface Skill {
  /** How far off its aim is at first, in radians, and what is left of that after each miss. */
  eye: number;
  learns: number;
  /** Seconds to look about, and how unsure it is of the moment, for a shield that turns. */
  looks: number;
  moment: number;
  pace: number;
}
const SKILLS = {
  master: { eye: 0, learns: 0.5, looks: 0.4, moment: 0, pace: 1 },
  practised: { eye: 0.01, learns: 0.55, looks: 0.9, moment: 0.05, pace: 0.8 },
  careful: { eye: 0.02, learns: 0.6, looks: 1.8, moment: 0.1, pace: 0.6 },
  poor: { eye: 0.045, learns: 0.75, looks: 2.2, moment: 0.25, pace: 0.6 },
} satisfies Record<string, Skill>;
export const BANKERS = ['master', 'practised', 'careful', 'poor'] as const;

const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function banker(name: keyof typeof SKILLS, seed: number): Banker {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 911 + 5);
  let [rope, shots, since, still] = [-1, -1, 0, 0];
  let off = { side: 0, up: 0, moment: 0 };
  let missed = 0;
  return (run) => {
    if (run.showing !== undefined || run.flight) return NOTHING_ASKED;
    const next = run.cutAt.findIndex((at) => at === undefined);
    if (next < 0) return NOTHING_ASKED;
    // Let go beside a shield, where nothing comes of it, it looks again.
    if (next !== rope || run.misses !== shots || run.happenings.at(-1)?.kind === 'nothing there' && run.time - run.happenings.at(-1)!.at < TICK / 2) {
      missed = next === rope ? missed + (run.misses !== shots ? 1 : 0.5) : 0;
      [rope, shots, since, still] = [next, run.misses, run.time, 0];
      const share = skill.eye * skill.learns ** missed;
      off = { side: normal(rng) * share, up: normal(rng) * share, moment: normal(rng) * skill.moment };
    }
    const { aim, shields } = run.bank.ways[next];
    const { x, y, z } = run.bank.feet;
    // From behind the shoulder, not from where the picture has closed in to.
    const from = cameraAt({ x, y: y + SHOULDER, z }, run.yaw, run.pitch);
    const side = turnTo(run.yaw, sideOf(from, aim)) + off.side;
    const up = Math.atan2(aim.y - from.y, Math.hypot(aim.x - from.x, aim.z - from.z)) - run.pitch + off.up;
    const gap = Math.hypot(side, up);
    const isHeld = gap < 0.12;
    const push = Math.min(1, gap / (isHeld ? 0.03 : 0.15)) * skill.pace;
    still = gap < 0.002 ? still + TICK : 0;
    // A shield that turns sends it there twice in each to and fro.
    const { turns } = run.bank.shields[shields[0]];
    const phase = ((run.turning + off.moment) / turns.every) * 2;
    const isMoment = !turns.by || Math.abs(phase - Math.round(phase)) * turns.every / 2 < TICK;
    const looses = still > 0.25 && run.time - since > skill.looks && isMoment;
    return { right: (-side / (gap || 1)) * push, up: (up / (gap || 1)) * push, press: false, isHeld: isHeld && !looses };
  };
}

/** Plays a bank shot to its end, or gives up after ten minutes. */
export function bankOut(bank: Bank, level: Level, who: Banker): BankRun {
  const run = startBank(bank, level);
  for (let i = 0; i < 600 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
