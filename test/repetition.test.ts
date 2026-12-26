import type * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { createMaterialLibrary, type MaterialLibrary, type MaterialName } from '../src/materials/library';
import { drawnColour } from './helpers/drawnSurface';
import { runGlsl } from './helpers/glsl';
import { likeness } from './helpers/likeness';

/** Every material seen over large areas, written out by hand. */
const COMMON: readonly MaterialName[] = [
  'Ashlar wall', 'Carved stone', 'Rubble wall', 'Flagstone floor', 'Chequered tile floor', 'Plank floor', 'Roof slates', 'Rough timber',
  'Meadow grass', 'Gravel', 'Box hedge',
];

const libraries = new Map<number, MaterialLibrary>();
/** One library for each seed, for painting takes longer than anything else here. */
function libraryOf(seed: number): MaterialLibrary {
  if (!libraries.has(seed)) libraries.set(seed, createMaterialLibrary(seed));
  return libraries.get(seed)!;
}

/** How bright a colour looks. */
const tone = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Places spread evenly over a wall nine repeats across and up, in repeats. */
const PLACES = Array.from({ length: 500 }, (_, i) => [((i * 0.7548776662) % 1) * 9, ((i * 0.569840291) % 1) * 9] as const);
/** The chequered floor's repeat is four tiles across and starts half a tile in, so these are middles of tiles of one kind. */
const TILES = Array.from({ length: 500 }, (_, i) => {
  const [column, row] = [Math.floor(((i * 0.7548776662) % 1) * 36), Math.floor(((i * 0.569840291) % 1) * 18)];
  return [column / 4, (row * 2 + (column % 2)) / 4] as const;
});

/** Whole repeats apart, and far from any whole number of them. The last keep to one kind of tile. */
const REPEATS = [[1, 0], [0, 1], [1, 1], [2, 1]] as const;
const ELSEWHERE = [[2.37, 1.41], [3.43, 2.62]] as const;
const OTHER_TILES = [[2.25, 1.25], [3.5, 2]] as const;

/** How alike a surface's tones are at places so far apart, for a pixel that covers a share of one repeat. */
function alike(name: MaterialName, material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial, pixel: number, apart: readonly (readonly [number, number])[], span = 1, more?: Parameters<typeof drawnColour>[2]): number[] {
  const colour = drawnColour(material, pixel, more);
  const places = name === 'Chequered tile floor' ? TILES : PLACES;
  const tones = (dx: number, dy: number) => places.map(([u, v]) => tone(colour((u + dx) * span, (v + dy) * span)));
  const here = tones(0, 0);
  return apart.map(([dx, dy]) => likeness(here, tones(dx, dy)));
}

/** A repeat of 32 pixels is a wall seen from about 20 m; one of 128 from about 5 m. */
const [FAR_OFF, CLOSE_BY] = [1 / 32, 1 / 128];

