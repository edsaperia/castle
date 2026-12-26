import { beforeAll, describe, expect, it } from 'vitest';
import { readAddress } from '../src/castle/address';
import { AISLE, PIECES } from '../src/castle/chapel';
import { leftOf, direction } from '../src/architecture/plan';
import type { Point } from '../src/grid/grid';
import { standCastle, walkEveryRoute, type Standing } from './helpers/grandChecks';

/** Castles as the page makes them, by seed. */
const SEEDS = [2, 3, 4];

/** Whether the player, 0.125 round, can stand at a place on a floor: nothing from a step up to the head. */
const isClear = ({ level }: Standing, [x, y]: Point, floor: number) =>
  level.nearest(x, -y, (floor - 1) * 2 + 0.2, (floor - 1) * 2 + 0.875, 0.125) === undefined;

describe.each(SEEDS)('the chapel of castle %i', (seed) => {
  let castle: Standing;
  beforeAll(() => { castle = standCastle(readAddress(`?seed=${seed}`).recipe, seed); });

  const chapelOf = () => {
    const { chapel } = castle.dressed;
    const [one] = chapel.chapels;
    const room = castle.plan.rooms.find(({ id }) => id === one.room)!;
    const pieces = chapel.pieces.filter((piece) => piece.room === room.id).map((piece) => ({ ...piece, kind: chapel.models[piece.model].kind }));
    const eastOf = ([x, y]: readonly number[]) => x * one.east[0] + y * one.east[1];
    return { one, room, pieces, eastOf };
  };

  it('is one destination room, furnished as a chapel and by nothing else', () => {
    expect(castle.dressed.chapel.chapels).toHaveLength(1);
    const { room, pieces } = chapelOf();
    expect(room.kind).toBe('destinationRoom');
    expect(pieces.filter(({ kind }) => kind === 'Altar')).toHaveLength(1);
    expect(castle.dressed.furnishings.pieces.filter((piece) => piece.room === room.id)).toEqual([]);
  });

  it('has its altar at its east end, against the wall and facing west, with the pews facing it', () => {
    const { pieces, eastOf, one } = chapelOf();
    const altar = pieces.find(({ kind }) => kind === 'Altar')!;
    expect(Math.cos(altar.facing) * one.east[0] + Math.sin(altar.facing) * one.east[1]).toBeLessThan(-0.5);
    for (const { at, kind } of pieces) if (kind !== 'Altar') expect(eastOf(at)).toBeLessThan(eastOf(altar.at) + 0.01);
    for (const { kind, facing } of pieces) if (kind === 'Pew') expect(Math.cos(facing) * one.east[0] + Math.sin(facing) * one.east[1]).toBeCloseTo(1, 6);
  });

  it('leaves a clear way down the middle of each cell with pews, and before the altar', () => {
    const { pieces, room, one } = chapelOf();
    const { storeys } = castle.dressed;
    for (const { at } of pieces.filter(({ kind }) => kind === 'Pew')) {
      const [cx, cy] = storeys.cells.get(storeys.cellAt(at[0], at[1])!)!.centre;
      const across = Math.abs(-(at[0] - cx) * one.east[1] + (at[1] - cy) * one.east[0]);
      expect(across - PIECES.Pew.width / 2).toBeGreaterThanOrEqual(AISLE - 1e-9);
      // The middle of its cell is clear to stand in.
      expect(isClear(castle, [cx, cy], room.floor)).toBe(true);
    }
    const altar = pieces.find(({ kind }) => kind === 'Altar')!;
    const before: Point = [altar.at[0] + Math.cos(altar.facing) * (PIECES.Altar.depth + 0.3), altar.at[1] + Math.sin(altar.facing) * (PIECES.Altar.depth + 0.3)];
    expect(isClear(castle, before, room.floor)).toBe(true);
  });

  it('keeps clear the floor inside each of its doors', () => {
    const { room } = chapelOf();
    const { storeys } = castle.dressed;
    const own = new Set(room.cells);
    const doors = castle.plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.some((id) => own.has(id)) && !between.every((id) => own.has(id)));
    expect(doors.length).toBeGreaterThan(0);
    for (const { edge: [p, q], between } of doors) {
      const inside = between.find((id) => own.has(id))!;
      const [cx, cy] = storeys.cells.get(inside)!.centre;
      let [nx, ny] = leftOf(direction(p, q));
      const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if ((cx - middle[0]) * nx + (cy - middle[1]) * ny < 0) [nx, ny] = [-nx, -ny];
      expect(isClear(castle, [middle[0] + nx * 0.4, middle[1] + ny * 0.4], room.floor), `inside the door of ${inside}`).toBe(true);
    }
  });

  it('puts nothing against a wall with a fireplace', () => {
    const { pieces, room } = chapelOf();
    const fires = castle.dressed.lamps.filter(({ kind, room: lit }) => kind === 'Fireplace' && lit === room.id);
    for (const { at, kind } of pieces) {
      if (kind === 'Pew' || kind === 'Font' || kind === 'Lectern') continue;
      for (const fire of fires) expect(Math.hypot(fire.at[0] - at[0], fire.at[1] - at[1]), `${kind} by a fireplace`).toBeGreaterThan(0.9);
    }
  });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
});
