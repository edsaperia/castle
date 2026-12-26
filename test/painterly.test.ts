// The painterly style (src/style.ts, docs/STYLE.md): the switch, and what it paints.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { brushwork } from '../src/materials/brushwork';
import { stainedGlassPointedWindow } from '../src/materials/glass';
import { bannerCloth } from '../src/materials/heraldry';
import { MATERIAL_NAMES, tilingSurface } from '../src/materials/library';
import { normalMap, createSurface, type Surface } from '../src/materials/surface';
import { addressWithoutStyle, chooseStyle, DEFAULT_STYLE, keepStyle, paintStyle, setPaintStyle, STYLE_KEPT, type Keeper } from '../src/style';
import { seam, stepsAcross, turned } from './helpers/seams';

/** A device's storage, as plain as can be. */
function storage(kept: Record<string, string> = {}): Keeper & { kept: Record<string, string> } {
  return { kept, getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } };
}

describe('the choice of style', () => {
  it('is as before until Ed chooses otherwise', () => {
    expect(DEFAULT_STYLE).toBe('before');
    expect(chooseStyle('', storage())).toBe('before');
    expect(chooseStyle('', undefined)).toBe('before');
  });

  it('is what the address asks for, over what the device keeps', () => {
    expect(chooseStyle('?seed=12&style=painterly', storage())).toBe('painterly');
    expect(chooseStyle('?style=before', storage({ [STYLE_KEPT]: 'painterly' }))).toBe('before');
  });

  it('is remembered on the device', () => {
    const device = storage();
    keepStyle('painterly', device);
    expect(device.kept).toEqual({ 'castle style': 'painterly' });
    expect(chooseStyle('?seed=3', device)).toBe('painterly');
    keepStyle('before', device);
    expect(chooseStyle('?seed=3', device)).toBe('before');
  });

  it('ignores a style it does not know, in the address or on the device', () => {
    expect(chooseStyle('?style=cubist', storage({ [STYLE_KEPT]: 'painterly' }))).toBe('painterly');
    expect(chooseStyle('', storage({ [STYLE_KEPT]: 'cubist' }))).toBe('before');
  });

  it('is as before where the device will not say, and a choice it will not keep is no error', () => {
    const refuses: Keeper = { getItem: () => { throw new Error('No storage here.'); }, setItem: () => { throw new Error('No storage here.'); } };
    expect(chooseStyle('', refuses)).toBe('before');
    expect(() => keepStyle('painterly', refuses)).not.toThrow();
  });

  it('takes the style out of an address once the device has chosen, and keeps the rest', () => {
    expect(addressWithoutStyle('?seed=12&style=painterly&floors=3')).toBe('?seed=12&floors=3');
    expect(addressWithoutStyle('?style=before')).toBe('');
  });

  it('refuses to paint in a style there is none of', () => {
    expect(() => setPaintStyle('cubist' as never)).toThrow('There is no style called “cubist”.');
  });
});

/** The average of each colour, over the whole picture. */
const average = ({ colour }: Surface) => [0, 1, 2].map((c) => colour.reduce((sum, value, i) => (i % 4 === c ? sum + value : sum), 0) / (colour.length / 4));
/** How much each pixel differs from the next, on average, across the picture and up it, in lightness. */
function steps({ colour, width, height }: Surface): { across: number; up: number } {
  const light = (x: number, y: number) => { const i = (y * width + x) * 4; return 0.3 * colour[i] + 0.6 * colour[i + 1] + 0.1 * colour[i + 2]; };
  let [across, up] = [0, 0];
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      across += Math.abs(light(x + 1, y) - light(x, y));
      up += Math.abs(light(x, y + 1) - light(x, y));
    }
  }
  return { across, up };
}
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((value, i) => value === b[i]);

