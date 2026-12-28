import { beforeAll, describe, expect, it } from 'vitest';
import { stainedGlassPointedWindow, stainedGlassRoseWindow, stainedGlassTraceriedWindow } from '../src/materials/glass';
import { bannerCloth } from '../src/materials/heraldry';
import { MATERIAL_NAMES, tilingSurface, type MaterialName } from '../src/materials/library';
import { landscapePicture, portraitPicture } from '../src/materials/pictures';
import { normalMap, type Surface } from '../src/materials/surface';
import { seam, stepsAcross, turned } from './helpers/seams';

/** Everything that repeats, written out by hand so that a missing or stray material is caught. */
const TILING: readonly MaterialName[] = [
  'Ashlar wall', 'Carved stone', 'Rubble wall', 'Flagstone floor', 'Chequered tile floor', 'Plank floor', 'Roof slates',
  'Rough timber', 'Wrought iron', 'Gilding', 'Copper', 'Tapestry', 'Meadow grass', 'Gravel', 'Box hedge',
];

const PICTURES: Record<string, (seed: number) => Surface> = {
  'Stained glass, pointed window': stainedGlassPointedWindow,
  'Stained glass, traceried window': stainedGlassTraceriedWindow,
  'Stained glass, rose window': stainedGlassRoseWindow,
  'Banner cloth': bannerCloth,
  'Landscape picture': landscapePicture,
  'Portrait picture': portraitPicture,
};

const ALL: Record<string, (seed: number) => Surface> = {
  ...Object.fromEntries(TILING.map((name) => [name, (seed: number) => tilingSurface(name, seed)])),
  ...PICTURES,
};

/** Every pixel a viewer can see: colour, normals and glow. */
const pixelsOf = (surface: Surface) => [surface.colour, normalMap(surface), surface.glow ?? new Uint8ClampedArray()];
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((value, i) => value === b[i]);

describe('materials', () => {
  it('are the ones this test knows', () => {
    expect([...MATERIAL_NAMES].sort()).toEqual([...TILING].sort());
  });

  describe.each(Object.entries(ALL))('%s', (_, make) => {
    let made: Surface;
    beforeAll(() => { made = make(7); });

    it('gives the same pixels for the same seed', () => {
      const [first, second] = [made, make(7)].map(pixelsOf);
      first.forEach((map, i) => expect(same(map, second[i])).toBe(true));
    });

    it('gives others for another', () => {
      const [first, other] = [made, make(8)].map(pixelsOf);
      expect(same(first[0], other[0])).toBe(false);
      expect(same(first[1], other[1])).toBe(false);
    });

    it('is no more than 512 pixels on its shorter side and 768 on its longer', () => {
      const { width, height } = make(1);
      expect(Math.min(width, height)).toBeLessThanOrEqual(512);
      expect(Math.max(width, height)).toBeLessThanOrEqual(768);
    });
  });

  describe.each(TILING)('%s repeats', (name) => {
    it.each([1, 2, 3])('without a seam (seed %i)', (seed) => {
      const surface = tilingSurface(name, seed);
      const { width, height } = surface;
      for (const pixels of [surface.colour, normalMap(surface)]) {
        expect(seam(stepsAcross(pixels, width, height))).toBeLessThan(1.5);
        expect(seam(stepsAcross(turned(pixels, width, height), height, width))).toBeLessThan(1.5);
      }
    });

    it('and the check for a seam sees one when the picture is cut short', () => {
      const surface = tilingSurface(name, 1);
      // An odd fraction, so that the cut never falls on the pattern's own rhythm.
      const cut = Math.round(surface.width * 0.63);
      const across = seam(stepsAcross(surface.colour, cut, surface.height, surface.width));
      const up = seam(stepsAcross(turned(surface.colour, surface.width, surface.height), cut, surface.width, surface.height));
      expect(Math.max(across, up)).toBeGreaterThan(2);
    });
  });

  it('are all made in under 5 seconds [timed]', () => {
    const start = performance.now();
    for (const make of Object.values(ALL)) normalMap(make(3));
    const taken = performance.now() - start;
    console.info(`All ${Object.keys(ALL).length} surfaces made in ${Math.round(taken)} ms`);
    expect(taken).toBeLessThan(5000);
  });
});

describe('a normal map', () => {
  /** A ramp that rises one pixel for each pixel to the right, on a picture that does not repeat. */
  const ramp = (rise: (x: number, y: number) => number): Surface => ({
    width: 3, height: 3, tiles: false, span: 1, roughness: 1, metalness: 0,
    colour: new Uint8ClampedArray(36), relief: Float32Array.from({ length: 9 }, (_, i) => rise(i % 3, Math.floor(i / 3))),
  });
  const middle = (surface: Surface) => [...normalMap(surface).slice(16, 20)];

  it('points straight out of a flat surface', () => {
    expect(middle(ramp(() => 5))).toEqual([128, 128, 255, 255]);
  });

  it('leans left where the surface rises to the right, and down where it rises upwards', () => {
    // At 45 degrees: 127.5 - 127.5 / sqrt(2) = 37.3, and 127.5 + 127.5 / sqrt(2) = 217.7.
    expect(middle(ramp((x) => x))).toEqual([37, 128, 218, 255]);
    expect(middle(ramp((_, y) => y))).toEqual([128, 37, 218, 255]);
  });
});
