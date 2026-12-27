// Players for the steady paw, played by a script: each follows the hook as surely, and as fast, as its kind, and waits for
// the sleeper's breath as well as it can judge. An instrument for tuning, and for the tests.
import { startPaw, type PawRun } from '../../src/minigames/paw/paw';
import { onWire } from '../../src/minigames/paw/wire';
import { NOTHING_ASKED, type Asked, type Round } from '../../src/minigames/frame';
import { createRng } from '../../src/rng';
import { metres } from '../../src/scale';

export type Paw = (run: PawRun) => Asked;
export const TICK = 1 / 60;

interface Skill {
  /** How much of the stick's way it uses, and how far its thumb wanders from the middle of the way. */
  pace: number;
  wanders: number;
  /** Seconds it is behind what it sees, and seconds before the breath at which it will still set out over a bend. */
  late: number;
  leaves: number;
}
const SKILLS = {
  master: { pace: 0.95, wanders: 0, late: 0, leaves: 1.9 },
  practised: { pace: 0.85, wanders: metres(0.012), late: 0.08, leaves: 2.2 },
  careful: { pace: 0.7, wanders: metres(0.016), late: 0.14, leaves: 2.4 },
  poor: { pace: 0.6, wanders: metres(0.028), late: 0.24, leaves: 1 },
} satisfies Record<string, Skill>;
export const PAWS = ['master', 'practised', 'careful', 'poor'] as const;

export function paws(name: keyof typeof SKILLS, seed: number): Paw {
  const skill: Skill = SKILLS[name];
  const rng = createRng(seed * 613 + 11);
  const seen: { far: number; x: number; y: number; until: number; heave: number }[] = [];
  let [t, isHeld, goal] = [rng() * 9, false, 0];
  return (run) => {
    t += TICK;
    seen.push({ far: run.far, ...run.ring, until: run.until, heave: run.heave });
    if (seen.length > 1 + Math.round(skill.late / TICK)) seen.shift();
    const now = seen[0];
    const { dips, long } = run.wire;
    if (run.stirring !== undefined) isHeld = false;
    if (!isHeld) {
      // Still, with time enough for the next bend: up it goes.
      if (run.stirring !== undefined || now.heave > 0 || now.until < skill.leaves) return NOTHING_ASKED;
      isHeld = true;
      goal = dips.find((at) => at > now.far + metres(0.05)) ?? long + metres(0.02);
    }
    const left = goal - now.far;
    // There, or his breath is on them: it is let go.
    if (left < metres(0.012) && goal <= long || now.until < 0.08 || now.heave > 0.2) {
      isHeld = false;
      return NOTHING_ASKED;
    }
    const ahead = run.placed(onWire(run.wire, Math.min(goal, now.far + metres(0.03))));
    const end = run.wire.points.at(-1)!;
    const aim = now.far > long - metres(0.03) ? run.placed({ x: end.x + metres(0.02), y: end.y - metres(0.05) }) : ahead;
    const wander = skill.wanders * (0.6 * Math.sin(t * 2.3) + 0.4 * Math.sin(t * 5.1 + 1));
    const [dx, dy] = [aim.x - now.x + wander, aim.y - now.y + wander * Math.cos(t * 3.1)];
    const size = Math.hypot(dx, dy) || 1;
    return { right: (dx / size) * skill.pace, up: (dy / size) * skill.pace, press: false, isHeld: true };
  };
}

/** Plays it to its end, or gives up after five minutes. */
export function pawOut(round: Round, seed: number, who: Paw): PawRun {
  const run = startPaw(round, seed);
  for (let i = 0; i < 300 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
