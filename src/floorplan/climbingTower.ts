// The tower that a heist's climber goes up (docs/FLOORPLAN.md, *The climbing tower*): three cells wide, or two, and two deep, outside
// the curtain wall and against it, with its walls straight down to the ground. Its ground storey is solid stone. On the
// next is a door from the wall-walk and a spiral stair in a corner, and on its highest is the room whose window is climbed
// to. It is put on a plan that is finished, dug and answered, and moves nothing of it: a castle that asks for one is the
// same castle, with one more tower.
import { planCellsOf } from '../architecture/planCells';
import { cutAt, makeCutMap, type Point } from '../grid/grid';
import type { FloorPlan, Opening, Room } from './floorPlan';
import { cellId, centreOf, DIRECTIONS, makeLattice, sharedEdge } from './lattice';

/** The room of its window is no higher than this, however high the castle: it is to be on the way in, not a climb down again. */
const HIGHEST = 4;
const LOW = 3;
/** Open cells wanted straight out from it. */
const AIR = 3;
/** On the front it stands this far to the side of the gate, clear of its towers and of the road, and nowhere is it nearer than that to a gate. */
const OFF_GATE = 9;
/** It keeps this far from the way of a secret passage under the ground, to its middle. */
const OFF_PASSAGE = 5;
/** No more cells than this from its door to the climber's first stop. The window's own way is a few longer (`src/castle/climbWindow.ts`). */
const FURTHEST = 32;
/** Cells along the wall. The narrow one is for a wall with few long flat stretches, such as one with eight sides: a wide one is worth so many cells more of a walk. */
const WIDTHS = [{ asides: [-1, 0, 1], dearer: 0 }, { asides: [0, 1], dearer: 8 }, { asides: [-1, 0], dearer: 8 }] as const;
/** What each unit that it stands behind the front is worth, in cells walked from it: one is to see it from the road. */
const BEHIND = 0.25;

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const key = (floor: number, cell: string) => `${floor} ${cell}`;

/** How many cells it is on foot from a room to every other place, but not through the top room. */
function walkFrom({ rooms, openings, stairs }: FloorPlan, room: Room): ReadonlyMap<string, number> {
  const next = new Map<string, string[]>();
  const join = (one: string, other: string) => {
    for (const [from, to] of [[one, other], [other, one]]) next.set(from, [...(next.get(from) ?? []), to]);
  };
  for (const { floor, between: [one, other] } of openings) join(key(floor, one), key(floor, other));
  for (const { bottom, top } of stairs) join(key(bottom.floor, bottom.cell), key(top.floor, top.cell));
  const top = rooms.find(({ kind }) => kind === 'topRoom')!;
  const isShut = new Set(room === top ? [] : range(top.floorsHigh).flatMap((i) => top.cells.map((cell) => key(top.floor + i, cell))));
  const steps = new Map(room.cells.map((cell) => [key(room.floor, cell), 0]));
  for (const [here, far] of steps) for (const there of next.get(here) ?? []) if (!steps.has(there) && !isShut.has(there)) steps.set(there, far + 1);
  return steps;
}

