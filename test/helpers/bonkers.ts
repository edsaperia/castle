// Scripts that play the bonk, each by its own kind: patient (closes in only just after he has looked), hasty (walks straight
// up), a runner, and one who does nothing.
import type { Asked } from '../../src/minigames/frame';
import type { BonkRun } from '../../src/minigames/bonk/bonk';
import { LEADING } from '../../src/minigames/bonk/measures';
import { along } from '../../src/minigames/bonk/lead';

const TICK = 1 / 60;
const NOTHING: Asked = { right: 0, up: 0, press: false, isHeld: false };
export type Bonker = 'patient' | 'hasty' | 'runner' | 'idle';

/** The stick that goes towards a place. */
function towards({ x, z, yaw }: BonkRun['player'], to: { x: number; z: number }, size = 1): Pick<Asked, 'right' | 'up'> {
  const [dx, dz] = [to.x - x, to.z - z];
  const far = Math.hypot(dx, dz) || 1;
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { right: ((dx * cos - dz * sin) / far) * size, up: ((-dx * sin - dz * cos) / far) * size };
}

export function playBonk(run: BonkRun, kind: Bonker): BonkRun {
  /** How far along the way they are. */
  let gone = 0;
  let wentOnAt = -Infinity;
  while (!run.result && run.time < 200) {
    const { guard, player, time, lead } = run;
    const far = Math.hypot(guard.x - player.x, guard.z - player.z);
    if (run.happenings.at(-1)?.kind === 'goes on') wentOnAt = run.happenings.at(-1)!.at;
    const isStopped = guard.speed === 0;
    let asked: Asked = NOTHING;
    if (kind !== 'idle') {
      while (Math.hypot(along(lead.way, gone).x - player.x, along(lead.way, gone).z - player.z) < 0.25 && gone < 200) gone += 0.05;
      const go = towards(player, far < 0.8 ? guard : along(lead.way, gone));
      if (run.canBonk) asked = { ...NOTHING, press: true };
      else if (kind === 'hasty') asked = { ...NOTHING, ...go };
      else if (kind === 'runner') asked = { ...NOTHING, ...go, fast: true };
      // Just after a look there is time for the last of it: up to him at a walk, and then on tiptoe.
      else if (isStopped) asked = NOTHING;
      else if (far > LEADING[lead.round].reach + 0.25 || time - wentOnAt < 4.5 && far > 1.02) asked = { ...NOTHING, ...go };
      else if (time - wentOnAt < 5.6) asked = { ...NOTHING, ...go, crouch: true };
    }
    run.tick(TICK, asked);
  }
  return run;
}
