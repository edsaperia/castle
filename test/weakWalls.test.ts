// The weak walls that Dog breaks through, found on a castle's finished plan (docs/WAYS.md, `forced`).
import { beforeAll, describe, expect, it } from 'vitest';
import { cellAt, planCellsOf } from '../src/architecture/planCells';
import { planFor } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan, Passage, Room } from '../src/floorplan/floorPlan';
import { weakWalls } from '../src/floorplan/forced';
import { PASSAGE_MAKERS } from '../src/floorplan/passages';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { routeTo } from '../src/heist/route';

let plan: FloorPlan;
let graph: NavGraph;
let walls: Passage[];
beforeAll(() => { plan = planFor(settle({}, 100), 100, true).plan; }, 60_000);
beforeAll(() => { graph = buildNavGraph(dressCastle(plan).storeys); walls = weakWalls(plan); }, 60_000);

const roomOf = (id: string): Room => plan.rooms.find((room) => room.id === id)!;

describe('weak walls', () => {
  it('are each in the one wall between two rooms on a floor, which have no way from one to the other', () => {
    expect(walls.length).toBeGreaterThan(10);
    const cells = planCellsOf(plan.floors[0].cuts);
    for (const { from, to } of walls) {
      const [a, b] = [roomOf(from.room), roomOf(to.room)];
      expect(a).not.toBe(b);
      expect([a.floor, b.floor]).toEqual([from.floor, from.floor]);
      expect([a.cells.includes(from.cell), b.cells.includes(to.cell)]).toEqual([true, true]);
      expect(cells.get(from.cell)!.sides.some(({ beyond, length }) => beyond === to.cell && length >= 1)).toBe(true);
      const isBetween = plan.openings.some(({ floor, between: [one, other] }) => floor === from.floor && ((a.cells.includes(one) && b.cells.includes(other)) || (a.cells.includes(other) && b.cells.includes(one))));
      expect(isBetween).toBe(false);
    }
  });

  it('are run at straight, with 2.5 m of floor on either side, and the wall in the middle', () => {
    const { cuts } = plan.floors[0];
    const cells = planCellsOf(cuts);
    for (const { from, to, line: [a, b] } of walls) {
      expect(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2).toBeCloseTo(5);
      expect([a[2], b[2]]).toEqual([(from.floor - 1) * 2, (from.floor - 1) * 2]);
      for (const [k, room] of [[0, from], [0.25, from], [0.48, from], [0.52, to], [0.75, to], [1, to]] as const) {
        expect(roomOf(room.room).cells).toContain(cellAt(cuts, cells, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k));
      }
    }
  });

  it('are only where it is 30 m or more to go round, over the floors of the castle itself', () => {
    const place = ({ room, cell }: Passage['from']) => graph.cell.findIndex((one, i) => one === cell && graph.room[i] === room);
    let gone = 0;
    for (const { from, to } of walls) {
      const ends = [place(from), place(to)];
      if (ends.includes(-1)) continue;
      const round = routeTo(graph, ends[0], [ends[1]]);
      if (!round) continue;
      gone++;
      expect(round.length * 2).toBeGreaterThanOrEqual(30);
    }
    expect(gone).toBeGreaterThan(walls.length / 2);
  });

  it('lead neither into a stair nor out of doors, nor to the crown', () => {
    for (const { from, to } of walls) for (const { room } of [from, to]) {
      expect(roomOf(room).openToSky).toBe(false);
      expect(['topRoom', 'stairTower', 'straightStair', 'stairwell', 'bridge']).not.toContain(roomOf(room).kind);
    }
  });

  it('are never of the crown’s room, nor of a dungeon’s cells, which are opened by their doors', () => {
    const { from } = walls[0];
    for (const other of [{ kind: 'topRoom' }, { purpose: 'dungeon cell' }] as const) {
      const found = weakWalls({ ...plan, rooms: plan.rooms.map((room) => (room.id === from.room ? { ...room, ...other } : room)) });
      expect(found.flatMap((wall) => [wall.from.room, wall.to.room])).not.toContain(from.room);
      expect(found.length).toBeGreaterThan(0);
    }
  });

  it('are found by the maker of the kind, one for each two rooms, and the same each time', () => {
    const maker = PASSAGE_MAKERS.find(({ kind }) => kind === 'forced')!;
    expect(maker.find(plan)).toEqual(walls);
    expect(new Set(walls.map(({ id }) => id)).size).toBe(walls.length);
    expect(plan.passages?.filter(({ kind }) => kind === 'forced') ?? []).toEqual([]);
  });
});
