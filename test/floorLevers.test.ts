import { beforeAll, describe, expect, it } from 'vitest';
import { firstPlan } from '../src/castle/createCastle';
import { chanceOf } from '../src/castle/chance';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { FLOOR_LEVER, floorLeverOver, lyingBy, resetFloorLevers, stepOut, throwFloorLever } from '../src/castle/floorLevers';
import { floorOf } from '../src/castle/floorOf';
import { metres } from '../src/scale';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const D = Math.SQRT1_2;

describe('how a floor lies by a lever', () => {
  it('goes along the stones where the wall faces along them, and nowhere else', () => {
    expect([stepOut([D, D]), stepOut([-D, -D]), stepOut([-D, D]), stepOut([D, -D])]).toEqual([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    expect(stepOut([1, 0])).toBeUndefined();
  });

  it('has the lever over the end of a row, or over the end of its far side', () => {
    // Three stones by two, and the wall behind stone 10, 10 faces along the columns.
    const all = lyingBy([10, 10], [1, 0], [3, 2]);
    expect(all).toHaveLength(3);
    for (const { at, right, away, row } of all) {
      // The end of the lever's row is the stone before it.
      expect([at[0] + right[0] * 2 + away[0] * row, at[1] + right[1] * 2 + away[1] * row]).toEqual([10, 10]);
      // Away is always a quarter to the left of right.
      expect([away[0] + right[1], away[1] - right[0]]).toEqual([0, 0]);
    }
    expect(all.map(({ row }) => row)).toEqual([0, 1, 1]);
    // Towards the wall for two of them, and along it for the third.
    expect(all.map(({ right: [c, r] }) => c + 0 === -1 && r + 0 === 0)).toEqual([true, true, false]);
  });
});

describe('the levers of a castle', () => {
  let castle: DressedCastle;
  beforeAll(() => { castle = dressCastle(firstPlan(USUAL_RECIPE, 7)); }, 60_000);

  it('are one at the most for a room, each in a room with a floor of large stones, on its wall', () => {
    const { floorLevers, storeys, workRooms } = castle;
    expect(floorLevers.length).toBeGreaterThan(0);
    expect(new Set(floorLevers.map(({ room }) => room)).size).toBe(floorLevers.length);
    for (const { room: id, at, yaw } of floorLevers) {
      const room = storeys.plan.rooms.find((one) => one.id === id)!;
      expect(floorOf(room, workRooms, chanceOf(storeys.plan.seed), storeys.plan)).toBe('Slab floor');
      expect(at.y).toBeCloseTo((room.floor - 1) * 2 + FLOOR_LEVER.up, 9);
      // Before it is the room, and behind it the wall.
      const beyond = (far: number) => storeys.cellAt(at.x + Math.sin(yaw) * far, -(at.z + Math.cos(yaw) * far));
      expect(room.cells).toContain(beyond(metres(0.4)));
      expect(beyond(-metres(0.6))).not.toBe(beyond(metres(0.4)));
    }
  });

  it('stay over once they are thrown, until all are found again as they were', () => {
    const [{ room }] = castle.floorLevers;
    throwFloorLever(castle, room!, 1);
    expect([floorLeverOver(castle, room!), floorLeverOver({}, room!)]).toEqual([1, 0]);
    resetFloorLevers();
    expect(floorLeverOver(castle, room!)).toBe(0);
  });
});
