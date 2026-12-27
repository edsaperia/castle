// Where an arm must be for its paw to be on something, whatever the animal: found by trying, some two hundred times, so it
// is worked out once for a thing and not in every picture.
import * as THREE from 'three';
import type { Figure } from './figure';
import type { Limb, Pose } from './motion';

/** The way an arm has to be for its paw to be as near a place as it can be, found by trying. The place is in the figure's scene. */
export function reachTo(figure: Figure, pose: Pose, side: 0 | 1, place: readonly [x: number, y: number, z: number]): Limb {
  const [goal, at] = [new THREE.Vector3(...place), new THREE.Vector3()];
  const hand = figure.attach(side === 0 ? 'handL' : 'handR');
  const miss = ([swing, spread, bend]: number[]) => {
    const arms: [Limb, Limb] = [...pose.arms];
    arms[side] = { swing, spread, bend };
    figure.apply({ ...pose, arms });
    // An elbow out to the side is a little worse than one that hangs.
    return hand.getWorldPosition(at).distanceTo(goal) + 0.015 * Math.abs(spread - 0.15);
  };
  let best = [1, 0.1, 0.8];
  let least = miss(best);
  for (let step = 0.5; step > 0.01; step *= 0.6) {
    for (let again = true; again;) {
      again = false;
      for (let k = 0; k < 3; k++) {
        for (const way of [-step, step]) {
          const next = [...best];
          next[k] += way;
          if (next[2] < 0 || next[2] > 2.4 || Math.abs(next[1]) > 1.2) continue;
          const found = miss(next);
          if (found < least - 1e-5) [best, least, again] = [next, found, true];
        }
      }
    }
  }
  return { swing: best[0], spread: best[1], bend: best[2] };
}
