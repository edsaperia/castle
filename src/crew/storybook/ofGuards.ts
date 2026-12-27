// What the guards make one of the crew feel: a guard that wonders, near enough to see it, makes it prick up; one that is
// after it, wherever it is, frightens it.
import { metres } from '../../scale';
import type { Feeling } from '../acts';

/** Further off than this, 14 m, a guard that only looks about is no matter. */
const NEAR = metres(14);

export function feelingOfGuards(guards: readonly { readonly x: number; readonly y: number; readonly z: number; readonly state: string }[], at: { readonly x: number; readonly y: number; readonly z: number }): Feeling | undefined {
  if (guards.some(({ state }) => state === 'chasing')) return 'afraid';
  const isNear = guards.some(({ x, y, z, state }) => (state === 'suspicious' || state === 'searching') && Math.hypot(x - at.x, y - at.y, z - at.z) < NEAR);
  return isNear ? 'alert' : undefined;
}
