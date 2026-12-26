// Which ground in the open is paved.
import { entrancesOf } from './entrances';
import { isRoom, type Storeys } from './storeys';

/** The cells of paving before the gate. */
const PAVED_BEFORE_GATE = 4;

/** Whether a cell in the open has paving on the ground: round the rim of a court, and on the way to each gate. The rest is grass. */
export function isPaved(storeys: Storeys, id: string): boolean {
  const [court, { centre, sides }] = [storeys.at(1, id), storeys.cells.get(id)!];
  if (isRoom(court)) {
    // A cloister's garden is grass right up to its arches.
    return sides.some(({ beyond }) => { const there = storeys.at(1, beyond); return there !== court && !(isRoom(there) && there.kind === 'cloister'); });
  }
  return storeys.plan.gates.some(({ edge: [p, q], inward }, i) => {
    // A porch and a bridge have paving of their own, and the ground before them is lower.
    const { porch, bridge } = entrancesOf(storeys.plan)[i];
    if (porch || bridge) return false;
    const [dx, dy] = [centre[0] - (p[0] + q[0]) / 2, centre[1] - (p[1] + q[1]) / 2];
    const out = -(dx * inward[0] + dy * inward[1]);
    return out > 0 && out < PAVED_BEFORE_GATE * 1.707 && Math.abs(dx * inward[1] - dy * inward[0]) < 0.5;
  });
}
