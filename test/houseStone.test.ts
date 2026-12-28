import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { dentilRelief } from '../src/materials/dentils';
import { HOUSE_STONE, stoneOf, USUAL_STONE, type HouseStone } from '../src/materials/houseStone';
import { BUILT_OF, createMaterialLibrary, surfacePicture, tilingSurface, type MaterialName, type SurfacePicture } from '../src/materials/library';
import type { Colour } from '../src/materials/surface';
import { varietyOf } from '../src/materials/variedMaterial';
import { seam, stepsAcross, turned } from './helpers/seams';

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

/** The pictures of each castle's stone, painted once for all the tests here: painting is what takes the time. */
const painted = new Map<HouseStone, Map<MaterialName, SurfacePicture>>();
const pictureOf = (stone: HouseStone, name: MaterialName) => painted.get(stone)?.get(name) ?? surfacePicture(tilingSurface(name, 1, stone));

describe.each(CASTLES.map(({ name, recipe }) => [name, stoneOf(recipe.house)] as [string, HouseStone]))('%s', (_, stone) => {
  const pictures = new Map<MaterialName, SurfacePicture>();
  beforeAll(() => { for (const name of BUILT_OF) pictures.set(name, surfacePicture(tilingSurface(name, 1, stone))); painted.set(stone, pictures); });

  it('has stone, floors and roofs of its own, as large as the usual ones and covering as much', () => {
    expect(stone).not.toBe(USUAL_STONE);
    for (const name of BUILT_OF) {
      const [own, usual] = [pictures.get(name)!, tilingSurface(name, 1)];
      expect([own.width, own.height, own.span, own.tones!.size]).toEqual([usual.width, usual.height, usual.span, usual.tones!.size]);
      expect(print(own.colour), name).not.toBe(print(usual.colour));
    }
  });

  it.each([...BUILT_OF])('has no seam where its %s repeats', (name) => {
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
      const colours = kinds.map((stone) => averageOf(pictureOf(stone, name)));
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

describe('a castle of another house on the same page', () => {
  const picturesOf = (house: string) => new Map<MaterialName, SurfacePicture>(BUILT_OF.map((name) => [name, surfacePicture(tilingSurface(name, 1, stoneOf(house)))]));
  let [usual, first, next] = [] as unknown as [ReturnType<typeof picturesOf>, ReturnType<typeof picturesOf>, ReturnType<typeof picturesOf>];
  beforeAll(() => { [usual, first, next] = ['none', 'swank', 'crumb'].map(picturesOf); });
  const nothing = () => new Uint8Array(4);

  /** All that a material's own shader is given of its stone. */
  const shownBy = (material: THREE.Material) => {
    const { map, normalMap } = material as THREE.MeshLambertMaterial;
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader as never, undefined as never);
    const { toneMap, toneLightness, toneHue } = shader.uniforms;
    const bytes = (texture: unknown) => print((texture as THREE.DataTexture).image.data as Uint8Array);
    return [bytes(map), bytes(normalMap), bytes(toneMap.value), (toneLightness.value as THREE.Vector3).toArray(), (toneHue.value as THREE.Vector3).toArray(), map!.repeat.x];
  };

  it('has its own stone, in the same pictures, and then the usual one again', () => {
    const copyOf = (pictures: ReturnType<typeof picturesOf>) => createMaterialLibrary(1, structuredClone(pictures));
    const library = copyOf(first);
    const materials = createCastleMaterials(library, nothing(), nothing(), nothing());
    // Some are asked for only later, as when the last castle had no boarded floor.
    const early = BUILT_OF.filter((name) => name !== 'Plank floor');
    for (const name of early) materials.get(name);
    for (const pictures of [next, usual]) {
      const fresh = createCastleMaterials(copyOf(pictures), nothing(), nothing(), nothing());
      const before = early.map((name) => materials.get(name) as THREE.MeshLambertMaterial).map(({ map, normalMap }) => ({ map, image: map!.image, versions: [map!.version, normalMap!.version, map!.source.version] }));
      materials.rebuild(structuredClone(pictures));
      early.forEach((name, i) => {
        const { map, normalMap } = materials.get(name) as THREE.MeshLambertMaterial;
        // No more pictures than before, and the graphics chip is told of every one of them.
        expect(map).toBe(before[i].map);
        expect(map!.image).toBe(before[i].image);
        [map!.version, normalMap!.version, map!.source.version].forEach((version, k) => expect(version, name).toBeGreaterThan(before[i].versions[k]));
      });
      for (const name of BUILT_OF) {
        expect(shownBy(materials.get(name)), name).toEqual(shownBy(fresh.get(name)));
        expect(varietyOf(materials.get(name)).tones).toBe(varietyOf(library.get(name)).tones);
      }
    }
  });
  it('refuses a picture of another size', () => {
    const picture = first.get('Ashlar wall')!;
    expect(() => createMaterialLibrary(1, new Map([['Ashlar wall', picture]])).repaint('Ashlar wall', { ...picture, span: picture.span * 2 })).toThrow('as large');
  });
});