describe('the measure', () => {
  it('is 1 for the same rise and fall, -1 for the opposite, and 0 for neither', () => {
    expect(likeness([1, 2, 3], [10, 20, 30])).toBeCloseTo(1);
    expect(likeness([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(likeness([0, 0, 1, 1], [0, 1, 0, 1])).toBeCloseTo(0);
    // Differences from the average: (-1, 0, 1) and (-1, 1, 0). 1 / sqrt(2 * 2) = 0.5.
    expect(likeness([1, 2, 3], [0, 2, 1])).toBeCloseTo(0.5);
  });

  it('reads a shader as a graphics chip does', () => {
    const run = runGlsl('float twice(float x) { return x * 2.0; }', 'vec3 a = vec3(1.0, 2.0, 3.0); a.xy *= twice(1.5) - 1.0; vec4 b = vec4(-a.z, a.zyx); b += 0.5;', 'b');
    // a = (2, 4, 3), so b = (-3, 3, 4, 2) and a half more.
    expect(run([])).toEqual([-2.5, 3.5, 4.5, 2.5]);
    expect(runGlsl('', 'vec4 c = texture2D(picture, vec2(0.25, 1.0)) * 2.0;', 'c')([['picture', ([u, v]) => [u, v, 0, 1]]])).toEqual([0.5, 2, 0, 2]);
    // A pixel of 0.5: 0.25 + 0.5 * 2.
    expect(runGlsl('', 'float d = 0.25; if (length(dFdx(d)) > 0.4) { d += length(dFdy(d)) * 2.0; } if (d > 2.0) { d = 0.0; }', 'd', 0.5)([])).toBe(1.25);
    expect(() => runGlsl('', 'for (int i = 0; i < 3; i++) b = 1.0;', 'b')([])).toThrow('Shader:');
  });
});

describe('a wall, floor or roof that goes on for many repeats', () => {
  const report: string[] = [];
  afterAll(() => console.info(['Likeness of tones whole repeats apart: far off, close by', ...report].join('\n')));

  describe.each([1, 2])('seed %i', (seed) => {
    it.each(COMMON)('%s has other tones one repeat on', (name) => {
      const [far, close] = [FAR_OFF, CLOSE_BY].map((pixel) => alike(name, libraryOf(seed).get(name), pixel, REPEATS));
      report.push(`${name}, seed ${seed}: ${far.map((x) => x.toFixed(2)).join(' ')}, ${close.map((x) => x.toFixed(2)).join(' ')}`);
      // The same picture over and over measures exactly 1. Close by, one still sees that the joints are where they were.
      expect(Math.max(...far)).toBeLessThan(0.5);
      expect(Math.max(...close)).toBeLessThan(0.7);
    });
  });

  it.each(COMMON)('%s has nothing in common with itself elsewhere', (name) => {
    const elsewhere = alike(name, libraryOf(1).get(name), FAR_OFF, name === 'Chequered tile floor' ? OTHER_TILES : ELSEWHERE);
    for (const value of elsewhere) expect(Math.abs(value)).toBeLessThan(0.2);
  });

  it.each(COMMON)('%s is as bright, and as varied, as its picture', (name) => {
    const material = libraryOf(1).get(name);
    const measure = (tones: number[]) => {
      const mean = tones.reduce((a, b) => a + b, 0) / tones.length;
      return { mean, spread: Math.sqrt(tones.reduce((sum, value) => sum + (value - mean) ** 2, 0) / tones.length) };
    };
    const drawn = drawnColour(material, CLOSE_BY);
    const plain = drawnColour(Object.assign(material.clone(), { onBeforeCompile() {} }), CLOSE_BY);
    const [now, picture] = [drawn, plain].map((colour) => measure(PLACES.map(([u, v]) => tone(colour(u, v)))));
    expect(Math.abs(now.mean / picture.mean - 1)).toBeLessThan(0.05);
    expect(Math.abs(now.spread / picture.spread - 1)).toBeLessThan(0.2);
  });

  it.each(COMMON)('%s has no hard edges where its tones change', (name) => {
    // A pixel ten times smaller sees a tenth of a slope, but all of an edge.
    const colour = drawnColour(libraryOf(1).get(name), CLOSE_BY);
    const steepest = (steps: number) => {
      const tones = Array.from({ length: steps * 2.5 }, (_, i) => tone(colour(i / steps + 0.1, i / steps / 3.7)));
      return Math.max(...tones.slice(1).map((value, i) => Math.abs(value - tones[i])));
    };
    expect(steepest(1280)).toBeLessThan(0.4 * steepest(128));
  });
});

it('the castle draws its stone the same way', () => {
  const materials = createCastleMaterials(libraryOf(1));
  for (const name of ['Ashlar wall', 'Carved stone'] as const) {
    const material = materials.get(name) as THREE.MeshLambertMaterial;
    // In a room, and outside, where the stone is weathered (`weathering.test.ts`): a wall that faces north, in half its light.
    for (const vCornerLight of [[1 / 255, 0, 0, 1], [0, 0, 0, 0.5]]) {
      expect(Math.max(...alike(name, material, FAR_OFF, REPEATS, materials.library.span(name), { vCornerLight, vFacing: [0, 0, -1], vPlace: [3, 4, 5] }))).toBeLessThan(0.5);
    }
  }
});
