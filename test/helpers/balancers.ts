// Players for balancing, played by a script: each sees the lean as late as its kind, pushes against it as surely, and gets
// down before a gust as well as it can judge. An instrument for tuning, and for the tests.
import { startBalance, type BalanceRun } from '../../src/minigames/balance/balance';
import type { Course } from '../../src/minigames/balance/place';
import type { Asked } from '../../src/minigames/frame';
import { SLIP } from '../../src/minigames/balance/measures';
import { createRng } from '../../src/rng';

export type Balancer = (run: BalanceRun) => Asked;
export const TICK = 1 / 60;
interface Skill {
  /** Seconds behind what it sees; how hard it pushes against a lean, and against its growing; and how unsure its thumb is. */
  late: number;
  against: number;
  eases: number;
  shakes: number;
  /** Seconds before a gust at which it gets down, give or take, and seconds after it until it is up again. */
  down: number;
  sure: number;
  up: number;
  hurries: number;
  /** Whether it stays up, and leans into the wind. */
  stands?: boolean;
}
const SKILLS = {
  master: { late: 0, against: 4, eases: 1.6, shakes: 0, down: 0.15, sure: 0, up: 0.02, hurries: 0.5 },
  bold: { late: 0.05, against: 4, eases: 1.6, shakes: 0, down: 0, sure: 0, up: 0.02, hurries: 0.3, stands: true },
  practised: { late: 0.12, against: 3, eases: 0.9, shakes: 0.15, down: 0.45, sure: 0.12, up: 0.15, hurries: 0.4 },
  careful: { late: 0.2, against: 2.2, eases: 0.5, shakes: 0.3, down: 0.75, sure: 0.2, up: 0.4, hurries: 0 },
  poor: { late: 0.3, against: 1.8, eases: 0.2, shakes: 0.5, down: 0.45, sure: 0.4, up: 0.5, hurries: 0 },
} satisfies Record<string, Skill>;
export const BALANCERS = ['master', 'bold', 'practised', 'careful', 'poor'] as const;

export function balancer(name: keyof typeof SKILLS, seed: number): Balancer {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 419 + 13);
  const seen: { lean: number; until: number; blows: number }[] = [];
  let [t, wait, shake, down] = [rng() * 9, 0.4, 0, skill.down];
  let last = 0;
  return (run) => {
    t += TICK;
    seen.push({ lean: run.lean, until: run.until, blows: run.gust.blows });
    if (seen.length > 1 + Math.round(skill.late / TICK)) seen.shift();
    const { lean, until, blows } = seen[0];
    const grows = (lean - last) / TICK;
    last = lean;
    shake = skill.shakes * (0.6 * Math.sin(t * 3.1) + 0.4 * Math.sin(t * 7.3 + 1));
    // On a rope they wait for it to hang still again, but for the boldest.
    const isDown = !skill.stands && (until < down || blows > 0 || (run.isSwinging && !run.isUp));
    if (isDown || run.hangs !== undefined) {
      if (blows > 0) down = Math.max(0.02, skill.down + (rng() * 2 - 1) * skill.sure);
      wait = skill.up;
    } else wait -= TICK;
    const right = Math.max(-1, Math.min(1, -((lean + (skill.stands ? run.gust.way * (blows > 0 ? 0.25 : until < 0.35 ? 0.35 : 0) : 0)) * skill.against + grows * skill.eases * 0.3) + shake));
    return { right, up: skill.hurries, press: false, isHeld: run.hangs !== undefined ? run.canClimb && run.hangs > SLIP.takes + skill.late : !isDown && wait <= 0 };
  };
}

export function balanceOut(course: Course, who: Balancer): BalanceRun {
  const run = startBalance(course);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
/** A ledge and a beam in the open, for no castle in particular. */
export const plainCourse = (round: Course['round'], seed: number): Course => ({
  round, seed, room: 'hall', stretches: [
    { kind: 'ledge', room: 'chamber', from: { x: 0, y: 4, z: 0 }, to: { x: 4, y: 4, z: 0 }, out: { x: 0, z: 1 }, drop: 4, lands: { x: 4, y: 3, z: -1 } },
    { kind: 'beam', room: 'hall', from: { x: 0, y: 2, z: 10 }, to: { x: 4.8, y: 2, z: 10 }, drop: 2, lands: { x: 4, y: 0, z: 10 } },
  ],
});
/** A rope across a drop, in the open: 10 m, and the far end a little lower. */
export const plainRope = (round: Course['round'], seed: number): Course => ({
  round, seed, room: '', stretches: [{ kind: 'rope', room: '', rope: 1, isBuilt: true, from: { x: 0, y: 9, z: 0 }, to: { x: 5, y: 8.6, z: 0 }, drop: 8, lands: { x: 5.6, y: 8.3, z: 0 } }],
});
