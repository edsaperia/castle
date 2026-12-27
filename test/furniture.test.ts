import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { designsOf, footOf, FURNITURE_KINDS, hasCandles, hasFire, sizesOf, type FurnitureFit, type FurnitureKind } from '../src/furnitureFitting';
import { FURNITURE_STUFFS, furnitureBox, furnitureSheet } from '../src/materials/furniture';
import { createMaterialLibrary } from '../src/materials/library';
import { furniture } from '../src/props/furniture';
import { FINE_WORK } from '../src/props/sheetWork';

const library = createMaterialLibrary(5);
interface Made { name: string; kind: FurnitureKind; design: string; fit: FurnitureFit; piece: THREE.Group; shapes: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] }

describe('furniture', () => {
  let made: Made[];
  // The first of them paints the sheet that all of them show.
  beforeAll(() => {
    made = FURNITURE_KINDS.flatMap((kind) => designsOf(kind).flatMap((design) => sizesOf(kind, design).map((fit): Made => {
      const piece = furniture(library, kind, fit, { design })!;
      return { name: `${kind}, ${design}, ${fit.width}`, kind, design, fit, piece, shapes: piece.children.filter((child) => child instanceof THREE.Mesh) as Made['shapes'] };
    })));
  }, 20_000);

  it('is as large as its fit says, its back to the wall and its feet on the floor, or as far over it as it hangs', () => {
    for (const { name, kind, fit: { width, depth, height }, shapes } of made) {
      const box = new THREE.Box3();
      for (const { geometry } of shapes) box.union(new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute));
      // Within a centimetre each way, and two across a tub or a table's seats.
      for (const [is, asked, by] of [[box.min.x, -width / 2, 0.02], [box.max.x, width / 2, 0.02], [box.min.y, footOf(kind), footOf(kind) ? 0.03 : 0.006], [box.max.y, height, 0.01], [box.min.z, 0, 0.01], [box.max.z, depth, 0.01]] as const) {
        expect(Math.abs(is - asked), `${name}: ${is} for ${asked}`).toBeLessThanOrEqual(by);
      }
      expect(box.min.z, name).toBeGreaterThan(-0.001);
    }
  });

  it('is one draw, and one more of fine work for close by, all of one picture', () => {
    const materials = new Set(made.flatMap(({ shapes }) => shapes.map(({ material }) => material)));
    expect(materials.size).toBe(1);
    for (const { name, piece, shapes } of made) {
      expect(shapes.length, name).toBeLessThanOrEqual(2);
      expect(shapes[0].name).toBe(piece.name);
      if (shapes[1]) expect(shapes[1].name).toBe(FINE_WORK);
      expect(shapes.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0), name).toBeLessThan(2300);
    }
  });

  it('shows no more than one patch of the sheet on any face', () => {
    const boxes = FURNITURE_STUFFS.map(furnitureBox);
    for (const { name, shapes } of made) {
      for (const { geometry } of shapes) {
        const uv = geometry.getAttribute('uv');
        let wrong = 0;
        for (let i = 0; i < uv.count; i += 3) {
          if (!boxes.some(([left, bottom, width, height]) => [0, 1, 2].every((k) => uv.getX(i + k) > left - 1e-5 && uv.getX(i + k) < left + width + 1e-5 && uv.getY(i + k) > bottom - 1e-5 && uv.getY(i + k) < bottom + height + 1e-5))) wrong++;
        }
        expect(wrong, name).toBe(0);
      }
    }
  });

  it('burns candles where its fit says, with one lamp for them all unless the room is lit', () => {
    for (const { name, kind, design, fit, piece } of made) {
      const flames = piece.children.filter((child) => child.name === 'Flame');
      expect(flames.length > 0, name).toBe(hasCandles(kind, design) || hasFire(kind));
      expect(piece.children.filter((child) => child instanceof THREE.PointLight), name).toHaveLength(flames.length ? 1 : 0);
      if (flames.length) expect(furniture(library, kind, fit, { design, isLamp: false })!.children.some((child) => child instanceof THREE.PointLight)).toBe(false);
    }
  });

  it('is nothing in a space too small for it', () => {
    for (const kind of FURNITURE_KINDS) expect(furniture(library, kind, { width: 0.2, depth: 2, height: 2 })).toBeUndefined();
  });

  it('has every man of a game of chess on a square of its own', () => {
    for (const design of designsOf('Chess table')) {
      const { geometry } = made.find((one) => one.kind === 'Chess table' && one.design === design)!.shapes[0];
      const [ivory, ebony] = (['ivory', 'ebony'] as const).map(furnitureBox);
      const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
      // Each man is a turned shape of one stuff: the corners of its foot are all round its square's middle.
      const men = new Set<string>();
      const square = (0.46 * 0.88 * 0.955) / 8 / 2;
      for (let i = 0; i < position.count; i++) {
        const isOf = ([left, bottom, width, height]: readonly number[]) => uv.getX(i) >= left - 1e-6 && uv.getX(i) <= left + width + 1e-6 && uv.getY(i) >= bottom - 1e-6 && uv.getY(i) <= bottom + height + 1e-6;
        const y = position.getY(i) * 2;
        if (y < 0.735 || y > 0.736 || !(isOf(ivory) || isOf(ebony))) continue;
        const [column, row] = [position.getX(i) / square + 3.5, (position.getZ(i) - 0.175) / square + 3.5];
        expect(Math.hypot(column - Math.round(column), row - Math.round(row))).toBeLessThan(0.45);
        men.add(`${Math.round(column)},${Math.round(row)}`);
      }
      expect(men.size, design).toBe(32);
    }
  });
});

describe('the sheet of furniture', () => {
  it('has a place for every stuff, none over another', () => {
    const boxes = FURNITURE_STUFFS.map(furnitureBox);
    boxes.forEach(([left, bottom, width, height], i) => {
      expect(Math.min(left, bottom, width, height)).toBeGreaterThan(0);
      expect(Math.max(left + width, bottom + height)).toBeLessThan(1);
      for (const [l, b, w, h] of boxes.slice(i + 1)) expect(left + width <= l || l + w <= left || bottom + height <= b || b + h <= bottom).toBe(true);
    });
  });

  it('is the same for the same seed, and paints each stuff in its own colours', () => {
    const plain = { width: 256, height: 256, pixels: new Uint8Array(256 * 256 * 4).fill(130) };
    const from = { oak: plain, stone: plain, iron: plain, gilding: plain };
    const [one, again] = [furnitureSheet(3, from), furnitureSheet(3, from)];
    expect(again.colour).toEqual(one.colour);
    const mean = (stuff: (typeof FURNITURE_STUFFS)[number]) => {
      const [left, bottom, width, height] = furnitureBox(stuff);
      const sum = [0, 0, 0];
      let count = 0;
      for (let y = Math.ceil(bottom * one.height); y < (bottom + height) * one.height; y++) for (let x = Math.ceil(left * one.width); x < (left + width) * one.width; x++, count++) for (let k = 0; k < 3; k++) sum[k] += one.colour[(y * one.width + x) * 4 + k];
      return sum.map((value) => value / count);
    };
    const [red, blue, green] = (['red velvet', 'blue velvet', 'green velvet'] as const).map(mean);
    expect(red[0]).toBeGreaterThan(red[2] + 40);
    expect(blue[2]).toBeGreaterThan(blue[0] + 20);
    expect(green[1]).toBeGreaterThan(green[2] + 10);
    expect(Math.min(...mean('linen'))).toBeGreaterThan(150);
  });
});