describe('the painterly style', () => {
  let before: Map<string, Surface>;
  beforeAll(() => {
    setPaintStyle('before');
    before = new Map(['Ashlar wall', 'Plank floor', 'Roof slates'].map((name) => [name, tilingSurface(name as never, 1)]));
    setPaintStyle('painterly');
  });
  afterAll(() => setPaintStyle('before'));

  describe.each(MATERIAL_NAMES)('%s', (name) => {
    it('gives the same pixels for the same seed, and others for another', () => {
      const [first, second, other] = [tilingSurface(name, 7), tilingSurface(name, 7), tilingSurface(name, 8)];
      expect(same(first.colour, second.colour)).toBe(true);
      expect(same(normalMap(first), normalMap(second))).toBe(true);
      expect(same(first.colour, other.colour)).toBe(false);
    });

    it('repeats without a seam', () => {
      const surface = tilingSurface(name, 2);
      const { width, height } = surface;
      for (const pixels of [surface.colour, normalMap(surface)]) {
        expect(seam(stepsAcross(pixels, width, height))).toBeLessThan(1.5);
        expect(seam(stepsAcross(turned(pixels, width, height), height, width))).toBeLessThan(1.5);
      }
    });
  });

  it('paints other pixels than as before', () => {
    expect(same(tilingSurface('Ashlar wall', 1).colour, before.get('Ashlar wall')!.colour)).toBe(false);
  });

  it('keeps the castle white: the stone averages within 3 of 255 of its colour as before, in each of red, green and blue', () => {
    const [painterly, plain] = [average(tilingSurface('Ashlar wall', 1)), average(before.get('Ashlar wall')!)];
    for (let c = 0; c < 3; c++) expect(Math.abs(painterly[c] - plain[c])).toBeLessThan(3);
    // White still: as before it is over 200 in each.
    for (const value of painterly) expect(value).toBeGreaterThan(200);
  });

  it('runs its strokes along a wall’s courses and up a roof’s slope and a board’s grain', () => {
    // Along a stroke the colour changes less than across it.
    const wall = steps(tilingSurface('Ashlar wall', 1));
    expect(wall.across).toBeLessThan(wall.up * 0.8);
    for (const name of ['Roof slates', 'Plank floor'] as const) {
      const upright = steps(tilingSurface(name, 1));
      expect(upright.up).toBeLessThan(upright.across * 0.8);
    }
  });

  it('paints the pictures that are not walls too, as stained glass and banners', () => {
    for (const make of [stainedGlassPointedWindow, bannerCloth]) {
      const painterly = make(4);
      setPaintStyle('before');
      const plain = make(4);
      setPaintStyle('painterly');
      expect(same(painterly.colour, plain.colour)).toBe(false);
      expect(same(painterly.colour, make(4).colour)).toBe(true);
    }
  });

  it('carries no paint from one region into another, as from one pane of glass into the next', () => {
    const surface = createSurface(64, 64, 1);
    for (let i = 0; i < 64 * 64; i++) {
      const isLeft = i % 64 < 32;
      surface.colour.set(isLeft ? [200, 30, 30] : [30, 30, 200], i * 4);
    }
    const regions = Int32Array.from({ length: 64 * 64 }, (_, i) => (i % 64 < 32 ? 0 : 1));
    brushwork(surface, 5, { stroke: 8, strength: 0.6, broken: 0.6 }, regions);
    for (let i = 0; i < 64 * 64; i++) {
      const [red, , blue] = surface.colour.slice(i * 4, i * 4 + 3);
      expect(i % 64 < 32 ? red > blue : blue > red).toBe(true);
    }
  });

  it('is the style this thread paints in until it is told another', () => {
    expect(paintStyle()).toBe('painterly');
  });

  it('makes every material in under 5 seconds, as before [timed]', () => {
    const start = performance.now();
    for (const name of MATERIAL_NAMES) normalMap(tilingSurface(name, 3));
    const taken = performance.now() - start;
    console.info(`All ${MATERIAL_NAMES.length} materials painted painterly in ${Math.round(taken)} ms`);
    expect(taken).toBeLessThan(5000);
  });
});
