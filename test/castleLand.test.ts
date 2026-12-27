import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { beforeAll, describe, expect, it } from 'vitest';
import { readAddress, writeAddress } from '../src/castle/address';
import { buildLand, buildStone, openCastle, packLand, packStone, planFor, type Planned } from '../src/castle/createCastle';
import { layTile, makeLand, MOST_IN_TILE, type Land } from '../src/castle/land';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { buffersIn } from '../src/castle/packed';
import { LIBRARY_SEED, TASKS } from '../src/castle/tasks';
import { createMaterialLibrary } from '../src/materials/library';
import { varietyOf } from '../src/materials/variedMaterial';
import { PAGE_RECIPE, refusalsFor, settle } from '../src/castle/wish';
import { heightAt } from '../src/terrain/heightfield';
import { generateTerrain } from '../src/terrain/terrain';
import { waypointsOf, walkTo, wayUp } from './helpers/walkRoutes';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const TERRAINS = (['valley', 'crag', 'coast'] as const).map((siteKind, i) => generateTerrain({ seed: i + 1, siteKind }));
const LANDS = TERRAINS.map((terrain) => makeLand(terrain, new THREE.Matrix4().elements));

/** All the ground's triangles as laid for an eye over a place on the map, three corners' numbers for each. */
function laid(land: Land, x: number, y: number): number[] {
  const into = new Uint32Array(MOST_IN_TILE);
  return land.tiles.flatMap((_, tile) => [...into.subarray(0, layTile(land, tile, { x, z: -y }, into))]);
}

describe('the ground as it is drawn', () => {
  it('has no gaps: every side of a triangle is a side of the next one too, but round the edge of the map', () => {
    LANDS.forEach((land, k) => {
      const { site } = TERRAINS[k];
      const index = laid(land, site.x + 13, site.y - 37);
      const sides = new Set<number>();
      const corners = land.size ** 2;
      for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) sides.add(index[t + e] * corners + index[t + ((e + 1) % 3)]);
      expect(sides.size).toBe(index.length);
      const last = land.size - 1;
      const [column, row] = [(i: number) => i % land.size, (i: number) => Math.floor(i / land.size)];
      for (const side of sides) {
        const [from, to] = [Math.floor(side / corners), side % corners];
        if (sides.has(to * corners + from)) continue;
        const isEdge = [column, row].some((of) => of(from) === of(to) && (of(from) === 0 || of(from) === last));
        if (!isEdge) throw new Error(`a gap from ${column(from)}, ${row(from)} to ${column(to)}, ${row(to)}`);
      }
    });
  });

  it('is as high as the land to within what can be seen from the eye, in far fewer triangles', () => {
    LANDS.forEach((land, k) => {
      const { site, field } = TERRAINS[k];
      const index = Uint32Array.from(laid(land, site.x, site.y));
      const positions = land.ground.attributes.find(({ name }) => name === 'position')!.numbers as Float32Array;
      const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1)));
      const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
      let [sum, count] = [0, 0];
      for (let i = 0; i < 2000; i++) {
        const [away, turn] = [Math.sqrt(i / 2000) * 190, i * 2.39996];
        const [x, y] = [site.x + Math.cos(turn) * away, site.y + Math.sin(turn) * away];
        if (Math.max(Math.abs(x), Math.abs(y)) > 199) continue;
        ray.origin.set(x, 500, -y);
        const hit = tree.raycastFirst(ray, THREE.DoubleSide)!;
        // Measured square on to the slope. A pixel of a phone 390 high that sees 60 degrees is 0.0027 of the distance: this is
        // two of them where the ground is laid from corner to corner, and up to four where several faults add up.
        const off = Math.abs(hit.point.y - heightAt(field, x, y)) * Math.abs(hit.face!.normal.y);
        expect(off, `${away} away`).toBeLessThan(0.08 + away * 0.0108);
        sum += off / Math.max(away, 5);
        count++;
      }
      expect(sum / count).toBeLessThan(0.0015);
      // The land itself has 320 x 320 squares of two triangles: 204,800.
      expect(index.length / 3).toBeLessThan(65_000);
    });
  });
});

describe('a castle handed from one thread to another', () => {
  // Made in a hook, which vitest times apart from the test: building the stone and the land took most of the test's
  // 5 s on CI, and the test is about what happens when they are handed over.
  const recipe = { ...USUAL_RECIPE, floors: 3 };
  let made: ReturnType<typeof buildStone>;
  let packed: ReturnType<typeof packStone>;
  let land: ReturnType<typeof packLand>;
  let outdoors: ReturnType<typeof buildLand>;
  let planned: Planned;
  beforeAll(() => { planned = planFor(recipe, 3); });
  beforeAll(() => { packed = packStone(made = buildStone(recipe, 3, planned)); });
  beforeAll(() => { land = packLand(outdoors = buildLand(recipe, 3, planned)); });

  it('is the same castle, and can be walked', () => {
    // As the browser does it: what is given away is gone from here.
    const { plan, dressed, level, start } = openCastle(structuredClone(packed, { transfer: [...buffersIn(packed)] }), structuredClone(land, { transfer: [...buffersIn(land)] }));
    expect(dressed.storeys.highest).toBe(made.dressed.storeys.highest);
    expect([...dressed.storeys.cells.keys()].filter((cell) => dressed.storeys.at(4, cell) === 'solid')).toEqual([...made.dressed.storeys.cells.keys()].filter((cell) => made.dressed.storeys.at(4, cell) === 'solid'));
    expect(walkTo(level, start, [...wayUp(plan, outdoors.ground.approach), ...waypointsOf(plan, plan.routes[0])]).player.y).toBeCloseTo(4, 2);
    expect(packed.dressed.rooms.get(plan.rooms[0].id)![0].positions).toHaveLength(0);
  });
});

