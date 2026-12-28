// Where a guard's sight reaches, as plain numbers, for drawing it: his lantern's light on the floor is his sight, and ends
// just where it does (#188, #230's players). What he sees is worked out elsewhere (`senses.ts`, the minigames' own rules);
// this only says where it is, so that it can be drawn.
import type { GuardBody } from './guards';
import type { Cone } from './senses';

/** Where he stands, the way he looks, how far and how wide he sees, and how far he has noticed whoever plays (0 to 1). */
export interface SightShape {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly reach: number;
  readonly halfAngle: number;
  /**
   * 0 calm; up to a half while he has his first glimpses, which shows before he knows it himself; from a half to 1 as he
   * grows sure, unsure or searching; 1 giving chase.
   */
  readonly noticed: number;
}

/** How far he has noticed whoever plays, by his state and awareness. */
export function noticedBy({ state, awareness }: Pick<GuardBody, 'state' | 'awareness'>): number {
  if (state === 'chasing') return 1;
  if (state === 'patrolling') return 0.5 * Math.min(1, awareness * 3);
  return 0.5 + 0.5 * Math.min(1, Math.max(0, awareness - 0.5) * 1.4);
}

/**
 * A guard of the minigames (past the guards, the bonk), who looks where his head is turned. His cone is what `coneOf` says
 * of whoever plays as they are now, crouched or not, and of the light where he looks.
 */
export const sightShapeOf = (body: GuardBody, { reach, halfAngle }: Cone): SightShape => ({
  x: body.x, y: body.y, z: body.z, yaw: body.yaw + (body.head ?? 0), reach, halfAngle, noticed: noticedBy(body),
});
