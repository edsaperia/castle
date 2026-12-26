// What the furniture is built from: timber, cloth, seats and small things, each showing its part of the one sheet of
// furniture. Everything here is in metres; `finish` brings it to the castle's scale.
import * as THREE from 'three';
import type { FurnitureFit, FurnitureKind } from '../furnitureFitting';
import { furnitureBox, furnitureSheet, type FurnitureStuff } from '../materials/furniture';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { flame, flameLight } from './candles';
import { box } from './parts';
import { shared } from './shared';
import { ball, cover, rod, swatchOf, Work } from './sheetWork';

export type Timber = 'oak' | 'walnut';
export type Dye = 'red' | 'blue' | 'green';
export const dyeOf = (design: string): Dye => (design === 'Blue' ? 'blue' : design === 'Green' ? 'green' : 'red');

export interface FurnitureOptions {
  design?: string;
  timber?: Timber;
  /** Whether its candles bring a lamp of their own. A hall already lit needs none. */
  isLamp?: boolean;
}
/** What every builder of furniture is given, in metres. */
export interface Order { width: number; depth: number; height: number; design: string; timber: Timber }

export function furnitureMaterial(library: MaterialLibrary): THREE.MeshStandardMaterial {
  return shared(library, 'furniture', () => {
    const [oak, stone, iron, gilding] = (['Rough timber', 'Carved stone', 'Wrought iron', 'Gilding'] as const).map((name) => swatchOf(library, name));
    const material = surfaceMaterial(furnitureSheet(library.seed, { oak, stone, iron, gilding }));
    material.name = 'Furniture';
    return material;
  });
}

/** A shape turned on a lathe, by pairs of a distance from its middle and a height. */
export const lathe = (profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides = 10) =>
  new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides).translate(x, y, z);

/** A sheet of some shape: a grid of places, `across` by `up`, each at shares from 0 to 1. Its front is towards +z when x runs right and y up. */
export function surface(across: number, up: number, at: (u: number, v: number) => readonly [number, number, number]): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= up; r++) {
    for (let c = 0; c <= across; c++) {
      position.push(...at(c / across, r / up));
      uv.push(c / across, r / up);
      if (!r || !c) continue;
      const i = r * (across + 1) + c;
      index.push(i, i - 1, i - across - 2, i, i - across - 2, i - across - 1);
    }
  }
  const made = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  made.computeVertexNormals();
  return made;
}

/** The same shape seen from behind. */
function reversed(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const back = geometry.clone();
  const index = [...back.getIndex()!.array];
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  back.setIndex(index);
  back.computeVertexNormals();
  return back;
}

export class Joinery extends Work<FurnitureStuff> {
  readonly flames: THREE.Vector3[] = [];

  constructor() { super(furnitureBox); }

