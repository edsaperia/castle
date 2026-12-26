import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCastleLight } from '../src/castle/castleLight';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { createSky } from '../src/sky/sky';
import { hourOf, WEATHERS } from '../src/sky/settings';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const CASTLES = [[DEMO_RECIPE, 12], [{ ...USUAL_RECIPE, curtainWall: 'concentric', symmetry: 'eightfold' } as const, 1]].map(([recipe, seed]) => dressCastle(firstPlan(recipe as typeof DEMO_RECIPE, seed as number)));

/** Every corner of the ashlar outside: where it is in plan, which way it faces, and its share of the sky's light. */
const wallsOf = ({ outside }: (typeof CASTLES)[number]) => outside.flat().filter(({ material }) => material === 'Ashlar wall').flatMap(({ positions, normals, light }) =>
  Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[i * 3], y: -positions[i * 3 + 2], z: positions[i * 3 + 1], facing: [normals[i * 4] / 127, -normals[i * 4 + 2] / 127, normals[i * 4 + 1] / 127] as const, share: light[i * 4 + 3] / 255,
  }))).filter(({ facing }) => Math.abs(facing[2]) < 0.1);
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('the sky’s light on the outside walls', () => {
  it.each(CASTLES.map((castle, i) => [i, castle] as const))('is not the same all over: castle %i', (_, castle) => {
    const walls = wallsOf(castle);
    expect(walls.length).toBeGreaterThan(5000);
    const shares = walls.map(({ share }) => share).sort((a, b) => a - b);
    const at = (part: number) => shares[Math.floor(part * (shares.length - 1))];
    // The darkest tenth gets less than two thirds of what the brightest tenth does, and nothing is black.
    expect(at(0.1)).toBeLessThan(at(0.9) * 0.67);
    expect(at(0)).toBeGreaterThan(0.1);
  });

  it.each(CASTLES.map((castle, i) => [i, castle] as const))('is less at the foot of a wall than half way up it, and less in a court than outside: castle %i', (_, castle) => {
    const { storeys, plan } = castle;
    const walls = wallsOf(castle);
    // By the cell each corner looks out into.
    const looked = walls.map((corner) => ({ ...corner, cell: storeys.cellAt(corner.x + corner.facing[0] * 0.4, corner.y + corner.facing[1] * 0.4) }));
    const outer = looked.filter(({ cell }) => !storeys.isInside(cell));
    const [foot, middle] = [outer.filter(({ z }) => z <= 0.01 && z > -0.1), outer.filter(({ z }) => z > 0.4 && z < 1.4)];
    expect(foot.length).toBeGreaterThan(50);
    expect(middle.length).toBeGreaterThan(50);
    expect(mean(foot.map(({ share }) => share))).toBeLessThan(mean(middle.map(({ share }) => share)) * 0.85);
    const courts = new Set(plan.rooms.filter(({ kind }) => kind === 'courtyard').flatMap(({ cells }) => cells));
    const inCourt = looked.filter(({ cell, z }) => cell && courts.has(cell) && z > 0.4 && z < 1.4);
    expect(inCourt.length).toBeGreaterThan(20);
    expect(mean(inCourt.map(({ share }) => share))).toBeLessThan(mean(middle.map(({ share }) => share)) * 0.85);
  });
});

/** How bright a colour of Three.js is, in light, not as a screen has it. */
const brightness = (hex: number) => { const { r, g, b } = new THREE.Color(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

describe('the stone under each sky', () => {
  const uniformsFor = (weather: (typeof WEATHERS)[number], hour: number) => {
    const sky = createSky({ hour, season: 'autumn', weather });
    const light = createCastleLight();
    light.setSky(sky);
    return { sky, outdoors: light.uniforms.stoneOutdoors.value as number, way: light.uniforms.brightWay.value as THREE.Vector3 };
  };
  const HOURS = (['dawn', 'noon', 'dusk'] as const).map((time) => hourOf(time, 'autumn'));

  it.each(['overcast', 'rain', 'storm', 'snow', 'mist'] as const)('is never brighter than the sky behind it: %s', (weather) => {
    for (const hour of HOURS) {
      const { sky, outdoors } = uniformsFor(weather, hour);
      // The palest stone reflects 0.8 of its light; a wall is half under the sky and half over the ground. Three.js divides by pi.
      const wall = (0.8 * sky.ambient.strength * (brightness(sky.ambient.sky) + brightness(sky.ambient.ground)) / 2) / Math.PI;
      expect(wall * outdoors, `at ${hour}`).toBeLessThan(brightness(sky.gradient.middle));
    }
  });

  it('is as it was under a clear sky', () => {
    for (const hour of HOURS) expect(uniformsFor('clear', hour).outdoors).toBe(1);
  });

  it('is lit more from the side the sun or moon is on, most of all under cloud', () => {
    for (const hour of HOURS) {
      const [clear, storm] = [uniformsFor('clear', hour), uniformsFor('storm', hour)];
      const { x, y } = storm.sky.direct.direction;
      // The drawing's z is the plan's south.
      expect(storm.way.x * x - storm.way.z * y).toBeGreaterThan(0.2 * Math.hypot(x, y));
      expect(storm.way.length()).toBeGreaterThan(clear.way.length());
      expect(storm.way.length()).toBeLessThan(0.5);
      expect(storm.way.y).toBe(0);
    }
  });
});
