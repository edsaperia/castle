import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { describe, expect, it } from 'vitest';
import { buildLand, buildStone, DEMO_RECIPE, planFor } from '../src/castle/createCastle';
import { groundsMap, GROUNDS_MAP, type Plot, type Rect } from '../src/castle/grounds';
import { createMeadow, tuftsOf, TUFT_NUMBERS } from '../src/castle/grass';
import { createBladeMaterial, createTuftsView, GRASS, GRASS_ON_PHONE, layTurf, seasonChange } from '../src/castle/grassView';
import { makeLand } from '../src/castle/land';
import { createMaterialLibrary } from '../src/materials/library';
import { createWind } from '../src/props/cloths';
import { createGroundMaterial, waterGeometry } from '../src/render/terrainView';
import { SEASONS, type Season } from '../src/sky/settings';
import { heightAt } from '../src/terrain/heightfield';
import { facesOf } from './helpers/castleChecks';
import { drawnColour } from './helpers/drawnSurface';
import { likeness } from './helpers/likeness';

const CASTLES = ([['valley', 1], ['coast', 3]] as const).map(([siteKind, seed]) => {
  const recipe = { ...DEMO_RECIPE, siteKind };
  const planned = planFor(recipe, seed);
  const { dressed, plan } = buildStone(recipe, seed, planned);
  const { ground } = buildLand(recipe, seed, planned);
  const land = makeLand(ground.terrain, ground.toPlan.elements);
  const toMap = ground.toPlan.clone().invert();
  const onMap = (x: number, y: number) => {
    const { x: mx, z: mz } = new THREE.Vector3(x, 0, -y).applyMatrix4(toMap);
    return [mx, -mz] as const;
  };
  const meadow = createMeadow(land, dressed.storeys, dressed.garden.covered, onMap, toMap.elements[13], seasonChange('summer'), dressed.standing);
  return { plan, dressed, ground, land, toMap, meadow, onMap };
});
/** Every tuft within 40 of a castle's middle. */
const TUFTS = CASTLES.map(({ meadow }) => {
  const all: { x: number; y: number; up: number }[] = [];
  for (let row = -40; row < 40; row++) {
    for (let column = -40; column < 40; column++) {
      const tufts = tuftsOf(meadow, column, row, 1 / 4);
      for (let i = 0; i < tufts.length; i += TUFT_NUMBERS) all.push({ x: tufts[i], up: tufts[i + 1], y: -tufts[i + 2] });
    }
  }
  return all;
});

