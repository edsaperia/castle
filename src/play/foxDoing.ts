// What the prototypes have the fox's paws doing, for its poses (src/player/foxActs.ts): read from the abilities each
// picture, with what was seen at the last one, so that a shot or a throw is told once.
import type { Doing } from '../player/foxActs';
import type { Player } from '../player/movement';
import type { Abilities } from './abilities';
import type { Thing } from './carry';
import { chestOf } from './grapple';

/** What was seen at the last picture. */
export interface Watch { readonly reloading: number; readonly held: Thing | undefined }
export const NOTHING_SEEN: Watch = { reloading: 0, held: undefined };

/** Faster than this, 0.5 m/s, a thing let go was thrown, not put down. */
const THROWN = 0.25;

/**
 * `aim`, if the player is aiming down the sights, is the yaw and pitch the bow is aimed along. Aiming is only on foot
 * with empty paws.
 */
export function doingOf(abilities: Abilities | undefined, player: Player, aim: { yaw: number; pitch: number } | undefined, seen: Watch): { doing: Doing; seen: Watch } {
  if (!abilities) return { doing: {}, seen: NOTHING_SEEN };
  const { grip, rope, things, reloading } = abilities;
  let hold: Doing['hold'];
  if (grip?.on === 'wall') hold = { on: 'wall', out: [grip.out.x, grip.out.z] };
  else if (grip?.on === 'ceiling') hold = { on: 'ceiling' };
  else if (rope) {
    const chest = chestOf(player);
    const [dx, dy, dz] = [rope.hold.anchor.x - chest.x, rope.hold.anchor.y - chest.y, rope.hold.anchor.z - chest.z];
    const length = Math.hypot(dx, dy, dz) || 1;
    hold = { on: 'rope', up: [dx / length, dy / length, dz / length], isPulled: rope.phase === 'pull' };
  }
  const held = things.held;
  const was = seen.held;
  const threw = was !== undefined && held === undefined && was.state === 'moving' && Math.hypot(was.velocity.x, was.velocity.y, was.velocity.z) > THROWN;
  return {
    doing: {
      ...(hold && { hold }),
      ...(aim && !hold && !held && { aim }),
      ...(held && { isCarrying: true }),
      ...(reloading > seen.reloading + 1e-6 && { shot: true }),
      ...(threw && { threw: true }),
    },
    seen: { reloading, held },
  };
}
