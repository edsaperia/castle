// Somebody patient, as a script: they stay out of the light while he may look, and close in just after he has. The search
// for a place asks it whether the thing can be done there, and the tests play it.
import { pressed } from '../pressed';
import { NOTHING_ASKED, type Asked } from '../frame';
import { BONKS, type BonkRun } from './bonk';
import { along, lengthOf } from './lead';
import { LEADING } from './measures';

const NOTHING = NOTHING_ASKED;

/** The stick that goes towards a place. */
export function towards({ x, z, yaw }: BonkRun['player'], to: { x: number; z: number }): Pick<Asked, 'right' | 'up'> {
  const [dx, dz] = [to.x - x, to.z - z];
  const far = Math.hypot(dx, dz) || 1;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { right: (dx * cos - dz * sin) / far, up: (-dx * sin - dz * cos) / far };
}

/** What they ask for in each tick. */
export function patience(run: BonkRun): () => Asked {
  const { way, round } = run.lead;
  const whole = lengthOf(way);
  /** How far along the way they are. */
  let gone = 0;
  return () => {
    const { guard, player, time } = run;
    const wentOnAt = run.happenings.filter(({ kind }) => kind === 'goes on').at(-1)?.at ?? -Infinity;
    if (run.isLooking) return NOTHING;
    if (run.canBonk) return { ...NOTHING, deeds: pressed(run.deeds, BONKS) };
    while (gone < whole && Math.hypot(along(way, gone).x - player.x, along(way, gone).z - player.z) < 0.25) gone += 0.05;
    if (guard.speed === 0) return NOTHING;
    const far = Math.hypot(guard.x - player.x, guard.z - player.z);
    const go = towards(player, far < 0.8 ? guard : along(way, gone));
    if (far > LEADING[round].reach + 0.25 || time - wentOnAt < 4.5 && far > 1.02) return { ...NOTHING, ...go };
    return time - wentOnAt < 5.6 ? { ...NOTHING, ...go, crouch: true } : NOTHING;
  };
}

/** Plays it to its end. */
export function playPatiently(run: BonkRun): BonkRun {
  const ask = patience(run);
  while (!run.result && run.time < 200) run.tick(1 / 60, ask());
  return run;
}
