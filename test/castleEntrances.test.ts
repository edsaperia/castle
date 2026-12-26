import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createCastle, type Castle } from '../src/castle/createCastle';
import { entrancesOf, outOfFrame } from '../src/castle/entrances';
import type { RecipeRequest } from '../src/recipe/recipe';
import { heightAt } from '../src/terrain/heightfield';
import { each, facesOf } from './helpers/castleChecks';
import { waypointsOf, walkTo } from './helpers/walkRoutes';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const castles: Castle[] = [];
const RECIPES: [string, RecipeRequest, number][] = [
  ['a gatehouse', { entrance: 'gatehouse' }, 1],
  ['a gatehouse on a crag', { entrance: 'gatehouse', siteKind: 'crag' }, 2],
  ['four gatehouses in octagons’ faces', { entrance: 'gatehouse', curtainWall: 'concentric', symmetry: 'eightfold' }, 1],
  ['a porch', { entrance: 'porch' }, 2],
  ['two porches in octagons’ faces', { entrance: 'porch', curtainWall: 'octagonal', symmetry: 'halfTurn' }, 1],
];
// A hook for each castle, for each to have vitest's own time for one.
for (const [, recipe, seed] of RECIPES) beforeAll(() => { castles.push(createCastle({ ...USUAL_RECIPE, ...recipe }, seed)); });

const at = (castle: Castle, gate: number, u: number, v: number) => outOfFrame(entrancesOf(castle.plan)[gate], u, v);
/** The ground before a porch is 10 steps of 0.16 lower than the castle, or 8 at a lesser one. */
const CLIMB = [1.6, 1.28];