describe('blades of grass', () => {
  it('stand on the ground, all over the meadows and in the courts', () => {
    let inCourts = 0;
    CASTLES.forEach(({ ground, toMap, dressed }, k) => {
      expect(TUFTS[k].length).toBeGreaterThan(20_000);
      for (const { x, y, up } of TUFTS[k]) {
        const place = new THREE.Vector3(x, up, -y).applyMatrix4(toMap);
        expect(Math.abs(place.y - heightAt(ground.terrain.field, place.x, -place.z))).toBeLessThan(0.001);
        const room = dressed.storeys.at(1, dressed.storeys.cellAt(x, y));
        if (typeof room === 'object') {
          expect(room.kind).toBe('courtyard');
          inCourts++;
        }
      }
    });
    // A small court's grass can be all but covered by its fountain, so this is of both castles together.
    expect(inCourts).toBeGreaterThan(50);
  });

  it('grow nowhere on ground that is kept, and just as before beyond it', () => {
    const [{ land, dressed, toMap, meadow, onMap }] = CASTLES;
    const kept = createMeadow(land, dressed.storeys, dressed.garden.covered, onMap, toMap.elements[13], seasonChange('summer'), dressed.standing, (x) => x < 0);
    let grown = 0;
    for (const { x, y } of TUFTS[0]) {
      if (Math.abs(x) < 0.3) continue;
      expect(kept.at(x, y)).toEqual(x < 0 ? undefined : meadow.at(x, y));
      if (x < 0) grown++;
    }
    expect(grown).toBeGreaterThan(5_000);
  });

  it.each(CASTLES.map((_, k) => k))('never come up through a floor or paving, or stand against a wall: castle %i', (k) => {
    for (const { dressed } of [CASTLES[k]]) {
      // The only other ashlar this low is stones fallen from a broken tower, and grass grows round those.
      const paving = { ...dressed, outside: dressed.outside.map((meshes) => meshes.filter(({ material }) => material !== 'Ashlar wall')) };
      const [floors, walls] = [facesOf(paving).tree, facesOf(dressed).tree];
      const ray = new THREE.Ray();
      // As far out as a blade leans.
      const round = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const { x, y, up } of TUFTS[k]) {
        for (const [dx, dy] of [[0, 0], ...round]) {
          ray.origin.set(x + dx * 0.08, up - 0.01, -y + dy * 0.08);
          ray.direction.set(0, 1, 0);
          const over = floors.raycastFirst(ray, THREE.DoubleSide);
          if (over && over.distance < 0.3) throw new Error(`Paving ${over.distance.toFixed(3)} over the grass at ${x.toFixed(2)}, ${y.toFixed(2)}`);
          if (dx === 0 && dy === 0) continue;
          ray.origin.set(x, 0.5, -y);
          ray.direction.set(dx, 0, dy);
          const beside = walls.raycastFirst(ray, THREE.DoubleSide);
          if (beside && beside.distance < 0.04) throw new Error(`A wall ${beside.distance.toFixed(3)} from the grass at ${x.toFixed(2)}, ${y.toFixed(2)}`);
        }
      }
    }
  });

  it('never stand in water', () => {
    CASTLES.forEach(({ ground, toMap }, k) => {
      const water = waterGeometry(ground.terrain);
      const tree = new MeshBVH(water);
      const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
      // The land round these castles has water in it, or this would prove nothing.
      let wet = 0;
      for (const { x, y } of TUFTS[k].slice(0, 3000)) {
        ray.origin.set(x * 4, -100, -y * 4);
        if (tree.raycastFirst(ray, THREE.DoubleSide)) wet++;
      }
      expect(wet).toBeGreaterThan(0);
      for (const { x, y, up } of TUFTS[k]) {
        ray.origin.set(x, up, -y).applyMatrix4(toMap);
        expect(tree.raycastFirst(ray, THREE.DoubleSide)).toBeNull();
      }
    });
  });

  it('are the same whenever the player comes back, and different from square to square', () => {
    const [{ dressed, ground, land, meadow }] = CASTLES;
    const { material } = createBladeMaterial(createWind(), GRASS);
    const view = createTuftsView(land, dressed, ground.toPlan, 'summer', material, GRASS);
    const seen = () => {
      const { geometry } = view.object;
      return Array.from((geometry.getAttribute('tuft') as THREE.InterleavedBufferAttribute).data.array.slice(0, (geometry as THREE.InstancedBufferGeometry).instanceCount * TUFT_NUMBERS));
    };
    view.showFor({ x: -31, y: 0.85, z: -5 });
    const first = seen();
    expect(first.length).toBeGreaterThan(1000 * TUFT_NUMBERS);
    view.showFor({ x: -35, y: 0.85, z: 0 });
    expect(seen()).not.toEqual(first);
    view.showFor({ x: -31, y: 0.85, z: -5 });
    expect(seen()).toEqual(first);
    // Where each tuft stands in its own square, in two squares side by side.
    const [one, other] = [-32, -33].map((column) => [...tuftsOf(meadow, column, 5, 1 / 8)].filter((_, i) => i % TUFT_NUMBERS === 0).map((x) => (x - column).toFixed(3)));
    expect(one.length).toBe(64);
    expect(one.filter((x) => other.includes(x)).length).toBeLessThan(10);
  });

  it('are drawn only close to the ground, and in few triangles: 12 for each tuft, so 36,000 at most on a phone', () => {
    const [{ dressed, ground, land }] = CASTLES;
    for (const [look, most] of [[GRASS, 5600], [GRASS_ON_PHONE, 3000]] as const) {
      const view = createTuftsView(land, dressed, ground.toPlan, 'summer', createBladeMaterial(createWind(), look).material, look);
      const geometry = view.object.geometry as THREE.InstancedBufferGeometry;
      expect(geometry.index!.count / 3).toBe(12);
      for (let step = 0; step < 40; step++) {
        view.showFor({ x: -17 - step * 0.37, y: 0.85, z: 13 + step * 0.29 });
        expect(view.object.visible).toBe(true);
        expect(geometry.instanceCount).toBeLessThan(most);
      }
      view.showFor({ x: -17, y: 6, z: 13 });
      expect(view.object.visible).toBe(false);
    }
  });
});