  /** A shape with its own shares of a picture, moved to where the picture is on the sheet. `part` is the share of the picture that it shows. */
  shown(stuff: FurnitureStuff, geometry: THREE.BufferGeometry, part: readonly [number, number] = [1, 1]): THREE.BufferGeometry {
    const [left, bottom, width, height] = furnitureBox(stuff);
    const loose = geometry.index ? geometry.toNonIndexed() : geometry;
    const uv = loose.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, left + uv.getX(i) * part[0] * width, bottom + uv.getY(i) * part[1] * height);
    return loose;
  }

  /** Adds a shape that has its own shares of a picture. */
  cloth(stuff: FurnitureStuff, geometry: THREE.BufferGeometry, isTwoSided = false, part: readonly [number, number] = [1, 1]): this {
    for (const side of isTwoSided ? [geometry, reversed(geometry)] : [geometry]) this.lay(this.shown(stuff, side, part));
    return this;
  }

  /** Four legs under a top, each square and a little in from its corners. */
  legs(stuff: Timber, width: number, depth: number, height: number, z: number, thick = 0.055, inset = 0.03): this {
    for (const x of [-1, 1]) for (const way of [-1, 1]) this.solid(stuff, box(thick, height, thick, x * (width / 2 - thick / 2 - inset), height / 2, z + way * (depth / 2 - thick / 2 - inset)));
    return this;
  }

  /** A pillow lying level, its middle at a place. */
  pillow(x: number, y: number, z: number, width: number, depth: number, stuff: FurnitureStuff = 'linen', turn = 0): this {
    return this.lay(cover(new THREE.SphereGeometry(0.5, 10, 6).scale(width, 0.15, depth).rotateX(turn).translate(x, y, z), furnitureBox(stuff)));
  }

  /** A mattress in linen, and a quilt that lies over it and hangs down its sides and foot. The bed's head is at the back. */
  bedding(dye: Dye, width: number, from: number, to: number, base: number, top: number, hang: number): this {
    this.solid('linen', box(width - 0.03, top - base, to - from - 0.03, 0, (base + top) / 2, (from + to) / 2 - 0.015));
    const [half, start, end, up] = [width / 2 + 0.02, from + 0.52, to + 0.015, top + 0.025];
    // Across: up one side, over and down the other, its edges rounded.
    const line = [[-half, up - hang], [-half, up - 0.05], [-half + 0.05, up], [0, up + 0.025], [half - 0.05, up], [half, up - 0.05], [half, up - hang]] as const;
    const across = (u: number, sink: number): [number, number] => {
      const at = Math.min(line.length - 1.0001, u * (line.length - 1));
      const [a, b] = [line[Math.floor(at)], line[Math.floor(at) + 1]];
      return [a[0] + (b[0] - a[0]) * (at % 1), Math.max(up - hang, a[1] + (b[1] - a[1]) * (at % 1) - sink)];
    };
    this.cloth(`${dye} quilt`, surface(6, 5, (u, v) => {
      // From its foot, up the end and along to the turned-down sheet.
      const [z, sink] = v < 0.21 ? [end, hang] : v < 0.41 ? [end, 0.05] : v < 0.61 ? [end - 0.05, 0] : [end + (start - end) * (v < 0.81 ? 0.5 : 1), 0];
      const [x, y] = across(u, sink);
      return [x, y, z];
    }));
    // The sheet folded back over its top edge.
    this.solid('linen', box(width + 0.045, 0.03, 0.2, 0, up + 0.006, start - 0.02));
    return this;
  }

  /** A curtain hanging in folds along x, or along z with `isSide`, and drawn in to a tie at a share of its height if `tie` is given. */
  curtain(stuff: FurnitureStuff, { width, foot, top, x, z, isSide = false, folds = 4, deep = 0.05, tie }: { width: number; foot: number; top: number; x: number; z: number; isSide?: boolean; folds?: number; deep?: number; tie?: { up: number; narrow: number; to: number } }): this {
    const rows = tie ? [0, tie.up * 0.55, tie.up, tie.up + 0.12, 1] : [0, 1];
    const shape = surface(folds * 4, rows.length - 1, (u, v) => {
      const up = rows[Math.round(v * (rows.length - 1))];
      const drawn = tie ? Math.max(0, 1 - Math.abs(up - tie.up) / 0.45) : 0;
      const along = (u - 0.5) * width * (1 - drawn * (1 - (tie?.narrow ?? 1))) + drawn * (tie?.to ?? 0) * width * 0.5;
      const out = Math.sin(u * folds * Math.PI * 2) * deep * (0.7 + 0.3 * (1 - up));
      return isSide ? [x + out, foot + (top - foot) * up, z - along] : [x + along, foot + (top - foot) * up, z + out];
    });
    return this.cloth(stuff, shape, true, [Math.min(1, width / 0.9), Math.min(1, (top - foot) / 2.2)]);
  }

  /** A stool with a cushion. */
  stool(x: number, z: number, dye: Dye, timber: Timber, height = 0.46): this {
    for (let k = 0; k < 4; k++) {
      const [dx, dz] = [k < 2 ? -1 : 1, k % 2 ? -1 : 1];
      this.solid(timber, box(0.04, height - 0.07, 0.04, x + dx * 0.14, (height - 0.07) / 2, z + dz * 0.14));
    }
    this.solid(timber, box(0.36, 0.05, 0.36, x, height - 0.075, z));
    return this.pillow(x, height - 0.03, z, 0.38, 0.38, `${dye} velvet`);
  }

  /** A chair with a carved back, drawn up to something: it faces the way `turn` says, 0 towards -z. */
  chair(x: number, z: number, turn: number, dye: Dye, timber: Timber): this {
    const own = new Joinery();
    own.legs(timber, 0.44, 0.42, 0.42, 0, 0.045, 0);
    own.solid(timber, box(0.46, 0.045, 0.44, 0, 0.42));
    own.pillow(0, 0.455, 0, 0.42, 0.4, `${dye} velvet`);
    for (const side of [-1, 1]) own.solid(timber, box(0.045, 0.6, 0.045, side * 0.198, 0.74, 0.198));
    own.picture('carved', box(0.36, 0.34, 0.03, 0, 0.83, 0.198));
    own.solid(timber, box(0.46, 0.06, 0.05, 0, 1.03, 0.198));
    this.take(own, new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
    return this;
  }

  /** A candle in a gilt stick. */
  candle(x: number, y: number, z: number, stick = 0.2): this {
    this.add('gilding', lathe([[0.05, 0], [0.05, 0.012], [0.014, 0.03], [0.012, stick * 0.5], [0.02, stick * 0.6], [0.012, stick * 0.7], [0.034, stick], [0.034, stick + 0.01], [0, stick + 0.01]], x, y, z, 8));
    this.add('wax', rod(0.0125, y + stick, y + stick + 0.13, { x, z }));
    this.flames.push(new THREE.Vector3(x, y + stick + 0.13, z));
    return this;
  }

  /** A book lying flat. */
  book(x: number, y: number, z: number, turn: number, stuff: FurnitureStuff = 'leather', size = 1): this {
    const move = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
    const own = new Joinery();
    own.solid('ivory', box(0.165 * size, 0.034, 0.23 * size, 0.004, 0.022), true);
    for (const up of [0.0025, 0.0415]) own.solid(stuff, box(0.18 * size, 0.005, 0.245 * size, 0, up));
    own.solid(stuff, box(0.006, 0.044, 0.245 * size, -0.088 * size, 0.022));
    this.take(own, move);
    return this;
  }

  /** A sheet of writing, lying flat. */
  paper(x: number, y: number, z: number, turn: number): this {
    const own = new Joinery();
    own.level('page', new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2).translate(0, 0.003, 0));
    this.take(own, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
    return this;
  }

  /** At the castle's scale, with its flames. */
  finish(name: FurnitureKind, library: MaterialLibrary, isLamp: boolean): THREE.Group {
    const work = new Joinery();
    const size = metres(1);
    work.take(this, new THREE.Matrix4().makeScale(size, size, size));
    const group = work.build(name, furnitureMaterial(library));
    for (const at of this.flames) group.add(flame(metres(0.05), at.clone().multiplyScalar(size)));
    if (isLamp && this.flames.length) {
      const middle = this.flames.reduce((sum, at) => sum.add(at), new THREE.Vector3()).multiplyScalar(size / this.flames.length);
      group.add(flameLight(0.35, metres(4), middle.add(new THREE.Vector3(0, metres(0.12), metres(0.1)))));
    }
    return group;
  }
}

/** A size in metres, as the builders want it. */
export const inMetres = ({ width, depth, height }: Pick<FurnitureFit, 'width' | 'depth' | 'height'>) => ({ width: width / metres(1), depth: depth / metres(1), height: height / metres(1) });
export { ball, box, rod };