describe('the entrances of a finished castle', () => {
  it.each(RECIPES.map(([name], i) => [name, i] as const))('are walked in by along every route, from where the player starts: %s', (_, i) => {
    const { plan, level, start } = castles[i];
    expect(plan.routes).toHaveLength(4);
    for (const route of plan.routes) expect(walkTo(level, start, waypointsOf(plan, route)).player.y).toBeCloseTo(10, 2);
  });

  it('are walked in by at every gate, up its steps where it has them', () => {
    each(castles, (castle) => {
      const { plan, level, start } = castle;
      const isPorch = plan.recipe.entrance === 'porch';
      plan.gates.forEach((_, i) => {
        const far = isPorch ? 9 : 6;
        const [x, y] = at(castle, i, 0.4, far);
        const low = isPorch ? -CLIMB[Math.min(i, 1)] : 0;
        const outside = { ...start, x, y: low + 0.05, z: -y };
        const { player } = walkTo(level, outside, [
          { at: at(castle, i, 0.4, far - 0.4), height: low, name: `before gate ${i}` }, { at: at(castle, i, 0, 1.6), height: 0, name: `the way in at gate ${i}` },
          { at: at(castle, i, 0, -0.6), height: 0, name: `inside gate ${i}` },
        ]);
        expect(player.y).toBeCloseTo(0, 1);
      });
    });
  });

  it('have no hole, through which a face would show from behind, to anyone before them', () => {
    each(castles, (castle) => {
      const { tree } = facesOf(castle.dressed);
      const ray = new THREE.Ray();
      const wrong: string[] = [];
      let hits = 0;
      const isPorch = castle.plan.recipe.entrance === 'porch';
      for (const [u, v] of [[0, 1.2], [0.3, 1.9], [0, 4.4], [-1.2, 5], [2.6, 5.2], [5.5, 4], [-5, 2.5], [-3, 9], [0, 11]] as const) {
        for (const up of [0.8, 3.1, 7.5]) {
          if (up > 1 && v < 4) continue;
          const [x, y] = at(castle, 0, u, v);
          for (let k = 0; k < 700; k++) {
            const height = ((k + 0.5) / 700) * 2 - 1;
            const [flat, turn] = [Math.sqrt(1 - height * height), k * 2.39996];
            ray.origin.set(x, up, -y);
            ray.direction.set(flat * Math.cos(turn), height, flat * Math.sin(turn));
            const hit = tree.raycastFirst(ray, THREE.DoubleSide);
            if (!hit) continue;
            // Only the entrance's own stone: within its reach, and before the castle's wall.
            const [dx, dy] = [hit.point.x - entrancesOf(castle.plan)[0].at[0], -hit.point.z - entrancesOf(castle.plan)[0].at[1]];
            const { out } = entrancesOf(castle.plan)[0];
            if (Math.hypot(dx, dy) > (isPorch ? 7 : 4.6) || dx * out[0] + dy * out[1] < 0.16) continue;
            hits++;
            if (hit.face!.normal.dot(ray.direction) < 1e-3) continue;
            // The rim of a thin piece seen edge on has the front of another right behind it, within 0.4 m. A hole has not.
            const next = tree.raycastFirst(ray, THREE.DoubleSide, hit.distance + 1e-4, hit.distance + 0.2);
            if (!next || next.face!.normal.dot(ray.direction) > 1e-3) wrong.push(`from ${u}, ${v}, ${up} up, at ${hit.point.y.toFixed(2)} up, ${dx.toFixed(2)}, ${dy.toFixed(2)}`);
          }
        }
      }
      expect(hits).toBeGreaterThan(2500);
      expect(wrong).toEqual([]);
    });
  });

  it('leave the way in clear: 1.4 m either side of its middle in a gatehouse’s passage, but for its doors', () => {
    each(castles.filter(({ plan }) => plan.recipe.entrance === 'gatehouse'), (castle) => {
      castle.plan.gates.forEach((_, i) => {
        const length = i === 0 ? 3 : 2.4;
        for (let v = 1.2; v < length + 1; v += 0.1) {
          const [x, y] = at(castle, i, 0, v);
          expect(castle.level.nearest(x, -y, 0.2, 0.875, 0.7), `gate ${i}, ${v.toFixed(1)} out`).toBeUndefined();
        }
      });
    });
  });

  it('stand on ground that meets them: level with a gatehouse, and at the foot of a porch’s steps', () => {
    each(castles, (castle) => {
      const { ground: { terrain, turn } } = castle;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const heightOf = ([x, y]: readonly [number, number]) => heightAt(terrain.field, terrain.site.x + x * cos - y * sin, terrain.site.y + x * sin + y * cos) - terrain.site.height;
      const isPorch = castle.plan.recipe.entrance === 'porch';
      castle.plan.gates.forEach((_, i) => {
        // The first is 3.3 out and 10 steps of 0.3 on; the others have 8.
        const foot = isPorch ? 3.3 + (i === 0 ? 3 : 2.4) : 3.8;
        const low = isPorch ? -CLIMB[Math.min(i, 1)] : 0;
        for (const u of [-1, 0, 1]) for (const v of [0.8, 2, 4]) expect(heightOf(at(castle, i, u, foot + v)), `gate ${i} at ${u}, ${v}`).toBeCloseTo(low, 1);
        expect(heightOf(at(castle, i, 0, 0.3))).toBeCloseTo(0, 1);
      });
    });
  });

  it('are lit by the two torches of each gate, inside', () => {
    each(castles, ({ plan, dressed }) => {
      const outdoors = dressed.lamps.filter(({ room }) => room === null);
      expect(outdoors).toHaveLength(plan.gates.length * 2);
      const inside = plan.recipe.entrance === 'gatehouse' ? [0.9, 1.5] : [1.08, 0.17];
      const [x, y] = at({ plan } as Castle, 0, inside[0], inside[1]);
      expect(Math.min(...outdoors.map(({ at: [lx, ly] }) => Math.hypot(lx - x, ly - y)))).toBeCloseTo(0, 6);
    });
  });

  it('cover no window: none is left behind a gatehouse or a porch', () => {
    each(castles, (castle) => {
      const { tree } = facesOf(castle.dressed);
      const ray = new THREE.Ray();
      let looked = 0;
      for (const { cell, side, foot, top } of castle.dressed.windows) {
        const { from, to, beyond } = castle.dressed.storeys.cells.get(cell)!.sides[side];
        if (beyond === undefined || castle.dressed.storeys.isInside(beyond)) continue;
        const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        if (Math.hypot(mx - at(castle, 0, 0, 0)[0], my - at(castle, 0, 0, 0)[1]) > 3) continue;
        looked++;
        const size = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const out = [(to[1] - from[1]) / size, -(to[0] - from[0]) / size];
        ray.origin.set(mx + out[0] * 0.16, (foot + top) / 2, -(my + out[1] * 0.16));
        ray.direction.set(out[0], 0, -out[1]);
        expect(tree.raycastFirst(ray, THREE.DoubleSide, 0, 0.6)).toBeNull();
      }
      expect(looked).toBeGreaterThan(0);
    });
  });
});

