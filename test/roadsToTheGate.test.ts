// The road always leads from where the player starts to the front gate, whatever water lies about: the fault hunter found
// castles whose road ran down under a lake, where the bounds that keep the player out of deep water shut it off.
import { beforeAll, describe, expect, it } from 'vitest';
import { bothLevels, buildLand, buildStone, planFor, type Outdoors, type Planned } from '../src/castle/createCastle';
import { entrancesOf, outOfFrame } from '../src/castle/entrances';
import { settle } from '../src/castle/wish';
import { openMeshLevel } from '../src/player/meshLevel';
import { heightAt } from '../src/terrain/heightfield';
import { walkEveryRoute } from './helpers/grandChecks';
import { walkTo, wayUp } from './helpers/walkRoutes';
import * as THREE from 'three';

describe.each([
  // These were shut off.
  12920, 44596, 218814, 1050309, 1374988, 1501692, 1533368,
  // And these were not: a road over dry land, over a gorge's side, and by a river.
  5001, 52515, 68353,
])('the road to the castle of seed %i', (seed) => {
  let planned: Planned;
  let land: Outdoors;
  beforeAll(() => { planned = planFor(settle({}, seed), seed); });
  beforeAll(() => { land = buildLand(settle({}, seed), seed, planned); });

  it('can be walked from the start to the gate, and is nowhere under water', () => {
    const { ground: { approach, terrain, toPlan }, level, start } = land;
    expect(approach!.start).toBeGreaterThan(10);
    // And on over the forecourt, which some small lake may lie beside, to 8 m before the gate. The castle itself is left out.
    const [entrance] = entrancesOf(planned.plan);
    walkTo(openMeshLevel(level), start, [...wayUp(planned.plan, approach), { at: outOfFrame(entrance, 0, 4), height: NaN, name: 'the forecourt' }]);

    // A lake's surface is level, and the ground that the road lies on is over it all the way.
    const toMap = toPlan.clone().invert();
    const { field, lakeOf, lakes } = terrain;
    for (const { at: [x, y] } of approach!.path.slice(0, approach!.start + 1)) {
      const at = new THREE.Vector3(x, 0, -y).applyMatrix4(toMap);
      const [column, row] = [at.x, -at.z].map((v) => Math.round(v / field.spacing + (field.size - 1) / 2));
      const lake = lakes[lakeOf[row * field.size + column]];
      if (lake) expect(heightAt(field, at.x, -at.z), `at ${x.toFixed(1)}, ${y.toFixed(1)}`).toBeGreaterThan(lake.level);
    }
  });
});

describe('a river castle that a lake reaches in under', () => {
  let planned: Planned;
  let castle: Parameters<typeof walkEveryRoute>[0];
  const recipe = settle({}, 1097823);
  beforeAll(() => { planned = planFor(recipe, 1097823); });
  beforeAll(() => {
    const [{ plan, dressed, level }, { ground, start, level: land }] = [buildStone(recipe, 1097823, planned), buildLand(recipe, 1097823, planned)];
    castle = { plan, dressed, start, ground, level: bothLevels(openMeshLevel(level), openMeshLevel(land)) };
  });
  it('can be walked along every route, by the stairs on its bank too', () => walkEveryRoute(castle));
});