/** A plan with the tower on it, if its critical route has somebody come in by a window and there is a place for it. Otherwise the plan as it is. */
export function withClimbingTower(plan: FloorPlan): FloorPlan {
  const { stops } = plan.critical ?? { stops: [] };
  const who = stops.find(({ asked }) => asked.wayIn === 'by a window')?.asked.who;
  const first = stops.find((stop) => stop.given && stop.asked.who === who && !stop.asked.wayIn);
  if (who === undefined || !first?.given) return plan;
  const walk = walkFrom(plan, plan.rooms.find(({ id }) => id === first.room)!);

  const { cuts } = plan.floors[0];
  const cells = planCellsOf(cuts);
  const lattice = makeLattice(Math.ceil(cuts.columns / 2) + 2);
  const id = (cell: number) => cellId(lattice, cell);
  const byId = new Map(range(lattice.count).map((cell) => [id(cell), cell]));
  const octagons = new Set([...cells.values()].filter(({ cell }) => cell.shape === 'octagon').map((one) => byId.get(one.id)!));
  const built = new Set([...plan.rooms.flatMap((room) => room.cells), ...plan.floors.flatMap(({ solid }) => solid)]);
  const below = new Set(plan.rooms.filter(({ floor }) => floor < 1).flatMap((room) => room.cells));
  const walks = new Map(plan.rooms.filter(({ kind }) => kind === 'wallWalk').flatMap(({ floor, cells: own }) => own.map((cell) => [cell, floor] as const)));
  const { angle, halfWidth } = plan.channel ?? { angle: 0, halfWidth: -Infinity };
  /** Whether nothing stands on a cell, and it is dry. Beyond the grid is open land. */
  const isOpen = (cell: number) => {
    if (cell < 0) return true;
    const [x, y] = centreOf(lattice, cell);
    return !built.has(id(cell)) && Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) > halfWidth + 2;
  };
  const gates = plan.gates.map(({ edge: [p, q] }): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
  const passage = plan.underground?.wayUnder;
  const [front] = gates;
  const { inward } = plan.gate;

  let best: { cost: number; own: number[]; door: number; foot: number; floor: number; stair: number } | undefined;
  for (const [cell, floor] of walks) {
    const door = byId.get(cell)!;
    const far = walk.get(key(floor, cell));
    if (far === undefined || far > FURTHEST) continue;
    for (const [i, [oa, ob]] of DIRECTIONS.entries()) for (const { asides, dearer } of WIDTHS) {
      const [sa, sb] = DIRECTIONS[(i + 1) % 4];
      const at = (aside: number, out: number) => lattice.at(lattice.a(door) + sa * aside + oa * out, lattice.b(door) + sb * aside + ob * out);
      const wall = asides.map((aside) => at(aside, 0));
      const own = [1, 2].flatMap((out) => asides.map((aside) => at(aside, out)));
      // The curtain wall is flat behind it, and there is only air on its three other sides. A narrow one may have a step of the wall beside its back row.
      if (!wall.every((one) => one >= 0 && walks.get(id(one)) === floor && !octagons.has(one) && !below.has(id(one)))) continue;
      const besides = [asides[0] - 1, asides.at(-1)! + 1].flatMap((aside) => (dearer === 0 ? [1, 2] : [2]).map((out) => at(aside, out)));
      if (![...own, ...besides, ...range(AIR).flatMap((out) => asides.map((aside) => at(aside, 3 + out)))].every(isOpen)) continue;
      if (own.some((one) => one < 0 || cells.get(id(one))?.cell.shape !== 'tiltedSquare')) continue;
      const [[ax, ay], [bx, by]] = [centreOf(lattice, own[0]), centreOf(lattice, own.at(-1)!)];
      const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
      if (gates.some(([gx, gy]) => Math.hypot(x - gx, y - gy) < OFF_GATE)) continue;
      if (passage) {
        const [px, py] = [x - passage.edge[0][0], y - passage.edge[0][1]];
        if (px * passage.out[0] + py * passage.out[1] > 0 && Math.abs(px * passage.out[1] - py * passage.out[0]) < OFF_PASSAGE) continue;
      }
      // The stair is in the back corner that is further from the gate, so that the one in sight of it is square.
      const off = (one: number) => { const [cx, cy] = centreOf(lattice, one); return Math.hypot(cx - front[0], cy - front[1]); };
      const [stair] = own.slice(0, asides.length).filter((one, k) => asides[k] !== 0 && lattice.neighbours[one].every((n) => !octagons.has(n))).sort((p, q) => off(q) - off(p));
      if (stair === undefined) continue;
      const behind = (x - front[0]) * inward[0] + (y - front[1]) * inward[1];
      const cost = far + dearer + BEHIND * Math.max(0, behind);
      if (!best || cost < best.cost - 1e-9) best = { cost, own, door, foot: at(0, 1), floor, stair };
    }
  }
  if (!best) return plan;

  const { own, door, foot, floor: entry, stair } = best;
  // A low window still has the tower go on over it, for it to stand over the castle.
  const to = Math.min(plan.floors.length, Math.max(entry + 1, Math.min(HIGHEST, plan.recipe.floors)));
  // The four grid squares round the stair are cut to make it an octagon. All others stay just as they are.
  const [u, v] = [lattice.a(stair) - lattice.b(stair), lattice.a(stair) + lattice.b(stair)];
  const newCuts = makeCutMap(cuts, (column, row) => (column >= u - 1 && column <= u && row >= v - 1 && row <= v ? (u % 2 === 0 ? 'octagon' : 'offset') : cutAt(cuts, column, row)!));
  const isStair = new Set([stair]);
  const left = own.filter((cell) => cell !== stair);
  // Some numbers may be left out, of rooms that were joined to others.
  const lastOf = (kind: Room['kind']) => Math.max(0, ...plan.rooms.filter((room) => room.kind === kind).map((room) => Number(room.id.split('-')[1])));
  const [chambers, towers] = [lastOf('chamber'), lastOf('stairTower')];
  const storeys = range(to - entry + 1).map((i) => entry + i);
  const plain = { openToSky: false, place: null, connection: null };
  const rooms = storeys.map((floor, i): Room => ({ id: `chamber-${chambers + i + 1}`, kind: 'chamber', floor, floorsHigh: 1, cells: left.map(id), ...plain }));
  const stairs: Room = { id: `stairTower-${towers + 1}`, kind: 'stairTower', floor: entry, floorsHigh: storeys.length, cells: [id(stair)], ...plain };
  const way = (floor: number, kind: Opening['kind'], one: number, other: number): Opening => ({ floor, kind, between: [id(one), id(other)], edge: sharedEdge(lattice, isStair, one, other)! });
  return {
    ...plan,
    floors: plan.floors.map((one) => ({ ...one, cuts: newCuts, solid: one.floor < entry ? [...one.solid, ...own.map(id)] : one.solid })),
    rooms: [...plan.rooms, ...rooms, stairs],
    openings: [
      ...plan.openings,
      way(entry, 'doorway', door, foot),
      ...storeys.flatMap((floor) => [
        way(floor, 'doorway', foot, stair),
        ...left.flatMap((one, i) => left.slice(i + 1).filter((other) => lattice.neighbours[one].includes(other)).map((other) => way(floor, 'open', one, other))),
      ]),
    ],
    stairs: [...plan.stairs, ...storeys.slice(1).map((floor) => ({ kind: 'spiral' as const, room: stairs.id, bottom: { floor: floor - 1, cell: id(stair) }, top: { floor, cell: id(stair) } }))],
    climbingTower: { rooms: rooms.map((room) => room.id), window: rooms[(plan.recipe.climbingTower === 'low' ? Math.min(to, Math.max(entry + 1, LOW)) : to) - entry].id, stair: stairs.id, cells: own.map(id), entry, to },
  };
}
