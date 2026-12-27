import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { chanceOf } from '../src/castle/chance';
import { floorOf } from '../src/castle/floorOf';
import { SLAB, slabAt, slabMiddle, slabsOver } from '../src/castle/slabs';
import type { Point } from '../src/grid/grid';
import { castleInHooks } from './helpers/castleInHooks';

const areaOf = (face: readonly Point[]) => face.reduce((sum, [x, y], i) => { const [u, v] = face[(i + 1) % face.length]; return sum + (x * v - u * y) / 2; }, 0);
const total = (faces: readonly Point[][]) => faces.reduce((sum, face) => sum + areaOf(face), 0);

describe('a floor of large square flagstones', () => {
  it('is of stones two thirds of a metre across, in rows that go up and to the right', () => {
    // Two thirds of a metre is a third of a grid unit, and half of that along both of two diagonals is 0.2357 up.
    expect(SLAB).toBeCloseTo(1 / 3, 9);
    expect(slabMiddle(0, 0)[0]).toBeCloseTo(0, 9);
    expect(slabMiddle(0, 0)[1]).toBeCloseTo(0.2357, 4);
    // One column on is as far to the right as up, and one row on as far to the left.
    expect(slabMiddle(1, 0)[0]).toBeCloseTo(0.2357, 4);
    expect(slabMiddle(1, 0)[1]).toBeCloseTo(0.4714, 4);
    expect(slabMiddle(0, 1)[0]).toBeCloseTo(-0.2357, 4);
    expect(slabMiddle(0, 1)[1]).toBeCloseTo(0.4714, 4);
    for (const [column, row] of [[0, 0], [5, -3], [-7, 2], [-1, -1]]) expect(slabAt(slabMiddle(column, row))).toEqual([column, row]);
  });

  it('covers its room but for the joints, never twice, and nothing outside it', () => {
    const faces = slabsOver([0, 0], [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]).map(({ face }) => face);
    for (const [x, y] of faces.flat()) {
      expect(Math.abs(x)).toBeLessThan(1.5 + 1e-6);
      expect(Math.abs(y)).toBeLessThan(1.5 + 1e-6);
    }
    // A stone is 63.17 cm of its 66.67: 0.8978 of the floor, give or take where the walls cut.
    expect(total(faces) / 9).toBeGreaterThan(0.88);
    expect(total(faces) / 9).toBeLessThan(0.915);
    const isIn = (face: Point[], [x, y]: Point) => face.every(([ax, ay], i) => { const [bx, by] = face[(i + 1) % face.length]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax) > 1e-7; });
    for (let x = -1.45; x < 1.5; x += 0.083) for (let y = -1.45; y < 1.5; y += 0.079) expect(faces.filter((face) => isIn(face, [x, y])).length, `${x}, ${y}`).toBeLessThan(2);
  });

  it('is the same stones in two cells side by side, which share those between them', () => {
    const stonesOf = (centre: Point, outline: Point[]) => total(slabsOver(centre, outline).map(({ face }) => face));
    expect(stonesOf([-0.75, 0], [[-1.5, -1], [0, -1], [0, 1], [-1.5, 1]]) + stonesOf([0.75, 0], [[0, -1], [1.5, -1], [1.5, 1], [0, 1]]))
      .toBeCloseTo(stonesOf([0, 0], [[-1.5, -1], [1.5, -1], [1.5, 1], [-1.5, 1]]), 4);
  });

  it('has no face with two corners in one place, or three in a line, wherever a wall cuts it', () => {
    for (let k = 0; k < 40; k++) {
      // An octagon, moved a little each time.
      const centre: Point = [k * 0.0589, k * 0.0236];
      const outline = Array.from({ length: 8 }, (_, i): Point => [centre[0] + 1.3066 * Math.cos((i + 0.5) * Math.PI / 4), centre[1] + 1.3066 * Math.sin((i + 0.5) * Math.PI / 4)]);
      for (const { face } of slabsOver(centre, outline)) face.forEach(([bx, by], i) => {
        const [[ax, ay], [cx, cy]] = [face[(i + face.length - 1) % face.length], face[(i + 1) % face.length]];
        expect(Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax))).toBeGreaterThan(5e-8);
      });
    }
  });
});

describe('the rooms that have one', () => {
  let castle: Castle;
  let slabbed: Set<string>;
  castleInHooks(DEMO_RECIPE, 7, (made) => { castle = made; });
  beforeAll(() => {
    const { plan, dressed } = castle;
    slabbed = new Set(plan.rooms.filter((room) => !room.openToSky && floorOf(room, dressed.workRooms, chanceOf(plan.seed)) === 'Slab floor').map(({ id }) => id));
  });

  it('are some of its chambers and destination rooms, and never a kitchen or a hall', () => {
    expect(slabbed.size).toBeGreaterThan(0);
    for (const id of slabbed) {
      expect(['chamber', 'destinationRoom']).toContain(castle.plan.rooms.find((room) => room.id === id)!.kind);
      expect(castle.dressed.workRooms.has(id)).toBe(false);
    }
  });

  it('have no carpet over the stones', () => {
    const { models, pieces } = castle.dressed.furnishings;
    const carpeted = pieces.filter(({ model }) => ['Large rug', 'Runner'].includes(models[model].kind)).map(({ room }) => room);
    expect(carpeted.length).toBeGreaterThan(0);
    expect(carpeted.filter((room) => slabbed.has(room))).toEqual([]);
  });
});
