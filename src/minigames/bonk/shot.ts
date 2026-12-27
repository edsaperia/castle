// Where a moment with several people in it is best seen from: somewhere round them, with every one of them in plain sight.
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { isClearIn } from '../evade/sight';
import type { Spot } from './lead';

const ROUND = 20;
const FAR = [metres(3), metres(2.4), metres(1.8)] as const;
const HIGH = [metres(1.7), metres(2.2)] as const;
/** Something solid nearer to the camera than this would fill the picture. */
const CLEAR = metres(0.3);

/** What stands about on the floor, and is not in the castle's own stone: a suit of armour, say. It fills the picture from nearer than the one, and hides whoever is behind it within the other. */
const [FILLS, HIDES] = [metres(1.3), metres(0.35)];
/** How far a place is, seen from above, from the line between two others. */
function offLine(at: Spot, from: Spot, to: Spot): number {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const k = Math.min(1, Math.max(0, ((at.x - from.x) * dx + (at.z - from.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(from.x + dx * k - at.x, from.z + dz * k - at.z);
}

/** `across` is the way along which they stand, as a yaw: from its side they are apart in the picture. With `isRight`, from its right if it can be, where a guard has whoever he leads. */
export function shotOf(level: Level, people: readonly Spot[], across: number, isRight = false, stands: readonly Spot[] = []): View | undefined {
  const isClear = isClearIn(level);
  const middle = { x: 0, y: 0, z: 0 };
  for (const { x, y, z } of people) [middle.x, middle.y, middle.z] = [middle.x + x / people.length, middle.y + y / people.length, middle.z + z / people.length];
  const about = stands.filter(({ x, y, z }) => Math.abs(y - middle.y) < metres(1.5) && Math.hypot(x - middle.x, z - middle.z) < metres(6));
  let best: { view: View; worth: number } | undefined;
  for (const far of FAR) for (const high of HIGH) for (let k = 0; k < ROUND; k++) {
    const angle = (k * 2 * Math.PI) / ROUND;
    const at = { x: middle.x + Math.sin(angle) * far, y: middle.y + high, z: middle.z + Math.cos(angle) * far };
    if (level.nearest(at.x, at.z, at.y - CLEAR, at.y + CLEAR, CLEAR) || about.some((one) => Math.hypot(one.x - at.x, one.z - at.z) < FILLS)) continue;
    // Their heads, and their middles.
    const seen = people.flatMap(({ x, y, z }) => [metres(1.3), metres(0.7)].map((up) => isClear(at, { x, y: y + up, z }) && !about.some((one) => offLine(one, at, { x, y, z }) < HIDES))).filter(Boolean).length / (people.length * 2);
    const worth = seen * 3 + Math.abs(Math.sin(angle - across)) * 0.8 + (far / FAR[0]) * 0.3 + (isRight ? Math.max(0, Math.sin(angle - across)) * 0.9 : 0);
    if (!best || worth > best.worth) best = { worth, view: { ...at, yaw: angle, pitch: -Math.atan2(high - metres(0.75), far) } };
  }
  return best?.view;
}
