import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { housesOf } from '../src/materials/flags';
import { createMaterialLibrary } from '../src/materials/library';
import { paintingPicture } from '../src/materials/paintings';
import { choiceKey, collectionOf, COLLECTION, fitAltarpiece, PAINTING_SUBJECTS, paintingPixels, sizeOf, UPRIGHT, type PaintingChoice } from '../src/paintingFitting';
import { painting } from '../src/props/furnishings';
import { altarpiece } from '../src/props/altarpiece';
import { propBounds } from '../src/props/parts';
import type { Surface } from '../src/materials/surface';
import { USUAL_RECIPE } from './helpers/usualRecipe';
import { expectWithin } from './helpers/pace';

const choice = (subject: PaintingChoice['subject'], seed: number): PaintingChoice => ({ subject, seed, frame: 'Gilt', size: 'Canvas', house: { seed: 5, house: 0 } });
const picture = (one: PaintingChoice, long = 96) => paintingPicture(one, UPRIGHT.has(one.subject) ? 0.78 : 1.35, long);

/** How far apart two pictures of one size are: the mean difference of their pixels' colours, 0 to 255. */
function apart(a: Surface, b: Surface): number {
  let sum = 0;
  for (let i = 0; i < a.colour.length; i += 4) for (let c = 0; c < 3; c++) sum += Math.abs(a.colour[i + c] - b.colour[i + c]);
  return sum / (a.colour.length / 4) / 3;
}

describe('a painting', () => {
  it('is the same picture again for the same choice', () => {
    for (const subject of PAINTING_SUBJECTS) {
      const [once, again] = [picture(choice(subject, 3)), picture(choice(subject, 3))];
      expect(apart(once, again), subject).toBe(0);
    }
  });

  it('is another picture for another seed, of every subject', () => {
    // Two seeds' pictures of one subject differ by more than the brushwork alone: with the scene's seed held still and only
    // the strokes' changing, this check fails.
    for (const subject of PAINTING_SUBJECTS) {
      const pictures = [11, 12, 13, 14].map((seed) => picture(choice(subject, seed)));
      for (let a = 0; a < pictures.length; a++) for (let b = a + 1; b < pictures.length; b++) expect(apart(pictures[a], pictures[b]), `${subject} ${a} ${b}`).toBeGreaterThan(10);
    }
  });

  it('of a house wears its colours', () => {
    // The robe is the house's field: the bottom middle of the picture, below the face, is mostly that colour.
    for (const seed of [1, 2, 3]) {
      const [house] = housesOf(seed);
      const surface = paintingPicture({ subject: 'Portrait', seed: 40 + seed, frame: 'Gilt', size: 'Canvas', house: { seed, house: 0 } }, 0.78, 160);
      const near = [0, 0];
      for (let y = 4; y < surface.height * 0.2; y++) {
        for (let x = Math.round(surface.width * 0.35); x < surface.width * 0.65; x++) {
          const i = (y * surface.width + x) * 4;
          // Under varnish and in shade the field is darker and yellower, so its hue is what is compared.
          const [r, g, b] = [surface.colour[i], surface.colour[i + 1], surface.colour[i + 2]];
          const [fr, fg, fb] = house.field;
          const hueOff = Math.abs(r / (r + g + b + 1) - fr / (fr + fg + fb)) + Math.abs(b / (r + g + b + 1) - fb / (fr + fg + fb));
          near[hueOff < 0.12 ? 0 : 1]++;
        }
      }
      expect(near[0] / (near[0] + near[1]), `seed ${seed}`).toBeGreaterThan(0.5);
    }
  });

  it('comes in its frame, gilt, dark wood or carved, with a picture as large as its size wants', () => {
    const library = createMaterialLibrary(1);
    const triangles = (group: THREE.Group) => group.children.reduce((sum, mesh) => sum + (mesh as THREE.Mesh).geometry.getAttribute('position').count / 3, 0);
    const [gilt, wood, carved] = (['Gilt', 'Dark wood', 'Carved'] as const).map((frame) => painting(library, { width: 0.65, height: 0.5, choice: { ...choice('Landscape', 2), frame } }));
    const materials = (group: THREE.Group) => group.children.map((mesh) => ((mesh as THREE.Mesh).material as THREE.Material).name);
    expect(materials(gilt)).toContain('Gilding');
    expect(materials(wood)).toContain('Dark wood');
    expect(materials(wood)).not.toContain('Gilding');
    expect(triangles(carved)).toBeGreaterThan(triangles(gilt) * 4);
    // A painting 0.65 wide and 0.5 high has a gilt border of 0.06, so its picture is 0.53 wide: 0.53 × 480 = 254 pixels.
    const canvas = gilt.children.find((mesh) => ((mesh as THREE.Mesh).material as THREE.Material).name !== 'Gilding') as THREE.Mesh;
    const { map } = canvas.material as THREE.MeshStandardMaterial;
    expect((map!.image as { width: number }).width).toBe(254);
    expect(paintingPixels(0.53)).toBe(254);
  });
});

