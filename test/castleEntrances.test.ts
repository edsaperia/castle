import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Castle } from '../src/castle/createCastle';
import { entrancesOf, outOfFrame } from '../src/castle/entrances';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createMeshLevel } from '../src/player/meshLevel';
import { groundGeometry } from '../src/render/terrainView';
import { heightAt, valueAt } from '../src/terrain/heightfield';
import { castleInHooks } from './helpers/castleInHooks';
import { each, facesOf } from './helpers/castleChecks';
import { waypointsOf, walkTo, wayUp } from './helpers/walkRoutes';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const castles: Castle[] = [];
const RECIPES: [string, RecipeRequest, number][] = [
  ['a gatehouse', { entrance: 'gatehouse' }, 1],
  ['a gatehouse on a crag', { entrance: 'gatehouse', siteKind: 'crag' }, 2],
  ['four gatehouses in octagons’ faces', { entrance: 'gatehouse', curtainWall: 'concentric', symmetry: 'eightfold' }, 1],
  ['a moat', { entrance: 'moat' }, 1],
  ['a barbican', { entrance: 'barbican' }, 3],
  ['a barbican over a ditch on a crag', { entrance: 'barbican', siteKind: 'crag' }, 2],
  ['a ditch on a headland', { entrance: 'moat', siteKind: 'coast' }, 3],
  ['a moat with two bridges', { entrance: 'barbican', curtainWall: 'octagonal', symmetry: 'halfTurn' }, 1],
  ['a porch', { entrance: 'porch' }, 2],
  ['two porches in octagons’ faces', { entrance: 'porch', curtainWall: 'octagonal', symmetry: 'halfTurn' }, 1],
];
/** All the faces of each castle's stone, to look at. */
const stones: ReturnType<typeof facesOf>[] = [];
for (const [, recipe, seed] of RECIPES) {
  castleInHooks({ ...USUAL_RECIPE, ...recipe }, seed, (castle) => castles.push(castle));
  beforeAll(() => { stones.push(facesOf(castles.at(-1)!.dressed)); });
}
/** For the slower checks: one test for each castle, for each to have a test's own 5 s. All ten together took over 5 s on CI. */
const EACH = RECIPES.map(([name], i) => [name, i] as const);

const at = (castle: Castle, gate: number, u: number, v: number) => outOfFrame(entrancesOf(castle.plan)[gate], u, v);
/** The ground before a porch is 10 steps of 0.16 lower than the castle, or 8 at a lesser one. */
const CLIMB = [1.6, 1.28];

