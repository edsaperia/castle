// How Bat's scene over the roofs opens: from beside the place he is sent to (`shownFrom`), or a little along his own way,
// and back through the air to behind his shoulder, so that it is seen which place is meant, and how one gets there. His
// wings have air all along that way (`layOver`), and so the eye has too. Plain data.
import type { Vec } from '../../play/vec';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { clamp, ease } from '../../sums';
import { shownAt, type Over } from './over';

/** So long in all, in seconds, with so much of it standing by the place first; so near to it, or half of the way; and from this share of the way on it turns to where he looks. */
export const LOOK_BACK = { takes: 3.4, stands: 0.9, near: metres(8), turns: 0.55, lowest: -1.5 } as const;
/** Nearer to over it than this, in plan, the way to it is no way to face. */
const OVER_IT = metres(2.5);

const far = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixed = (a: Vec, b: Vec, k: number): Vec => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
const turned = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/** What is seen so many seconds into it, `own` being the view behind him; undefined once it is there. */
export function lookBack(over: Pick<Over, 'window' | 'sill' | 'rope' | 'isBridge' | 'by' | 'begins' | 'shownFrom'>, time: number, own: View): View | undefined {
  if (time >= LOOK_BACK.takes) return undefined;
  const { window, by, begins, shownFrom } = over;
  const goal: Vec = shownFrom ? shownAt(over) : { x: window.x, y: window.y + metres(0.6), z: window.z };
  const eye: Vec = { x: begins.x, y: begins.y + metres(2.2), z: begins.z };
  const way = [shownFrom ?? goal, ...(by ? [by] : []), eye, own];
  const longs = way.slice(1).map((to, i) => far(way[i], to));
  const long = longs.reduce((sum, one) => sum + one, 0);
  const share = ease(clamp((time - LOOK_BACK.stands) / (LOOK_BACK.takes - LOOK_BACK.stands), 0, 1));
  // With no such place, a little way along his own.
  const first = shownFrom ? 0 : Math.min(LOOK_BACK.near, longs[0] * 0.9);
  let on = mix(first, long, share);
  let leg = 0;
  while (leg < longs.length - 1 && on > longs[leg]) on -= longs[leg++];
  const at = mixed(way[leg], way[leg + 1], longs[leg] > 0 ? Math.min(1, on / longs[leg]) : 1);
  // At the place itself, and at the end where he looks.
  const flat = Math.hypot(at.x - goal.x, at.z - goal.z);
  const yaw = flat < OVER_IT ? Math.atan2(begins.x - goal.x, begins.z - goal.z) : Math.atan2(at.x - goal.x, at.z - goal.z);
  const pitch = Math.max(LOOK_BACK.lowest, Math.atan2(goal.y - at.y, flat));
  const turns = ease(clamp((share - LOOK_BACK.turns) / (1 - LOOK_BACK.turns), 0, 1));
  return { ...own, ...at, yaw: turned(yaw, own.yaw, turns), pitch: mix(pitch, own.pitch, turns) };
}
