import { beforeAll, describe, expect, it } from 'vitest';
import type { RecipeRequest } from '../src/recipe/recipe';
import { facesOf } from './helpers/castleChecks';
import { standInHooks } from './helpers/castleInHooks';
import { innerCorners, isHeldUp, looker, lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';

const CASES: [string, RecipeRequest, number][] = [
  ['every magic', { magic: 3, greatArches: 3, stairwells: 2, greatTowers: 2, roomSizes: 'large', descents: 1 }, 100],
  ['its shape at three scales', { scales: 3, curtainWall: 'octagonal' }, 1],
];

describe.each(CASES)('a castle with %s', (_, request, seed) => {
  let castle: Standing;
  standInHooks(request, seed, (made) => { castle = made; });
  beforeAll(() => { facesOf(castle.dressed); });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
  it('has no holes, and draws all that can be seen', () => lookRound(castle));

  it('has great towers that stand to their full height, roofs and all', () => {
    expect(castle.plan.towers.length).toBeGreaterThan(0);
    const see = looker(castle);
    for (const { cells, to } of castle.plan.towers) {
      const tops = cells.map((id) => {
        const [x, y] = castle.dressed.storeys.cells.get(id)!.centre;
        return see([x + 0.02, y + 0.01, 60], [0, 0, -1])!.z;
      });
      // The plan now and then leaves out a corner cell that nothing could reach.
      expect(tops.filter((top) => top >= to * 2).length).toBeGreaterThanOrEqual(cells.length * 0.85);
    }
  });
});

describe('magic', () => {
  let castle: Standing;
  standInHooks({ magic: 3, greatArches: 2, stairwells: 1, greatTowers: 1 }, 1, (made) => { castle = made; });

  it('can be walked, up the stairs in the open too', () => walkEveryRoute(castle));

  it('needs no piers under an arch, a tower on a tower, or stairs in the open', () => {
    const { plan, dressed: { storeys } } = castle;
    const see = looker(castle);
    const centre = (id: string) => storeys.cells.get(id)!.centre;
    const arches = plan.arches.filter(({ over }) => over !== 'hall');
    expect(arches).toHaveLength(2);
    for (const { cells, floor } of arches) {
      for (const [x, y] of innerCorners(castle, cells)) expect(isHeldUp(castle, see, [x, y], (floor - 2) * 2 + 0.05)).toBe(false);
    }
    const upper = plan.towers.filter(({ standsOn }) => standsOn);
    expect(upper).toHaveLength(1);
    for (const { cells, stem, from } of upper) {
      const hanging = cells.filter((id) => !stem.includes(id));
      expect(hanging).toHaveLength(5);
      for (const [x, y] of hanging.flatMap((id) => storeys.cells.get(id)!.cell.outline)) {
        // Clear of the stem's own walls and piers.
        if (stem.some((id) => storeys.cells.get(id)!.cell.outline.some(([u, v]) => Math.hypot(u - x, v - y) < 1))) continue;
        expect(castle.level.nearest(x, -y, (from - 2) * 2 + 1, (from - 2) * 2 + 1.2, 0.1)).toBeUndefined();
      }
    }
    const [well] = plan.stairwells;
    expect(well.isMagic).toBe(true);
    // No pier at the corner of a landing that is towards the middle.
    well.landings.slice(1).forEach((id, i) => {
      const [[lx, ly], [mx, my]] = [centre(id), centre(well.cells[4])];
      const base = (well.from + i) * 2;
      expect(castle.level.nearest((lx + mx) / 2, -(ly + my) / 2, base - 0.6, base - 0.3, 0.2)).toBeUndefined();
    });
    // Stairs and landings with the sky over the last of them, and a way down past them all.
    const [x, y] = centre(well.cells[4]);
    expect(see([x + 0.02, y + 0.01, well.to * 2], [0, 0, 1])).toBeNull();
    // Null is grass, which is the land's.
    expect(see([x + 0.02, y + 0.01, well.to * 2], [0, 0, -1])?.z ?? 0).toBeLessThan((well.from - 1) * 2 + 0.1);
  });
});

describe('the corners of a castle’s buildings', () => {
  let castle: Standing;
  standInHooks({}, 1, (made) => { castle = made; });

  it('are closed, seen from the open air on any side', () => {
    const { storeys } = castle.dressed;
    const see = looker(castle);
    let looks = 0;
    const inside: string[] = [];
    for (const { id, centre: [x, y], sides } of storeys.cells.values()) {
      for (let floor = 1; floor <= castle.plan.floors.length; floor++) {
        const here = storeys.at(floor, id);
        if (here === 'solid' || (here && !here.openToSky)) continue;
        for (const { from: [px, py] } of sides) {
          const hit = see([x, y, floor * 2 - 1.1], [px - x, py - y, 0]);
          if (!hit) continue;
          looks++;
          if (hit.owner !== 'outside') inside.push(`${hit.owner} from ${id} on floor ${floor}`);
        }
      }
    }
    expect(looks).toBeGreaterThan(5000);
    expect(inside).toEqual([]);
  });
});

describe('a room that hangs out over open air', () => {
  let castle: Standing;
  standInHooks({}, 3, (made) => { castle = made; });

  it('is closed underneath, right to the outside of its walls', () => {
    const { storeys } = castle.dressed;
    const see = looker(castle);
    const isIndoors = (floor: number, cell: string | undefined) => { const here = storeys.at(floor, cell); return here === 'solid' || (here !== undefined && !here.openToSky); };
    let looks = 0;
    for (const { id, sides } of storeys.cells.values()) {
      for (let floor = 2; floor <= castle.plan.floors.length; floor++) {
        if (!isIndoors(floor, id) || isIndoors(floor - 1, id)) continue;
        for (const { from, to, beyond, length } of sides) {
          if (isIndoors(floor, beyond) || isIndoors(floor - 1, beyond)) continue;
          const [ex, ey] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
          for (const share of [0.01, 0.2, 0.5, 0.8, 0.99]) {
            // From below and outside, up at the middle of the outer half of the wall.
            const at = (out: number, up: number) => [from[0] + (to[0] - from[0]) * share + ey * out, from[1] + (to[1] - from[1]) * share - ex * out, (floor - 1) * 2 + up] as const;
            const [eye, foot] = [at(0.36, -0.6), at(0.06, 0)];
            if (storeys.cellAt(eye[0], eye[1]) !== beyond) continue;
            const hit = see(eye, [foot[0] - eye[0], foot[1] - eye[1], foot[2] - eye[2]]);
            looks++;
            expect(hit?.owner, `under ${id} on floor ${floor}`).toBe('outside');
            expect(hit!.distance).toBeLessThan(0.75);
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(8);
  });
});
