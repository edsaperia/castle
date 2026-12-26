// The arches of a cloister (docs/WALKWAYS.md): each open to its garden over a low wall, but for the ways through.
import { pier } from './halfWall';
import { FLOOR, wayThrough } from './measures';
import type { Building } from './feature';
import type { Room } from '../floorplan/floorPlan';
import { isRoom, type Grille, type Storeys } from './storeys';

/** The arches of cloisters that are no way through: each has a low wall in it. */
export const cloisterArches = (storeys: Storeys): Grille[] => storeys.plan.rooms.filter(({ kind }) => kind === 'cloister').flatMap((walk) => walk.cells.flatMap((cell) =>
  storeys.cells.get(cell)!.sides.flatMap(({ from, to, beyond, length }): Grille[] => {
    const there = storeys.at(1, beyond);
    return beyond && isRoom(there) && there.kind === 'courtyard' && length > 1.5 && !storeys.opening(1, cell, beyond) ? [{ floor: 1, between: [cell, beyond], edge: [from, to], way: 'cloisterArch', kind: 'open arch' }] : [];
  })));

/** Over the low wall in each of those arches, a slender column in the middle. */
export function buildArchColumns({ storeys, inRoom }: Building) {
  for (const { floor, kind, between: [one], edge: [p, q] } of storeys.grilles) {
    if (kind !== 'open arch') continue;
    const { sill, top } = wayThrough('cloisterArch', Math.hypot(q[0] - p[0], q[1] - p[1]));
    const [base, high] = [(floor - 1) * FLOOR + sill, top - sill];
    pier(inRoom((storeys.at(floor, one) as Room).id), 'Carved stone', { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], from: 0, to: 2 * Math.PI }, base,
      [[0.075, 0], [0.075, 0.05], [0.045, 0.1], [0.045, high - 0.42], [0.09, high - 0.3], [0.09, high - 0.24], [0.03, high + 0.02]]);
  }
}