describe('the materials handed from one thread to another', () => {
  // Painted in a hook, for the same reason as above.
  let made: ReturnType<typeof TASKS.materials>;
  beforeAll(() => {
    made = TASKS.materials(null);
  });

  it('still vary from repeat to repeat, and the furnishings can still be made where they came from', () => {
    const handed = structuredClone(made, { transfer: [...buffersIn(made)] });
    const library = createMaterialLibrary(LIBRARY_SEED, handed);
    expect(varietyOf(library.get('Ashlar wall')).tones!.patterns.length).toBeGreaterThan(0);
    expect(varietyOf(createCastleMaterials(library).get('Ashlar wall')).tones).toBe(varietyOf(library.get('Ashlar wall')).tones);
    expect(varietyOf(library.get('Rough timber')).isInPatches).toBe(true);
    const { models: [table] } = TASKS.furnishings([{ kind: 'Trestle table', width: 0.4, length: 0.6, version: 0 }]);
    expect(table.pieces.length).toBeGreaterThan(1);
  });
});

describe('the address of a castle', () => {
  /** A castle like the page's, with its symmetry and wall settled. Seed 9 and seed 77 stand in a valley. */
  const PLAIN = { ...PAGE_RECIPE, symmetry: 'none', curtainWall: 'square', siteKind: 'valley' } as const;

  it('asks for that castle again, sky and all, and says nothing of what the page would settle by itself', () => {
    const recipe = { ...PLAIN, floors: 5, symmetry: 'halfTurn', curtainWall: 'octagonal', symmetryDegree: 'core' } as const;
    const address = writeAddress('?floors=9&time=dusk', recipe, 77);
    expect(address).toBe('floors=5&time=dusk&symmetry=halfTurn&degree=core&wall=octagonal&seed=77');
    expect(readAddress(`?${address}`)).toEqual({ recipe: { floors: 5, symmetry: 'halfTurn', symmetryDegree: 'core', curtainWall: 'octagonal' }, seed: 77, sky: { time: 'dusk' } });
    expect(settle(readAddress(`?${address}`).recipe, 77)).toEqual(recipe);
    expect(writeAddress('', PLAIN, 9)).toBe('symmetry=none&wall=square&seed=9');
  });

  it('names the size and the rounds of a castle that has not the usual ones', () => {
    const recipe = { ...PLAIN, size: 28, rounds: 2, loot: 'everyRound' } as const;
    const address = writeAddress('', recipe, 9);
    expect(address).toBe('size=28&rounds=2&symmetry=none&wall=square&loot=everyRound&seed=9');
    expect(settle(readAddress(`?${address}`).recipe, 9)).toEqual(recipe);
  });

  it('can ask for nothing grand', () => {
    const recipe = { ...PLAIN, greatArches: 0, greatTowers: 0, stairwells: 0, descents: 0, roomSizes: 'usual', magic: 0 } as const;
    const address = writeAddress('', recipe, 9);
    // The magic goes by itself, with nothing left to work on.
    expect(address).toBe('arches=0&towers=0&wells=0&descents=0&below=1&symmetry=none&wall=square&sizes=usual&chapel=long&seed=9');
    expect(settle(readAddress(`?${address}`).recipe, 9)).toEqual(recipe);
  });

  it('leaves out what the page would like and a castle like that cannot have, unless it is asked for', () => {
    const settled = (search: string) => settle(readAddress(`${search}&wall=square`).recipe, 9);
    // Three floors are too few for an arch, or to go down; a quarter turn leaves no space for four stairwells.
    expect(settled('?floors=3&symmetry=none')).toMatchObject({ floors: 3, descents: 0, stairwells: 1, greatArches: 0, greatTowers: 2, magic: 2 });
    expect(settled('?symmetry=quarterTurn')).toMatchObject({ symmetry: 'quarterTurn', descents: 0, stairwells: 0, greatArches: 2 });
    expect(settled('?symmetry=quarterTurn&wells=1')).toMatchObject({ symmetry: 'quarterTurn', descents: 0, stairwells: 1, greatArches: 2 });
    // What can't be had is passed on, and refused for nothing else.
    expect(settled('?floors=3&arches=2')).toMatchObject({ floors: 3, greatArches: 2 });
    expect(refusalsFor(readAddress('?floors=3&arches=2').recipe)).toEqual([expect.stringContaining('Great arches carry rooms over at least 2 floors')]);
    expect(settled('?floors=1')).toMatchObject({ floors: 1 });
  });

  it('can ask for everything grand', () => {
    const recipe = { ...PLAIN, greatArches: 3, greatTowers: 3, towerRise: 4, stairwells: 2, descents: 2, scales: 2, magic: 3, roomSizes: 'grand', curtainWall: 'octagonal' } as const;
    const address = writeAddress('', recipe, 9);
    expect(address).toBe('arches=3&towers=3&rise=4&wells=2&descents=2&scales=2&magic=3&below=1&symmetry=none&wall=octagonal&sizes=grand&chapel=long&seed=9');
    expect(settle(readAddress(`?${address}`).recipe, 9)).toEqual(recipe);
  });
});