describe('the entrances of a finished castle', () => {
  it.each(EACH)('are walked in by along every route, from where the player starts: %s', (_, i) => {
    const { plan, level, start, ground } = castles[i];
    expect(plan.routes).toHaveLength(4);
    for (const route of plan.routes) expect(walkTo(level, start, [...wayUp(plan, ground.approach), ...waypointsOf(plan, route)]).player.y).toBeCloseTo(10, 2);
  });

  it('are walked in by at every gate, up its steps where it has them', () => {
    each(castles, (castle) => {
      const { plan, level, start } = castle;
      const isPorch = plan.recipe.entrance === 'porch';
      plan.gates.forEach((_, i) => {
        const far = isPorch ? 9 : entrancesOf(plan)[i].bridge ? 11 : 6;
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

  it.each(EACH)('have no hole, through which a face would show from behind, to anyone before them: %s', (_, i) => {
    each([castles[i]], (castle) => {
      const { tree } = stones[i];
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
        const hasBridge = entrancesOf(castle.plan)[i].bridge !== undefined;
        // The bridge ends 7 past the front arch.
        const foot = isPorch ? 3.3 + (i === 0 ? 3 : 2.4) : hasBridge ? (i === 0 ? 10 : 9.4) : 3.8;
        const low = isPorch ? -CLIMB[Math.min(i, 1)] : 0;
        for (const u of [-1, 0, 1]) for (const v of hasBridge ? [1.8] : [0.8, 2, 4]) {
          // A road's bed is 0.06 lower, for its paving to lie on.
          expect(Math.abs(heightOf(at(castle, i, u, foot + v)) - low), `gate ${i} at ${u}, ${v}`).toBeLessThan(0.1);
        }
      });
      // All round the castle, the ground covers the foot of its walls, which go 0.6 into it.
      let feet = 0;
      const { storeys } = castle.dressed;
      for (const { id, sides } of storeys.cells.values()) {
        if (!storeys.isInside(id)) continue;
        for (const { from, to, beyond, length } of sides) {
          if (beyond === undefined || storeys.isInside(beyond)) continue;
          feet++;
          const out = [(to[1] - from[1]) / length, -(to[0] - from[0]) / length];
          expect(heightOf([(from[0] + to[0]) / 2 + out[0] * 0.15, (from[1] + to[1]) / 2 + out[1] * 0.15]), id).toBeGreaterThan(-0.5);
        }
      }
      expect(feet).toBeGreaterThan(40);
    });
  });

  it('have a moat 2 m deep with water in it on open land, and a dry ditch 4.2 m deep on rock, all along the front wall', () => {
    let [wet, dry] = [0, 0];
    each(castles.filter(({ plan }) => entrancesOf(plan)[0].bridge), (castle) => {
      const { ground: { terrain, turn }, plan } = castle;
      const isOnRock = plan.recipe.siteKind !== 'valley';
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const onMap = ([x, y]: readonly [number, number]) => [terrain.site.x + x * cos - y * sin, terrain.site.y + x * sin + y * cos] as const;
      // Midway: the moat starts 0.3 from the stone and is 6.1 wide. Off to the side the stone is the wall itself, at v = 0.
      for (const [u, v] of [[0, 6.35], [8, 3.5], [-8, 3.5]] as const) {
        const [x, y] = onMap(at(castle, 0, u, v));
        const height = heightAt(terrain.field, x, y) - terrain.site.height;
        const water = valueAt(terrain.field, terrain.riverDepth, x, y);
        expect(height, `${u}, ${v}`).toBeGreaterThan(isOnRock ? -2.6 : -1.1);
        expect(height, `${u}, ${v}`).toBeLessThan(isOnRock ? -1.5 : -0.8);
        if (isOnRock) expect(water).toBe(0);
        // Its water stands 1.1 m under the castle's ground, and is no deeper than 0.9 m, which can be waded.
        else expect(height + water).toBeCloseTo(-0.55, 1);
        if (isOnRock) dry++;
        else wet++;
      }
    });
    expect([wet, dry]).toEqual([9, 6]);
  });

  it('let whoever falls in the moat walk out again, on either side', () => {
    each(castles.filter(({ plan }) => entrancesOf(plan)[0].bridge), (castle) => {
      const spot = (u: number, v: number, name: string) => ({ at: at(castle, 0, u, v), height: NaN, name });
      const [x, y] = at(castle, 0, 6.5, 3.8);
      const bed = { ...castle.start, x, y: -0.7, z: -y };
      // In to the foot of the wall between a tower of the gatehouse and the wall, and out beyond it.
      expect(walkTo(castle.level, bed, [spot(6.5, 0.5, 'the near bank')]).player.y).toBeGreaterThan(-0.35);
      expect(walkTo(castle.level, bed, [spot(6.5, 9.4, 'the far bank')]).player.y).toBeGreaterThan(-0.35);
    });
  });

  it.each(EACH)('have a road that lies on the land: never under it, and never far over it: %s', (_, i) => {
    each([castles[i]], (castle) => {
      const land = createMeshLevel([groundGeometry(castle.ground.terrain).applyMatrix4(castle.ground.toPlan)]);
      const { path } = castle.ground.approach!;
      expect(path.length).toBeGreaterThan(25);
      path.slice(1).forEach(({ at: [x, y] }, k) => {
        const [px, py] = path[k].at;
        const size = Math.hypot(x - px, y - py);
        const [mx, my] = [(x + px) / 2, (y + py) / 2];
        // In its middle, and near both its edges, 0.95 off.
        for (const side of [-0.9, 0, 0.9]) {
          const [sx, sy] = [mx + ((y - py) / size) * side, my - ((x - px) / size) * side];
          const [paving, ground] = [castle.level, land].map((level) => level.surfaceBelow(sx, -sy, path[k].height + 0.6, path[k].height - 1.5)!);
          expect(paving - ground, `place ${k}, ${side} aside`).toBeGreaterThan(0.005);
          expect(paving - ground, `place ${k}, ${side} aside`).toBeLessThan(0.5);
        }
      });
    });
  });

  it('are lit by the two torches of each gate, inside, and two lanterns by the front one', () => {
    each(castles, ({ plan, dressed }) => {
      const outdoors = dressed.lamps.filter(({ room }) => room === null);
      // Beside the lanterns of a castle with four gates there is one torch for each of the others.
      expect(outdoors.filter(({ kind }) => kind === 'Wall torch')).toHaveLength(plan.gates.length > 3 ? plan.gates.length + 1 : plan.gates.length * 2);
      expect(outdoors.filter(({ kind }) => kind === 'Lantern')).toHaveLength(2);
      const inside = plan.recipe.entrance === 'porch' ? [1.08, 0.17] : [0.9, 1.5];
      const [x, y] = at({ plan } as Castle, 0, inside[0], inside[1]);
      expect(Math.min(...outdoors.map(({ at: [lx, ly] }) => Math.hypot(lx - x, ly - y)))).toBeCloseTo(0, 6);
    });
  });

  it.each(EACH)('cover no window: none is left behind a gatehouse or a porch: %s', (_, i) => {
    each([castles[i]], (castle) => {
      const { tree } = stones[i];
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

