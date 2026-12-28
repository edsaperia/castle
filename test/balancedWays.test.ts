// The passages that Fox balances along, found on a castle's finished plan (docs/WAYS.md).
import { beforeAll, describe, expect, it } from 'vitest';
import { cellAt, planCellsOf } from '../src/architecture/planCells';
import { planFor } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { beamsOver, ledgesAlong } from '../src/floorplan/balanced';
import type { FloorPlan, Passage, Room } from '../src/floorplan/floorPlan';
import { PASSAGE_MAKERS } from '../src/floorplan/passages';

let plan: FloorPlan;
beforeAll(() => { plan = planFor(settle({}, 100), 100, true).plan; }, 60_000);

const roomOf = (id: string): Room => plan.rooms.find((room) => room.id === id)!;
/** The room over a place on a floor, whichever of its storeys that is. */
const over = (floor: number, x: number, y: number): Room | undefined => {
  const { cuts } = plan.floors[0];
  const cell = cellAt(cuts, planCellsOf(cuts), x, y);
  return plan.rooms.find((room) => room.cells.includes(cell!) && floor >= room.floor && floor < room.floor + room.floorsHigh);
};
const along = ({ line: [a, b] }: Passage, k: number) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] as const;

describe('ways to balance along in a heist’s castle', () => {
  it('are beams a storey up over one tall hall, from a room on one side of it to a room on the other', () => {
    const beams = beamsOver(plan);
    expect(beams.length).toBeGreaterThan(0);
    for (const beam of beams) {
      const { from, to, line } = beam;
      expect([roomOf(from.room).floor, roomOf(to.room).floor]).toEqual([from.floor, from.floor]);
      expect(from.room).not.toBe(to.room);
      expect(line.map(([, , up]) => up)).toEqual([(from.floor - 1) * 2, (from.floor - 1) * 2]);
      const halls = new Set([0.05, 0.2, 0.4, 0.6, 0.8, 0.95].map((k) => over(from.floor, ...along(beam, k))?.id));
      expect(halls.size).toBe(1);
      const hall = roomOf([...halls][0]!);
      expect(hall.floor).toBe(from.floor - 1);
      expect([from.room, to.room]).not.toContain(hall.id);
    }
  });

  it('are ledges outside along one wall, from one room to another on the same floor, with only air under them', () => {
    const ledges = ledgesAlong(plan);
    expect(ledges.length).toBeGreaterThan(0);
    for (const ledge of ledges) {
      const { from, to, line: [a, b] } = ledge;
      expect(from.floor).toBeGreaterThan(1);
      expect(from.room).not.toBe(to.room);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) * 2;
      expect(long).toBeGreaterThanOrEqual(4.4);
      expect(long).toBeLessThanOrEqual(14.1);
      for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const floor of [from.floor, from.floor - 1]) {
        const there = over(floor, ...along(ledge, k));
        // Open air, or a court's.
        expect(there === undefined || there.openToSky).toBe(true);
      }
    }
  });

  it('are found by the maker of the kind, each with a name of its own, and the same each time', () => {
    const maker = PASSAGE_MAKERS.find(({ kind }) => kind === 'balanced')!;
    const found = maker.find(plan);
    expect(new Set(found.map(({ id }) => id)).size).toBe(found.length);
    expect(maker.find(plan)).toEqual(found);
    // Those that go round the one doorway between the rooms at their ends, and nothing else.
    expect(found.length).toBeGreaterThan(0);
    const every = new Set(ledgesAlong(plan).map(({ id }) => id));
    for (const { id, from, to, past } of found) {
      expect(every.has(id)).toBe(true);
      const between = plan.openings.filter(({ floor, between: own }) => floor === from.floor && [from, to].every(({ room }) => own.some((cell) => roomOf(room).cells.includes(cell))));
      expect(between.map(({ kind, edge }) => [kind, edge])).toEqual([['doorway', past]]);
    }
  });
});
