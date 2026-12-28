// The lantern that Bat sets down before the door of the family's vault (docs/STRONGROOM.md, *Foxhall's*), so that there is light
// for the three who work there after: where it stands, and whether it does yet. Its place is chosen from the plan alone. Its light
// is one of the room's from the start, put out until it is set down (snuffed.ts). Plain data and its state;
// `features/doorLantern.ts` draws it.
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { HALF_WALL } from './measures';
import { hungAt } from './ownLeaves';
import { farFrom } from './sleepers';
import type { DressedCastle } from './dressCastle';
import { strongroomIn } from './strongroom';

/** On the floor there, in plan, and that floor's height. */
export interface LanternPlace { readonly room: string; readonly at: Point; readonly base: number }

/** Its middle is so high, half as wide as this, and gives so much light, as a lamp of the castle's does. */
export const DOOR_LANTERN = { up: metres(0.2), radius: metres(0.11), strength: 1.1, reach: 6, lightAt: metres(0.55) } as const;
/** Clear of any wall by so much; and tried so far to the side of the doorway's edge, by so far out from the wall. */
const CLEAR = metres(0.2);
const [ASIDE, OUT] = [[0.45, 0.65, 0.3, 0.85], [0.75, 0.55, 1, 1.3, 1.6]] as const;

/** Before the door, on the side that it does not swing over, out of the way of whoever is at it. */
export function lanternPlace({ storeys, doors }: Pick<DressedCastle, 'storeys' | 'doors'>): LanternPlace | undefined {
  if (storeys.plan.recipe.strongroom !== 'family') return undefined;
  const place = strongroomIn({ storeys, doors });
  const room = place && storeys.plan.rooms.find(({ id }) => id === place.before);
  if (!place || !room) return undefined;
  const { at: [x, y, base], out: [ox, oy], half } = place.door;
  // From its hinge to where it shuts.
  const [{ run }] = hungAt(place.door);
  const side = Math.sign(run[0] * -oy + run[1] * ox);
  const within = new Set(room.cells);
  const walls = room.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.map((one) => ({ one, stand: storeys.standing(room.floor, cell, one) }))).filter(({ stand }) => stand.kind !== 'clear');
  for (const way of [side, -side]) for (const aside of ASIDE) for (const far of OUT) {
    const [a, f] = [way * (half + metres(aside)), HALF_WALL + metres(far)];
    const at: Point = [x + ox * f - oy * a, y + oy * f + ox * a];
    if (within.has(storeys.cellAt(...at) ?? '') && walls.every(({ one: { from, to } }) => farFrom(at, from, to) > HALF_WALL + CLEAR)) return { room: room.id, at, base };
  }
  return undefined;
}

/** Down before the door in these castles, and burning. */
const down = new WeakSet<object>();
/** Sets it down, or takes it away again as a heist begins anew. */
export const putLantern = (dressed: object, isDown: boolean): void => { if (isDown) down.add(dressed); else down.delete(dressed); };
export const isLanternDown = (dressed: object): boolean => down.has(dressed);
