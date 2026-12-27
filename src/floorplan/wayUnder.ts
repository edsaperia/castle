// The secret passage's way out of a castle: which cellar it leaves from, and by which wall, so that it runs straight out
// under the curtain wall through nothing but earth (docs/UNDERGROUND.md). It is found last, on a plan that is dug already,
// and changes nothing of it.
import { cellAt, planCellsOf } from '../architecture/planCells';
import type { Point } from '../grid/grid';
import { createRng } from '../rng';
import type { FloorPlan, Room, RoomKind, WayUnder } from './floorPlan';

/** The rooms it may leave from, the likeliest first. */
const FROM: readonly RoomKind[] = ['cellar', 'storeRoom', 'crypt'];
/** Half of what it takes of the earth, with its stone. */
const HALF = 0.5;
/** How far apart it looks, and no longer than this under the castle: 24 m. */
const STEP = 0.15;
const LONGEST = 12;
/** It goes on this far past the wall with nothing of the castle's in its way: past a moat, and to where it can come up. */
const ONWARD = 9;
/** It keeps this far from the middle of a gate, with its towers, its bridge and its road. */
const OFF_GATES = 8;
/** Which of the shortest it is, by the seed. */
const AMONG = 3;

/** `only` is a room that it is to leave from, if any. */
export function findWayUnder(plan: FloorPlan, only?: string): WayUnder | null {
  const { cuts } = plan.floors[0];
  const cells = planCellsOf(cuts);
  // On both floors down there, for it may go deeper to pass under a moat.
  const below = new Set(plan.rooms.filter(({ floor }) => floor < 1).flatMap((room) => room.cells));
  const sunken = new Set((plan.underground?.sunkenHalls ?? []).flatMap(({ room }) => plan.rooms.find(({ id }) => id === room)!.cells));
  // All that stands on the ground, or over it on arches.
  const castle = new Set([...plan.rooms.flatMap((room) => room.cells), ...plan.floors.flatMap(({ solid }) => solid)]);
  const { angle, halfWidth } = plan.channel ?? { angle: 0, halfWidth: -1 };
  const gates = plan.gates.map(({ edge: [p, q] }): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);

  const wayFrom = (room: Room, cell: string): WayUnder[] => cells.get(cell)!.sides.flatMap(({ beyond, from, to, length }): WayUnder[] => {
    if (beyond === undefined || length < 0.99 || below.has(beyond) || plan.openings.some(({ floor, between }) => floor === 0 && between.includes(cell) && between.includes(beyond))) return [];
    // Out to the right of a side, for its own cell lies to the left.
    const out: Point = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
    const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const isClear = (far: number) => [-HALF, 0, HALF].every((aside) => {
      const [x, y] = [middle[0] + out[0] * far - out[1] * aside, middle[1] + out[1] * far + out[0] * aside];
      if (Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < halfWidth + HALF) return false;
      const id = cellAt(cuts, cells, x, y);
      return id === undefined || !below.has(id) && !sunken.has(id);
    });
    let clearAt = 0;
    for (let far = STEP; far < clearAt + ONWARD; far += STEP) {
      if (!isClear(far)) return [];
      const isUnder = [-HALF, 0, HALF].some((aside) => castle.has(cellAt(cuts, cells, middle[0] + out[0] * far - out[1] * aside, middle[1] + out[1] * far + out[0] * aside) ?? ''));
      if (isUnder) clearAt = far;
      if (clearAt > LONGEST) return [];
    }
    const mouth: Point = [middle[0] + out[0] * (clearAt + ONWARD / 2), middle[1] + out[1] * (clearAt + ONWARD / 2)];
    if (gates.some(([x, y]) => Math.hypot(x - mouth[0], y - mouth[1]) < OFF_GATES)) return [];
    return [{ room: room.id, cell, beyond, edge: [from, to], out, clearAt }];
  });

  for (const kind of FROM) {
    const ways = plan.rooms.filter((room) => room.kind === kind && room.floor === 0 && room.purpose === undefined && (only === undefined || room.id === only)).flatMap((room) => room.cells.flatMap((cell) => wayFrom(room, cell)));
    ways.sort((a, b) => a.clearAt - b.clearAt);
    if (ways.length > 0) return ways[Math.floor(createRng(plan.seed * 6151 + 5)() * Math.min(AMONG, ways.length))];
  }
  return null;
}
