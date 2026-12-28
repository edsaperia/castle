import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { dogsWorkIn, DOG_MOVES } from '../src/heist/dogsWork';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { cellFloorOf } from '../src/minigames/push/cellsOnPage';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInHooks } from './helpers/firstCastle';

/** A heist where Dog stops in the crossing first and another of them after, and her push is laid there for those two. */
function pushOnCrossing({ plan: made, dressed: own }: Planned) {
  const asked = made.critical!.places?.find(({ asked: { is } }) => is === 'crossing');
  if (!asked?.given || asked.asked.by[0].who !== 'dachshund') return undefined;
  const dressed = own ?? dressCastle(made);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const heist = planFromAnswer(dressed, graph, level)!.plan;
  const crossing = heist.places!.find(({ is }) => is === 'crossing');
  const work = crossing && dogsWorkIn(heist, dressed.storeys, graph);
  if (!work || work.dogBeat !== crossing.by[0].beat || work.forBeat !== crossing.by[1].beat || work.floor !== crossing.floor) return undefined;
  const isIn = (cell: string | undefined) => { const room = dressed.storeys.at(work.floor, cell); return isRoom(room) && room.id === crossing.room; };
  const inCrossing = work.board.cells.map(({ id }) => id).filter(isIn);
  if (!inCrossing.length) return undefined;
  // By the crossing's own rule the plate is on a square off every way: where that gives none, it is laid there by the plain rules.
  return { crossing, work, inCrossing, isAside: work.board.plates.every((plate) => crossing.aside.includes(work.board.cells[plate].id)) };
}

// Dog's push on a crossing laid out for it (#227, #312), in the first of Bearbridge's castles that have one. Without the
// rule that they meet anywhere in a wide one (#350), where Dog's way ends at one end and the other's goes through the far
// one, the first forty have it only once.
describe('Dog’s push on a crossing', () => {
  let found: readonly NonNullable<ReturnType<typeof pushOnCrossing>>[];
  firstCastleInHooks({ what: 'Dog’s push on their crossing, with the plate off every way', id: 'bearbridge', wish: { crossings: 1 }, least: 2, among: 40, has: (planned) => { const own = pushOnCrossing(planned); return own?.isAside ? own : undefined; } }, (_, __, all) => { found = all; });

  it('lays its board on the crossing’s squares with nothing on them', () => {
    for (const { crossing, work, inCrossing } of found) {
      for (const cell of inCrossing) expect(crossing.clear, cell).toContain(cell);
      expect(work.moves).toBeGreaterThanOrEqual(DOG_MOVES[0]);
      expect(work.moves).toBeLessThanOrEqual(DOG_MOVES[1]);
    }
  });
});

/** How far into a beat's way it first comes to a cell of some, in metres; undefined if it never does. */
function farInto(heist: ReturnType<typeof planFromAnswer> & object, graph: ReturnType<typeof buildNavGraph>, storeys: DressedCastle['storeys'], beat: number, floor: number, isThere: (cell: string) => boolean) {
  const { path } = heist.plan.beats[beat].route;
  let far = 0;
  for (let k = 0; k < path.length; k++) {
    if (k > 0) far += Math.hypot(graph.x[path[k]] - graph.x[path[k - 1]], graph.y[path[k]] - graph.y[path[k - 1]]) * 2;
    if (graph.floor[path[k]] === floor && isThere(storeys.cellAt(graph.x[path[k]], graph.y[path[k]]) ?? '')) return far;
  }
  return undefined;
}

/** Dog's push in a heist, with what the tests below want of it. */
function pushOf({ plan: made, dressed: own }: Planned) {
  const dressed = own ?? dressCastle(made);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const told = planFromAnswer(dressed, graph, level)!;
  const work = dogsWorkIn(told.plan, dressed.storeys, graph);
  return work && { dressed, level, graph, told, work };
}

// Of the places where Dog's way and the other's meet, the one the other comes to soonest in their scene (#350): where Dog
// has a crossing and the board is not on it, it is nearer the start of its scene than the crossing is of the crossing's.
// Taking the crossing first, as was done, no castle has it.
describe('Dog’s push nearer than her crossing', () => {
  let found: readonly { far: number; crossingFar: number }[];
  firstCastleInHooks({ what: 'Dog’s push off her crossing, nearer the start of its scene', id: 'bearbridge', wish: { crossings: 1 }, least: 1, among: 20, has: (planned) => {
    const own = pushOf(planned);
    const crossing = own?.told.plan.places?.find(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund');
    if (!own || !crossing) return undefined;
    const { dressed: { storeys }, graph, told, work } = own;
    const inRoom = (room: string, floor: number) => (cell: string) => { const at = storeys.at(floor, cell); return isRoom(at) && at.id === room; };
    if (work.board.cells.some(({ id }) => inRoom(crossing.room, work.floor)(id))) return undefined;
    const on = new Set(work.board.cells.map(({ id }) => id));
    const far = farInto(told, graph, storeys, work.forBeat, work.floor, (cell) => on.has(cell));
    const crossingFar = farInto(told, graph, storeys, crossing.by[1].beat, crossing.floor, inRoom(crossing.room, crossing.floor));
    return far === undefined || crossingFar === undefined ? undefined : { far, crossingFar };
  } }, (_, __, all) => { found = all; });

  it('is where the one it is for comes sooner in their scene than to the crossing', () => {
    for (const { far, crossingFar } of found) expect(far).toBeLessThan(crossingFar);
  });
});

// A stranger took the floor of the board's own room, off the board, for the board's, and pushed a crate into the corner (#350).
describe('the floor round Dog’s board', () => {
  let found: readonly NonNullable<ReturnType<typeof pushOf>>[];
  firstCastleInHooks({ what: 'Dog’s push in a room larger than its board', id: 'bearbridge', wish: { crossings: 1 }, least: 1, among: 20, has: (planned) => {
    const own = pushOf(planned);
    if (!own) return undefined;
    const { storeys } = own.dressed;
    const on = new Set(own.work.board.cells.map(({ id }) => id));
    const rooms = new Set(own.work.board.cells.flatMap(({ id }) => { const room = storeys.at(own.work.floor, id); return isRoom(room) ? [room.id] : []; }));
    return [...storeys.cells.keys()].some((id) => { const room = storeys.at(own.work.floor, id); return !on.has(id) && isRoom(room) && rooms.has(room.id); }) ? own : undefined;
  } }, (_, __, all) => { found = all; });

  it('is darkened wherever it is not on the board, in the board’s own rooms too', () => {
    for (const { dressed, level, work } of found) {
      const { storeys } = dressed;
      const { beside } = cellFloorOf({ level, dressed }, work);
      const on = new Set(work.board.cells.map(({ id }) => id));
      const rooms = new Set(work.board.cells.flatMap(({ id }) => { const room = storeys.at(work.floor, id); return isRoom(room) ? [room.id] : []; }));
      const isInRooms = (id: string) => { const room = storeys.at(work.floor, id); return isRoom(room) && rooms.has(room.id); };
      const off = [...storeys.cells.values()].filter(({ id }) => !on.has(id) && isInRooms(id));
      const corners = new Set(beside.map((rim) => rim.map(([x, z]) => `${x.toFixed(3)} ${z.toFixed(3)}`).join()));
      for (const { sides } of off) expect(corners.has(sides.map(({ from: [x, y] }) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join())).toBe(true);
    }
  });
});
