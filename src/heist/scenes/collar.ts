// The end of a plan that falls apart: a guard comes out of nowhere and has them by the collar, and there the picture stops.
// He takes hold as in a scene past the guards (src/minigames/evade/caught.ts). Plain data, no drawing.
import type { GuardBody } from '../../guards/guards';
import { byTheScarf } from '../../minigames/evade/caught';
import type { Level } from '../../player/level';
import type { Player } from '../../player/movement';
import { metres } from '../../scale';
import type { CrewName } from '../ask';
import { shotOfTwo, type Shot } from './shots';

/** He runs in from as far as this, the furthest that there is room for. */
const FROM = [2.6, 2, 1.5, 1.1, 0.8].map(metres);
/** Where he comes from, as an angle from straight behind them, the best first. */
const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI] as const;
/** Half as wide as he is, and as tall as a lintel has to be for him. */
const [BODY, TALL] = [metres(0.28), metres(1.7)];
/** How much higher his face is than a fox's, whom the shot is made for. */
const TALLER = metres(0.3);

export interface Collar {
  /** Whoever is caught, and the guard, so many seconds in. */
  at(seconds: number): { readonly player: Player; readonly guard: GuardBody };
  readonly shot: Shot;
}

/** Where he comes from: a spot he can stand on, with nothing between. */
export function comesFrom(level: Level, { x, y, z, yaw }: Player): { x: number; y: number; z: number } {
  const waist = y + metres(0.8);
  for (const far of FROM) for (const round of ROUND) {
    // Forward is (-sin, -cos) of a yaw.
    const [dx, dz] = [Math.sin(yaw + round), Math.cos(yaw + round)];
    const at = { x: x + dx * far, z: z + dz * far };
    const ground = level.surfaceBelow(at.x, at.z, y + 0.25, y - 0.25);
    if (ground === undefined || level.nearest(at.x, at.z, ground + 0.2, ground + TALL, BODY)) continue;
    if (level.cast?.(x, waist, z, dx, 0, dz, far + BODY)) continue;
    return { ...at, y: ground };
  }
  // In the tightest corner of all he is simply there.
  return { x: x + Math.sin(yaw) * metres(0.7), y, z: z + Math.cos(yaw) * metres(0.7) };
}

export function byTheCollar(level: Level, who: CrewName, player: Player): Collar {
  const held = byTheScarf(comesFrom(level, player), player);
  let gone = 0;
  const now = (seconds: number) => {
    held.tick(Math.max(0, seconds - gone));
    gone = Math.max(gone, seconds);
    const { x, y, z, yaw, isRunning, stride } = held.guard;
    return {
      player: held.player,
      guard: { x, y, z, yaw, stride, state: 'chasing' as const, awareness: 1, speed: isRunning ? metres(4) : 0, down: 0, hasLantern: true, ...(!isRunning && { act: { clip: 'hold up' } }) },
    };
  };
  // Where he will stand: he comes to just this far from them.
  const from = held.guard;
  const far = Math.hypot(from.x - player.x, from.z - player.z);
  const k = Math.min(1, metres(0.75) / Math.max(far, 1e-6));
  const stands = { x: player.x + (from.x - player.x) * k, y: player.y + TALLER, z: player.z + (from.z - player.z) * k };
  return { at: now, shot: shotOfTwo(level, { who, at: player, facing: player.yaw }, { who: 'fox', at: stands, facing: from.yaw }, [0, 0]) };
}
