// Players for the long shot, played by a script: each reads the wind, holds off for it and picks its moment as well as its
// kind. An instrument for tuning, and for the tests.
import { startLongShot, turnTo, type LongRun } from '../../src/minigames/longshot/longshot';
import { FLIES, LONG, SHOULDER, WIND_PULLS } from '../../src/minigames/longshot/measures';
import type { Range } from '../../src/minigames/longshot/place';
import type { Asked } from '../../src/minigames/frame';
import { createRng } from '../../src/rng';
import { metres } from '../../src/scale';

export type LongShooter = (run: LongRun) => Asked;
export const TICK = 1 / 60;
interface Skill {
  /** How much of the wind it allows for, how unsure its eye is on the board, in metres, the most wind it will shoot in, and seconds it is behind. */
  allows: number;
  eye: number;
  calm: number;
  late: number;
  pace: number;
}
const SKILLS = {
  master: { allows: 1, eye: 0, calm: 1.1, late: 0, pace: 1 },
  practised: { allows: 0.7, eye: 0.12, calm: 0.4, late: 0.1, pace: 0.8 },
  careful: { allows: 0.35, eye: 0.2, calm: 0.2, late: 0.2, pace: 0.6 },
  poor: { allows: 0, eye: 0.3, calm: 0.6, late: 0.3, pace: 0.6 },
} satisfies Record<string, Skill>;
export const LONG_SHOOTERS = ['master', 'practised', 'careful', 'poor'] as const;
const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function longShooter(name: keyof typeof SKILLS, range: Range, seed: number): LongShooter {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 733 + 7);
  const off = { right: normal(rng) * metres(skill.eye), up: normal(rng) * metres(skill.eye) };
  const { feet, mark, round } = range;
  const eye = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };
  const [dx, dz] = [mark.x - eye.x, mark.z - eye.z];
  const flat = Math.hypot(dx, dz);
  const right = { x: -dz / flat, z: dx / flat };
  const seen: number[] = [];
  let [on, steady, isResting] = [0, 0, false];
  return (run) => {
    seen.push(run.wind);
    if (seen.length > 1 + Math.round(skill.late / TICK)) seen.shift();
    const wind = seen[0];
    const takes = Math.hypot(flat, mark.y - eye.y) / FLIES;
    const aside = off.right - 0.5 * wind * WIND_PULLS * takes * takes * skill.allows;
    const to = { x: dx + right.x * aside, y: mark.y + off.up - eye.y, z: dz + right.z * aside };
    const side = turnTo(run.yaw, Math.atan2(-to.x, -to.z));
    const up = Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch;
    const gap = Math.hypot(side, up);
    const isAtGlass = run.glass > 0.7;
    const push = Math.min(1, gap / (isAtGlass ? 0.006 : 0.1)) * skill.pace;
    on = gap * Math.hypot(flat, to.y) < LONG[round].board * 0.4 ? on + TICK : 0;
    // Not before the bow is still.
    steady = isAtGlass ? steady + TICK : 0;
    const looses = steady > 0.7 && on > 0.2 + skill.late && Math.abs(wind) < skill.calm;
    // Out of breath before the moment, the eye comes away by itself, and it begins again.
    if (run.breath <= 0) isResting = true;
    if (run.breath > 0.9) isResting = false;
    return { right: (-side / (gap || 1)) * push, up: (up / (gap || 1)) * push, press: false, isHeld: !looses && !isResting && (isAtGlass || gap < 0.2) };
  };
}

export function longShotOut(range: Range, who: LongShooter): LongRun {
  const run = startLongShot(range);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
/** A post in the open, 60 m off and 10 m down. */
export const openRange = (round: Range['round'], seed: number): Range => ({ round, seed, room: 'wallWalk-1', feet: { x: 0, y: 6, z: 0 }, ground: 1, mark: { x: 30, y: 1.95, z: 3 } });
