import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { AISLE, PIECES } from '../src/castle/chapel';
import { DEMO_RECIPE, planFor } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { wayThrough } from '../src/castle/measures';
import { settle } from '../src/castle/wish';
import { leftOf, direction } from '../src/architecture/plan';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { facesOf } from './helpers/castleChecks';
import { standInHooks } from './helpers/castleInHooks';
import { walkEveryRoute, type Standing } from './helpers/grandChecks';

/** Grand castles, by seed. */
const SEEDS = [2, 3, 4];

/** Whether the player, 0.125 round, can stand at a place on a floor: nothing from a step up to the head. */
const isClear = ({ level }: Standing, [x, y]: Point, floor: number) =>
  level.nearest(x, -y, (floor - 1) * 2 + 0.2, (floor - 1) * 2 + 0.875, 0.125) === undefined;

describe.each(SEEDS)('the chapel of castle %i', (seed) => {
  let castle: Standing;
  standInHooks(DEMO_RECIPE, seed, (made) => { castle = made; });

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

/** What of a chapel's stands in the stone, or in the way in at a doorway: a piece's block less 6 cm all round, off the floor. */
function badlyPlaced({ plan, dressed }: Pick<Standing, 'plan' | 'dressed'>): string[] {
  const { tree } = facesOf(dressed);
  const doorways = plan.openings.filter(({ kind }) => kind !== 'open');
  return dressed.chapel.pieces.flatMap(({ model, at: [x, y, z], facing, room, block }) => {
    const { width, from, to, height } = block!;
    const box = new THREE.Box3(new THREE.Vector3(from + 0.03, 0.05, -width / 2 + 0.03), new THREE.Vector3(to - 0.03, height - 0.03, width / 2 - 0.03));
    const toBox = new THREE.Matrix4().makeRotationY(facing).setPosition(x, z, -y);
    const cells = new Set(plan.rooms.find(({ id }) => id === room)!.cells);
    const fromMap = toBox.clone().invert();
    // The floor of each way in, as wide as the way through and 80 cm to either side of it, looked at in 45 places.
    const inWay = doorways.some(({ floor, kind, between, edge: [p, q] }) => (floor - 1) * 2 === z && between.some((id) => cells.has(id)) && [-0.4, -0.2, 0, 0.2, 0.4].some((share) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].some((k) => {
      const [[nx, ny], [ux, uy]] = [leftOf(direction(p, q)), direction(p, q)];
      const [off, along] = [k * 0.1, share * wayThrough(kind as 'doorway' | 'arcade', Math.hypot(q[0] - p[0], q[1] - p[1])).width];
      return box.containsPoint(new THREE.Vector3((p[0] + q[0]) / 2 + nx * off + ux * along, z + 0.2, -(p[1] + q[1]) / 2 - ny * off - uy * along).applyMatrix4(fromMap));
    })));
    const kind = dressed.chapel.models[model].kind;
    return [...(tree.intersectsBox(box, toBox) ? [`${kind} in the stone`] : []), ...(inWay ? [`${kind} in a doorway`] : [])];
  });
}

// Found by the fault hunter: altars in a window's sill, a pulpit up in a low vault, and altars in a doorway.
describe.each([606845, 923605, 1477935, 290085, 234652, 1620477])('the chapel of the page’s castle %i', (seed) => {
  let castle: Pick<Standing, 'plan' | 'dressed'>;
  let plan: FloorPlan;
  beforeAll(() => { ({ plan } = planFor(settle({}, seed), seed)); });
  beforeAll(() => { castle = { plan, dressed: dressCastle(plan) }; });
  it('has nothing in the stone or in a doorway', () => {
    expect(castle.dressed.chapel.pieces.filter(({ model }) => castle.dressed.chapel.models[model].kind === 'Altar')).toHaveLength(1);
    expect(badlyPlaced(castle)).toEqual([]);
  });
});
