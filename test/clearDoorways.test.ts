import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { Furnishing } from '../src/castle/furnish';
import { lanesOf } from '../src/castle/lanes';
import { wayThrough } from '../src/castle/measures';
import type { WayKind } from '../src/castle/storeys';
import type { Room } from '../src/floorplan/floorPlan';
import { BODY_RADIUS } from '../src/player/measures';
import { USUAL_RECIPE } from './helpers/usualRecipe';

type Place = readonly [number, number];
const middle = ([p, q]: readonly [Place, Place]): Place => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/** The player's body, stepped along a straight line, a finger's breadth at a time, meets a piece's block. */
function isInTheWay({ at: [x, y], facing, block }: Furnishing, a: Place, b: Place): boolean {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02) + 1;
  return Array.from({ length: steps }, (_, k) => k / Math.max(1, steps - 1)).some((share) => {
    const [dx, dy] = [a[0] + (b[0] - a[0]) * share - x, a[1] + (b[1] - a[1]) * share - y];
    const [out, across] = [dx * Math.cos(facing) + dy * Math.sin(facing), -dx * Math.sin(facing) + dy * Math.cos(facing)];
    return Math.hypot(Math.max(block!.from - out, 0, out - block!.to), Math.max(0, Math.abs(across) - block!.width / 2)) < BODY_RADIUS;
  });
}

/** A room's doorways, and the shortest way by cells from each to each other: straight from side to side of each cell. */
function waysThrough({ plan, storeys }: DressedCastle, room: Room) {
  const isIn = (cell: string) => room.cells.includes(cell);
  const on = plan.openings.filter(({ floor }) => floor === room.floor);
  const doorways = on.filter(({ kind, between }) => kind !== 'open' && between.filter(isIn).length === 1).map(({ kind, between, edge }) => {
    const cell = between.find(isIn)!;
    const [at, { centre }] = [middle(edge), storeys.cells.get(cell)!];
    const [ux, uy] = [(edge[1][0] - edge[0][0]), (edge[1][1] - edge[0][1])].map((v) => v / Math.hypot(edge[1][0] - edge[0][0], edge[1][1] - edge[0][1]));
    const side = Math.sign((centre[0] - at[0]) * -uy + (centre[1] - at[1]) * ux);
    // 0.74 m straight in from the middle of the wall, so that the player’s front is 1 m in: up the doorway's middle, and as near to each side of it as the player can be.
    const beside = wayThrough(kind as WayKind, Math.hypot(edge[1][0] - edge[0][0], edge[1][1] - edge[0][1])).width / 2 - BODY_RADIUS;
    const paths = [-beside, 0, beside].map((along): [Place, Place] => [[at[0] + ux * along, at[1] + uy * along], [at[0] + ux * along - uy * side * 0.37, at[1] + uy * along + ux * side * 0.37]]);
    return { cell, at, paths };
  });
  const inner = on.filter(({ kind, between }) => kind === 'open' && between.every(isIn));
  const lines = doorways.flatMap((one, i) => doorways.slice(i + 1).map((other) => {
    // All the shortest ways, for there may be several as short.
    let ways: { cells: string[]; places: Place[] }[] = [{ cells: [one.cell], places: [one.at] }];
    const reached = new Set([one.cell]);
    for (let k = 0; k < room.cells.length && ways.length && !ways.some(({ cells }) => cells.at(-1) === other.cell); k++) {
      ways = ways.flatMap(({ cells, places }) => inner.filter(({ between }) => between.includes(cells.at(-1)!)).flatMap(({ between, edge }) => {
        const next = between.find((cell) => cell !== cells.at(-1))!;
        return reached.has(next) ? [] : [{ cells: [...cells, next], places: [...places, middle(edge)] }];
      }));
      // Any that come to these later have gone a longer way.
      for (const { cells } of ways) reached.add(cells.at(-1)!);
    }
    return ways.filter(({ cells }) => cells.at(-1) === other.cell).map(({ places }) => [...places, other.at]);
  }));
  return { doorways, lines };
}

describe('the ways into a room', () => {
  // In the first, chess and card tables once stood across the narrow rooms on its upper floors; in the second, a weapon
  // rack stood in the doorway of a guard room on its seventh.
  const CASES = [['grand 1', DEMO_RECIPE, 1], ['grand 126705', DEMO_RECIPE, 126705], ['usual 1', USUAL_RECIPE, 1]] as const;
  let castles: { name: string; castle: DressedCastle; rooms: { room: Room; pieces: (Furnishing & { kind: string })[] }[] }[];
  beforeAll(() => {
    castles = CASES.map(([name, recipe, seed]) => {
      const castle = dressCastle(firstPlan(recipe, seed));
      const { models, pieces } = castle.furnishings;
      const rooms = castle.plan.rooms.filter(({ kind, openToSky }) => !openToSky && kind !== 'corridor' && !/stair/i.test(kind))
        .map((room) => ({ room, pieces: pieces.filter((piece) => piece.room === room.id && piece.block && Math.abs(piece.at[2] - (room.floor - 1) * 2) < 0.5).map((piece) => ({ ...piece, kind: models[piece.model].kind })) }));
      return { name, castle, rooms };
    });
  }, 60_000);

  it('have nothing standing in their doorways', () => {
    let count = 0;
    const wrong: string[] = [];
    for (const { name, castle, rooms } of castles) for (const { room, pieces } of rooms) for (const { paths } of waysThrough(castle, room).doorways) {
      count++;
      for (const piece of pieces) if (paths.some(([from, to]) => isInTheWay(piece, from, to))) wrong.push(`${piece.kind} in ${room.id}, ${name}`);
    }
    expect(count).toBeGreaterThan(400);
    expect(wrong).toEqual([]);
  });

  it('are joined by a straight and clear way, but for the long tables of halls, which are walked round', () => {
    let count = 0;
    const wrong: string[] = [];
    for (const { name, castle, rooms } of castles) for (const { room, pieces } of rooms) for (const ways of waysThrough(castle, room).lines) {
      if (!ways.length) continue;
      count++;
      const others = pieces.filter(({ kind }) => kind !== 'Trestle table');
      const isClear = (places: readonly Place[]) => places.slice(1).every((to, i) => !others.some((piece) => isInTheWay(piece, places[i], to)));
      if (!ways.some(isClear)) wrong.push(`${room.id}, ${name}: ${others.map(({ kind }) => kind).join(', ')}`);
    }
    expect(count).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  });

  it('are kept clear through each neck of a room, and only there', () => {
    const [{ castle: { storeys, plan } }] = castles;
    // Four cells in a line, each a neck to the next, with one doorway in the third.
    const line = plan.rooms.find(({ floor, cells }) => floor === 5 && cells.includes('main:12,-6'))!;
    expect([...line.cells].sort()).toEqual(['gap:11,-7', 'gap:9,-9', 'main:10,-8', 'main:12,-6']);
    expect(lanesOf(storeys, line)).toMatchObject({ doorways: [{}], necks: [{}, {}, {}], between: [] });
    // Each neck's lane is 0.5 units long and 0.32 wide, and its middle is the middle of the side between two cells.
    for (const neck of lanesOf(storeys, line).necks) expect([neck.long, neck.wide]).toEqual([expect.closeTo(0.25, 6), 0.16]);
    // Four cells round one corner can be walked round either way, so none is a neck.
    const ring = plan.rooms.find(({ cells, floor }) => cells.length === 4 && plan.openings.filter((one) => one.floor === floor && one.kind === 'open' && one.between.every((cell) => cells.includes(cell))).length === 4)!;
    expect(lanesOf(storeys, ring).necks).toEqual([]);
  });
});