describe('the ground', () => {
  const library = createMaterialLibrary(1);
  const material = createGroundMaterial();
  const turf = layTurf(material, library, GRASS);
  /** Plain grass as the land has it in summer, 0x6f8a45, as light. */
  const SUMMER = [0.159, 0.254, 0.06];
  const PLACES = Array.from({ length: 400 }, (_, i) => [((i * 0.7548776662) % 1) * 9, ((i * 0.569840291) % 1) * 9] as const);
  const averageIn = (season: Season, grasses: number[], pixel = 1 / 256, onMap = [0.9, 0.9]) => {
    turf.setSeason(season);
    const colour = drawnColour(material, pixel, { vColor: SUMMER, vGrasses: grasses, vPlace: [0, 0, 0], vGrounds: onMap });
    const all = PLACES.map(([u, v]) => colour(u, v));
    // The ground's own colour is multiplied in after this part of the shader.
    return [0, 1, 2].map((c) => (all.reduce((sum, one) => sum + one[c], 0) / all.length) * SUMMER[c]);
  };

  it('has the colours of the season where grass grows', () => {
    const [spring, summer, autumn, winter] = SEASONS.map((season) => averageIn(season, [0, 1, 0]));
    summer.forEach((light, c) => expect(Math.abs(light / SUMMER[c] - 1)).toBeLessThan(0.05));
    const greenness = ([r, g]: number[]) => g / r;
    const dullness = (colour: number[]) => Math.min(...colour) / Math.max(...colour);
    // Fresh green, then green, and straw, which is more red than green; winter's is the dullest.
    expect(greenness(spring)).toBeGreaterThan(greenness(summer) * 1.05);
    expect(greenness(autumn)).toBeLessThan(1);
    expect(greenness(winter)).toBeLessThan(greenness(summer) * 0.8);
    for (const other of [spring, summer, autumn]) expect(dullness(winter)).toBeGreaterThan(dullness(other));
  });

  it('is the same in every season on rock, sand and snow, and halfway where grass is half of it', () => {
    for (const season of SEASONS) averageIn(season, [0, 0, 0]).forEach((light, c) => expect(light).toBeCloseTo(SUMMER[c], 6));
    const [none, half, whole] = [[0, 0, 0], [0, 0.5, 0], [0, 1, 0]].map((grasses) => averageIn('autumn', grasses));
    half.forEach((light, c) => expect(Math.abs(light - (none[c] + whole[c]) / 2)).toBeLessThan(0.01));
  });

  it('shows a castle’s lawns green, its beds brown and its paths pale, and nothing of them beyond', () => {
    const beds: Rect = { at: [0, 20], half: [1, 1] };
    const lawn: Rect = { at: [0, 20], half: [4, 4] };
    const map = groundsMap({ plots: [{ ...lawn, kind: 'beds', isCrossed: false, beds: [beds], paths: [-1, 1].flatMap((side): Rect[] => [{ at: [4.4 * side, 20], half: [0.4, 4.8] }, { at: [0, 20 + 4.4 * side], half: [4.8, 0.4] }]) as Plot['paths'] }], lawn: new Uint8Array(95 * 95), middle: [0, 0] });
    turf.setGrounds({ map, toMap: new THREE.Matrix3() });
    const place = (u: number, v: number) => [u / GROUNDS_MAP.across + 0.5, v / GROUNDS_MAP.across + 0.5];
    // On rock, for the meadow's own green not to be taken for a lawn's.
    const [bed, mown, path, beyond] = [[0, 20], [2.75, 20], [4.4, 20], [8, 20]].map(([u, v]) => averageIn('summer', [0, 0, 0], 1 / 4096, place(u, v)));
    expect(mown[1]).toBeGreaterThan(mown[0] * 1.3);
    expect(bed[0]).toBeGreaterThan(bed[1] * 1.2);
    expect(Math.min(...path)).toBeGreaterThan(0.2);
    beyond.forEach((light, c) => expect(light).toBeCloseTo(SUMMER[c], 2));
    turf.setGrounds(null);
    averageIn('summer', [0, 0, 0], 1 / 4096, place(0, 20)).forEach((light, c) => expect(light).toBeCloseTo(SUMMER[c], 6));
  });

  it('shows turf that does not repeat, and none far off', () => {
    turf.setSeason('summer');
    const tones = (pixel: number, dx: number, dy: number) => {
      const colour = drawnColour(material, pixel, { vColor: SUMMER, vGrasses: [0, 1, 0], vPlace: [0, 0, 0], vGrounds: [0.9, 0.9] });
      return PLACES.map(([u, v]) => colour(u + dx, v + dy)[1]);
    };
    // One repeat of 64 pixels fills the view a few metres away. The same picture over and over would measure 1.
    const here = tones(1 / 64, 0, 0);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [2, 1]]) expect(likeness(here, tones(1 / 64, dx, dy))).toBeLessThan(0.5);
    for (const tone of tones(1 / 16, 0, 0)) expect(tone).toBeCloseTo(1, 6);
  });
});
