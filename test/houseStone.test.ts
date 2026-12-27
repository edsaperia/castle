import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { dentilRelief } from '../src/materials/dentils';
import { HOUSE_STONE, stoneOf, USUAL_STONE, type HouseStone } from '../src/materials/houseStone';
import { surfacePicture, tilingSurface, type MaterialName, type SurfacePicture } from '../src/materials/library';
import type { Colour } from '../src/materials/surface';
import { seam, stepsAcross, turned } from './helpers/seams';

/** What a castle is built of. The rest is the same for all. */
const BUILT_OF: readonly MaterialName[] = ['Ashlar wall', 'Carved stone', 'Flagstone floor', 'Chequered tile floor', 'Plank floor', 'Roof slates'];
const print = (...parts: readonly ArrayBufferView[]) => {
  const hash = createHash('sha256');
  for (const { buffer, byteOffset, byteLength } of parts) hash.update(new Uint8Array(buffer, byteOffset, byteLength));
  return hash.digest('hex').slice(0, 16);
};
/** The average colour of a picture, and how light it is. */
const averageOf = ({ colour }: Pick<SurfacePicture, 'colour'>): Colour => {
  const sum = [0, 0, 0];
  for (let i = 0; i < colour.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += colour[i + c] / (colour.length / 4);
  return sum as unknown as Colour;
};
const lightOf = ([r, g, b]: Colour) => 0.3 * r + 0.6 * g + 0.1 * b;
const apart = (a: Colour, b: Colour) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('a castle that is nobody’s', () => {
  // Taken from the pictures as they were before any castle had its own.
  it.each([
    ['Ashlar wall', '9eb8e7a586f4dffd'], ['Carved stone', '0813c637987562bd'], ['Flagstone floor', 'd6c1681360d911df'],
    ['Chequered tile floor', 'a9bde49bd1ab64fd'], ['Plank floor', 'b2af3191e8f33414'], ['Roof slates', '4c1ab82ef77be487'],
  ] as [MaterialName, string][])('has the same %s as ever, to the byte', (name, was) => {
    const { colour, facing, tones } = surfacePicture(tilingSurface(name, 1, stoneOf('none')));
    expect(print(colour, facing, tones!.patterns)).toBe(was);
  });
  it('has the same dentils far off', () => expect(print(dentilRelief(1).colour)).toBe('fc86c325324c8d8a'));
  it('is what a house without a stone of its own has', () => { for (const house of [undefined, 'none', 'nod', 'fleece']) expect(stoneOf(house)).toBe(USUAL_STONE); });
});

describe.each(CASTLES.map(({ name, recipe }) => [name, stoneOf(recipe.house)] as [string, HouseStone]))('%s', (_, stone) => {
  const pictures = new Map<MaterialName, SurfacePicture>();
  beforeAll(() => { for (const name of BUILT_OF) pictures.set(name, surfacePicture(tilingSurface(name, 1, stone))); });

  it('has stone, floors and roofs of its own, as large as the usual ones and covering as much', () => {
    expect(stone).not.toBe(USUAL_STONE);
    for (const name of BUILT_OF) {
      const [own, usual] = [pictures.get(name)!, tilingSurface(name, 1)];
      expect([own.width, own.height, own.span, own.tones!.size]).toEqual([usual.width, usual.height, usual.span, usual.tones!.size]);
      expect(print(own.colour), name).not.toBe(print(usual.colour));
    }
  });

  it.each(BUILT_OF)('has no seam where its %s repeats', (name) => {
    const { colour, width, height } = pictures.get(name)!;
    expect(seam(stepsAcross(colour, width, height))).toBeLessThan(1.5);
    expect(seam(stepsAcross(turned(colour, width, height), height, width))).toBeLessThan(1.5);
  });

  it('is still a pale castle, whose carved stone goes with its walls', () => {
    const [ashlar, carved] = [averageOf(pictures.get('Ashlar wall')!), averageOf(pictures.get('Carved stone')!)];
    expect(lightOf(ashlar)).toBeGreaterThan(150);
    expect(apart(ashlar, carved)).toBeLessThan(26);
  });
});

describe('the seven castles', () => {
  it('can be told apart by their walls, and by their roofs', () => {
    const kinds = CASTLES.map(({ recipe }) => stoneOf(recipe.house));
    for (const name of ['Ashlar wall', 'Roof slates'] as const) {
      const colours = kinds.map((stone) => averageOf(tilingSurface(name, 1, stone)));
      colours.forEach((one, i) => colours.slice(i + 1).forEach((other) => expect(apart(one, other)).toBeGreaterThan(8)));
    }
    // By the size of their stones too: no two have as many to a wall.
    expect(new Set(kinds.map(({ ashlar: { across, courses } }) => `${across} ${courses}`)).size).toBe(7);
  });

  it('grow finer to the last, whose stones are the largest and the darkest', () => {
    const { swank, ...others } = HOUSE_STONE;
    const light = ({ ashlar: { stones } }: HouseStone) => stones.reduce((sum, stone) => sum + lightOf(stone) / stones.length, 0);
    for (const other of Object.values(others)) {
      expect(light(other)).toBeGreaterThan(light(swank!) + 15);
      expect(other.ashlar.across * other.ashlar.courses).toBeGreaterThan(swank!.ashlar.across * swank!.ashlar.courses);
    }
  });
});