describe("a castle's paintings", () => {
  it('are its own set, the same again for its seed, with no two alike', () => {
    for (const seed of [1, 2, 3, 4]) {
      const works = collectionOf(seed);
      expect(collectionOf(seed)).toEqual(works);
      expect(works.length).toBe(COLLECTION.portraits + COLLECTION.others);
      expect(new Set(works.map(choiceKey)).size).toBe(works.length);
      // Its house's portraits first, then at least five subjects.
      expect(works.slice(0, COLLECTION.portraits).every(({ subject, house }) => subject === 'Portrait' && house?.seed === seed)).toBe(true);
      expect(new Set(works.map(({ subject }) => subject)).size).toBeGreaterThanOrEqual(5);
      expect(new Set(works.map(({ size }) => size))).toEqual(new Set(['Small panel', 'Canvas', 'Great canvas']));
    }
    // Another castle has another set, though it may share a few of the pictures that carry no house.
    expect(collectionOf(2).map(choiceKey)).not.toEqual(collectionOf(1).map(choiceKey));
  });

  const castles = [firstPlan(DEMO_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7)].map(dressCastle);

  it('never hang the same picture twice in one room', () => {
    for (const { furnishings: { models, pieces }, plan } of castles) {
      const hung = pieces.filter(({ model }) => models[model].painting);
      expect(hung.length, `seed ${plan.seed}`).toBeGreaterThan(20);
      const byRoom = new Map<string, string[]>();
      for (const { room, model } of hung) byRoom.set(room, [...(byRoom.get(room) ?? []), choiceKey(models[model].painting!)]);
      for (const [room, keys] of byRoom) expect(new Set(keys).size, `seed ${plan.seed} room ${room}`).toBe(keys.length);
      // And they are the castle's own, each at its own size.
      const own = new Set(collectionOf(plan.seed).map(choiceKey));
      for (const { model } of hung) {
        const { painting: work, width, length } = models[model];
        expect(own.has(choiceKey(work!))).toBe(true);
        expect([width, length]).toEqual([sizeOf(work!).width, sizeOf(work!).height]);
      }
    }
  });

  it('show the house in its great hall, and great canvases only in large rooms', () => {
    for (const { furnishings: { models, pieces }, plan } of castles) {
      const hall = plan.rooms.find(({ kind }) => kind === 'greatHall');
      const family = pieces.filter(({ model }) => models[model].painting?.house && models[model].painting!.subject === 'Portrait');
      if (hall) expect(family.some(({ room }) => room === hall.id), `seed ${plan.seed}`).toBe(true);
      for (const { model, room } of pieces) {
        if (models[model].painting?.size !== 'Great canvas') continue;
        // Halls, galleries, solars and the top room are all of these kinds; a corridor, a bridge or a wall-walk is none.
        expect(['greatHall', 'destinationRoom', 'chamber', 'towerRoom', 'topRoom'], `seed ${plan.seed}`).toContain(plan.rooms.find(({ id }) => id === room)!.kind);
      }
    }
  });

  it('are all painted at their sizes in under 1.5 seconds [timed]', () => {
    // One castle's set, as a thread paints it: twelve pictures.
    expectWithin('a castle’s twelve paintings', 1500, () => {
      for (const work of collectionOf(1)) {
        const { width, height } = sizeOf(work);
        paintingPicture(work, width / height, paintingPixels(Math.max(width, height) * 0.8));
      }
    });
  });
});

describe('an altarpiece', () => {
  it('is the largest of three panels that fits, the middle twice as wide as each wing', () => {
    // 2.4 by 2: a wing is the least of 0.36 (the most), 2.4 / 4.6 = 0.52 and (2 - 0.08) / 2.6 = 0.74, so 0.36; overall
    // 0.36 × 4.6 = 1.656 wide and 0.36 × 2.6 + 0.08 = 1.016 high.
    const big = fitAltarpiece({ width: 2.4, height: 2 })!;
    expect(big.wing).toBeCloseTo(0.36, 6);
    expect(big.width).toBeCloseTo(1.656, 6);
    expect(big.height).toBeCloseTo(1.016, 6);
    // 0.9 by 0.6: a wing is the least of 0.9 / 4.6 = 0.196 and 0.52 / 2.6 = 0.2, so 0.196.
    expect(fitAltarpiece({ width: 0.9, height: 0.6 })!.wing).toBeCloseTo(0.9 / 4.6, 6);
    // 0.5 wide leaves a wing of 0.109, less than the least, 0.12.
    expect(fitAltarpiece({ width: 0.5, height: 2 })).toBeUndefined();
  });

  it('has a picture in each panel, the middle twice as wide, the same again for its seed, its wings turned to the room', () => {
    const library = createMaterialLibrary(1);
    const pictures = (group: THREE.Group) => group.children
      .filter((mesh) => ((mesh as THREE.Mesh).material as THREE.Material).name !== 'Gilding')
      .map((mesh) => ((mesh as THREE.Mesh).material as THREE.MeshStandardMaterial).map!.image as { width: number; height: number; data: Uint8Array });
    const once = altarpiece(library, { width: 2.4, height: 2 }, { seed: 4 })!;
    const found = pictures(once);
    expect(found.length).toBe(3);
    const widths = found.map(({ width }) => width).sort((a, b) => a - b);
    expect(Math.abs(widths[2] - widths[0] * 2)).toBeLessThanOrEqual(1);
    const again = pictures(altarpiece(library, { width: 2.4, height: 2 }, { seed: 4 })!);
    expect(again.map(({ data }) => Array.from(data.subarray(0, 4000)))).toEqual(found.map(({ data }) => Array.from(data.subarray(0, 4000))));
    // Turned on their hinges, the wings' outer edges stand further from the wall than the middle panel does.
    const flat = propBounds(altarpiece(library, { width: 2.4, height: 2 }, { seed: 4, open: 0 })!);
    expect(propBounds(once).max.z).toBeGreaterThan(flat.max.z + 0.05);
    expect(propBounds(once).min.z).toBeGreaterThanOrEqual(-1e-6);
    expect(altarpiece(library, { width: 0.5, height: 2 })).toBeUndefined();
  });
});
