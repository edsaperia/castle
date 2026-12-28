// The fast ways to paint and to share out the work give the very same castle as the plain ones.
import type * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { planFor } from '../src/castle/createCastle';
import type { Model } from '../src/castle/furnish';
import { createCastleMaterials } from '../src/castle/castleMaterials';
import { createModelStore } from '../src/castle/furnishingsView';
import { createModelMaker, type PackedModels } from '../src/castle/models';
import { buffersIn } from '../src/castle/packed';
import { PLANT_SHEET } from '../src/castle/plantPictures';
import { CREWS, crewFor, FOR_FURNISHINGS, MATERIAL_SHARES, TASKS } from '../src/castle/tasks';
import { brushwork } from '../src/materials/brushwork';
import { createMaterialLibrary } from '../src/materials/library';
import { noiseField } from '../src/materials/noise';
import { createSurface, normalMap, type Surface } from '../src/materials/surface';
import * as plain from './helpers/plainPainting';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** Some surface with colours and relief all over. */
function someSurface(width: number, height: number, tiles: boolean): Surface {
  const surface = createSurface(width, height, 1, { tiles });
  for (let i = 0; i < width * height; i++) {
    surface.relief[i] = Math.sin(i * 0.37) * 3;
    for (let c = 0; c < 3; c++) surface.colour[i * 4 + c] = (i * (c + 3) * 7) % 256;
  }
  return surface;
}

describe('fast painting', () => {
  it.each([[64, 64, [4, 4], 4], [90, 37, [7, 3], 3], [512, 128, [110, 5], 2], [16, 16, [3, 3], 5]] as const)('gives the plain noise: %i by %i', (width, height, cells, octaves) => {
    expect(noiseField(width, height, 5, { cells, octaves })).toEqual(plain.noiseField(width, height, 5, { cells, octaves }));
  });

  // 100 by 70 is no whole number of strokes, so its cells differ in size.
  it.each([[100, 70, true, false], [100, 70, false, false], [128, 128, true, true], [40, 40, false, true]] as const)('gives the plain strokes: %i by %i, tiles %s, upright %s', (width, height, tiles, upright) => {
    const look = { stroke: 11, strength: 0.6, broken: 0.5, upright };
    const regions = Int32Array.from({ length: width * height }, (_, i) => Math.floor((i % width) / 17));
    for (const own of [undefined, regions]) {
      const [fast, slow] = [someSurface(width, height, tiles), someSurface(width, height, tiles)];
      const sources: number[][] = [];
      brushwork(fast, 3, look, own, ({ first, second, share }) => { sources.push([...share.keys()].flatMap((i) => [first(i), second(i), share[i]])); });
      plain.brushwork(slow, 3, look, own, ({ first, second, share }) => { sources.push([...share.keys()].flatMap((i) => [first(i), second(i), share[i]])); });
      expect(fast.colour).toEqual(slow.colour);
      expect(fast.colour).not.toEqual(someSurface(width, height, tiles).colour);
      expect(sources[0]).toEqual(sources[1]);
    }
  });

  it.each([true, false])('gives the plain normals: tiles %s', (tiles) => {
    const surface = someSurface(50, 30, tiles);
    expect(normalMap(surface)).toEqual(plain.normalMap(surface));
  });
});

describe('work shared out between threads', () => {
  it('paints every material of the castle once', () => {
    expect(MATERIAL_SHARES.flat().sort()).toEqual(['Ashlar wall', 'Box hedge', 'Carved stone', 'Chequered tile floor', 'Copper', 'Flagstone floor', 'Gilding', 'Gravel', 'Meadow grass', 'Plank floor', 'Roof slates', 'Rough timber', 'Tapestry', 'Wrought iron']);
    // The first crew of furnishers is not lent its pictures.
    for (const name of FOR_FURNISHINGS) expect(MATERIAL_SHARES[0]).toContain(name);
  });

  it('gives each kind of furnishing to one crew', () => {
    const of = (kind: Model['kind']) => crewFor({ kind, width: 1, length: 1, version: 0 });
    expect(['Tapestry', 'Banner', 'Portrait painting', 'Large rug', 'Door leaf', 'Portcullis'].map((kind) => of(kind as Model['kind']))).toEqual([1, 2, 2, 0, 0, 0]);
    expect(CREWS).toHaveLength(3);
  });

  it('keeps apart the pictures of two threads that have the same name', () => {
    const store = createModelStore(createCastleMaterials(createMaterialLibrary(1), new Uint8Array(PLANT_SHEET.width * PLANT_SHEET.height * 4)));
    const made = (shade: number): PackedModels => ({
      models: [{ pieces: [{ material: 'Cloth 0', geometry: { attributes: [{ name: 'position', numbers: new Float32Array(9), size: 3, isShare: false }], index: null }, isSmall: false }], flames: [] }],
      pictures: new Map([['Cloth 0', { width: 1, height: 1, pixels: Uint8Array.of(shade, shade, shade, 255), facing: null, wraps: [false, false], isTwoSided: false }]]),
    });
    const models = (['Tapestry', 'Banner'] as const).map((kind): Model => ({ kind, width: 1, length: 1, version: 0 }));
    models.forEach((model, crew) => store.add([model], made(10 + crew), String(crew)));
    const shades = models.map((model) => ((store.get(model).always[0].material as THREE.MeshLambertMaterial).map!.image as { data: Uint8Array }).data[0]);
    expect(shades).toEqual([10, 11]);
  });

  describe('for the land of one castle', () => {
    const recipe = { ...USUAL_RECIPE, floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 1 };
    type Laid = ReturnType<typeof TASKS.land>;
    let plan: ReturnType<typeof planFor>['plan'];
    let [plainly, ahead, afterAnother]: Laid[] = [];
    // Laying it takes a second or two, so each has a set-up of its own. They run in this order: the first has to find
    // no land grown yet.
    beforeAll(() => {
      ({ plan } = planFor(recipe, 4));
      plainly = TASKS.land({ recipe, plan });
    });
    beforeAll(() => {
      TASKS.terrain({ recipe, seed: 4 });
      ahead = TASKS.land({ recipe, plan });
    });
    beforeAll(() => {
      TASKS.terrain({ recipe, seed: 5 });
      afterAnother = TASKS.land({ recipe, plan });
    });

    it('lays the same land whether or not it was grown ahead, and even if another was', () => {
      // By their bytes: comparing half a million numbers one by one is slow.
      const bytes = (laid: Laid) => [...buffersIn(laid)].map((buffer) => Buffer.from(buffer));
      expect(bytes(plainly).length).toBeGreaterThan(20);
      for (const laid of [ahead, afterAnother]) {
        expect(laid.toPlan).toEqual(plainly.toPlan);
        expect(bytes(laid).map((one, i) => one.equals(bytes(plainly)[i]))).toEqual(bytes(plainly).map(() => true));
      }
    });
  });

  it('makes the same pieces with pictures that are lent as with its own', () => {
    const models: Model[] = [{ kind: 'Trestle table', width: 0.4, length: 0.6, version: 0 }, { kind: 'High-backed chair', width: 0.3, length: 0.3, version: 0 }];
    const pictures = TASKS.materials({ names: FOR_FURNISHINGS });
    expect([...pictures.keys()]).toEqual([...FOR_FURNISHINGS]);
    TASKS.lend(structuredClone(pictures));
    expect(TASKS.furnishings(models)).toEqual(createModelMaker(createMaterialLibrary(1))(models));
  });
});
