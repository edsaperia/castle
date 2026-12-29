// What the furniture is built from: timber, cloth, seats and small things, each showing its part of the one sheet of
// furniture. Everything here is in metres; `finish` brings it to the castle's scale.
import * as THREE from 'three';
import type { Ware } from '../castle/means';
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

/**
 * What a house that can't afford it has in place of each stuff (#213): so that every piece there is has a poor one's look,
 * and no piece is made twice.
 */
const PLAIN_WARE: Partial<Record<FurnitureStuff, FurnitureStuff>> = {
  gilding: 'iron', china: 'clay', mirror: 'pewter', 'red velvet': 'homespun', 'blue velvet': 'homespun', 'green velvet': 'homespun', 'red quilt': 'patched quilt', 'blue quilt': 'patched quilt', 'green quilt': 'patched quilt',
};
const IN_WARE: Readonly<Record<Ware, Partial<Record<FurnitureStuff, FurnitureStuff>>>> = {
  plain: PLAIN_WARE,
  humble: { ...PLAIN_WARE, oak: 'pine', walnut: 'pine', carved: 'pine', pewter: 'turned wood', copper: 'iron', ivory: 'turned wood', mirror: 'pine', felt: 'homespun' },
};
/** The ware that the piece now being made is of. */
let making: Ware | undefined;
/** Makes a piece in a ware: whatever it shows of the sheet is that ware's. */
export function inWare<T>(ware: Ware | undefined, make: () => T): T {
  making = ware;
  try { return make(); } finally { making = undefined; }
}
const boxOf = (stuff: FurnitureStuff) => furnitureBox((making && IN_WARE[making][stuff]) ?? stuff);

export interface FurnitureOptions {
  design?: string;
  /** What it is made of, in a house that can't afford better. */
  ware?: Ware;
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
  readonly flames: { at: THREE.Vector3; high: number }[] = [];

  constructor() { super(boxOf); }

  /** A shape with its own shares of a picture, moved to where the picture is on the sheet. `part` is the share of the picture that it shows. */
  shown(stuff: FurnitureStuff, geometry: THREE.BufferGeometry, part: readonly [number, number] = [1, 1]): THREE.BufferGeometry {
    const [left, bottom, width, height] = boxOf(stuff);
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
    return this.lay(cover(new THREE.SphereGeometry(0.5, 10, 6).scale(width, 0.15, depth).rotateX(turn).translate(x, y, z), boxOf(stuff)));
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
    this.flames.push({ at: new THREE.Vector3(x, y + stick + 0.13, z), high: 0.05 });
    return this;
  }

  /** Tongues of flame on a fire that burns from one side to another, in the middle the highest. */
  fire(from: number, to: number, y: number, z: number, high: number): this {
    const count = Math.max(3, Math.round((to - from) / (high * 0.36)));
    for (let k = 0; k < count; k++) {
      const share = (k + 0.5) / count;
      this.flames.push({ at: new THREE.Vector3(from + (to - from) * share, y, z + (k % 2 ? 0.05 : -0.05)), high: high * (0.62 + 0.38 * Math.sin(share * Math.PI) - (k % 2 ? 0.1 : 0)) });
    }
    return this;
  }

  /** A box whose top is narrower and shallower than its foot. Both have their backs at the same place. */
  tapered(stuff: FurnitureStuff, [wide, deep]: readonly [number, number], [narrow, shallow]: readonly [number, number], from: number, to: number, x = 0, back = 0): this {
    const shape = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0.5).toNonIndexed();
    const position = shape.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const isTop = position.getY(i) > 0.5;
      position.setXYZ(i, x + position.getX(i) * (isTop ? narrow : wide), isTop ? to : from, back + position.getZ(i) * (isTop ? shallow : deep));
    }
    shape.computeVertexNormals();
    return this.solid(stuff, shape);
  }

  /** A barrel standing on its end, its staves swelling to the middle, with hoops; open, if something is to be in it. */
  barrel(x: number, y: number, z: number, radius: number, height: number, timber: Timber, lie?: THREE.Matrix4, inside?: FurnitureStuff): this {
    const own = new Joinery();
    const end = radius * 0.82;
    const swell = (share: number) => end + (radius - end) * Math.sin(share * Math.PI);
    own.cloth(timber, lathe([0, 0.25, 0.5, 0.75, 1].map((share) => [swell(share), share * height] as const), 0, 0, 0, 16), false, [1, 0.8]);
    for (const share of [0.06, 0.28, 0.72, 0.94]) own.cloth('iron', lathe([[swell(share) + 0.008, share * height - 0.018], [swell(share) + 0.008, share * height + 0.018]], 0, 0, 0, 16));
    const lid = new THREE.CircleGeometry(end - 0.01, 16).rotateX(-Math.PI / 2);
    own.level(inside ?? timber, lid.clone().translate(0, height - (inside ? 0.1 : 0.03), 0));
    // Its rim, and its other end where that shows.
    own.cloth(timber, lathe([[end, height], [end - 0.025, height], [end - 0.03, height - 0.11]], 0, 0, 0, 16), false, [1, 0.1]);
    if (lie) own.level(timber, lid.rotateX(Math.PI).translate(0, 0.02, 0));
    this.take(own, (lie ?? new THREE.Matrix4()).clone().setPosition(x, y, z));
    return this;
  }

  /** A full sack tied at its neck, leaning a little. */
  sack(x: number, y: number, z: number, wide: number, high: number, lean = 0, turn = 0): this {
    const own = new Joinery();
    const profile = [[0.36, 0], [0.47, 0.08], [0.5, 0.3], [0.45, 0.55], [0.3, 0.74], [0.12, 0.83], [0.1, 0.86], [0.2, 1]] as const;
    own.cloth('sacking', lathe(profile.map(([r, h]) => [r * wide, h * high] as const), 0, 0, 0, 8).scale(1, 1, 0.82));
    own.cloth('rope', lathe([[0.125 * wide, 0.82 * high], [0.125 * wide, 0.87 * high]], 0, 0, 0, 8).scale(1, 1, 0.82));
    this.take(own, new THREE.Matrix4().makeRotationZ(lean).premultiply(new THREE.Matrix4().makeRotationY(turn)).setPosition(x, y, z));
    return this;
  }

  /** A box of slats, open at the top, with something heaped in it. */
  crate(x: number, y: number, z: number, wide: number, high: number, deep: number, timber: Timber, full?: FurnitureStuff): this {
    for (const side of [-1, 1]) {
      for (const share of [0.17, 0.5, 0.83]) {
        this.solid(timber, box(wide, high * 0.27, 0.016, x, y + high * share, z + side * (deep / 2 - 0.008)));
        this.solid(timber, box(0.016, high * 0.27, deep - 0.034, x + side * (wide / 2 - 0.01), y + high * share, z));
      }
      for (const way of [-1, 1]) this.solid(timber, box(0.035, high - 0.01, 0.035, x + side * (wide / 2 - 0.036), y + high / 2, z + way * (deep / 2 - 0.034)));
    }
    this.solid(full ? 'soot' : timber, box(wide - 0.05, 0.02, deep - 0.05, x, y + (full ? high * 0.72 : 0.02), z));
    if (!full) return this;
    const [across, back] = [Math.max(2, Math.floor((wide - 0.1) / 0.115)), Math.max(2, Math.floor((deep - 0.1) / 0.115))];
    for (let c = 0; c < across; c++) for (let r = 0; r < back; r++) this.add(full, ball(0.06, x + ((c + 0.5) / across - 0.5) * (wide - 0.09), y + high * 0.72 + 0.045 + ((c + r) % 3) * 0.008, z + ((r + 0.5) / back - 0.5) * (deep - 0.09), 6));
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
  finish(name: FurnitureKind | 'Drawn curtains', library: MaterialLibrary, isLamp: boolean): THREE.Group {
    const work = new Joinery();
    const size = metres(1);
    work.take(this, new THREE.Matrix4().makeScale(size, size, size));
    const group = work.build(name, furnitureMaterial(library));
    for (const { at, high } of this.flames) group.add(flame(metres(high), at.clone().multiplyScalar(size)));
    if (isLamp && this.flames.length) {
      const middle = this.flames.reduce((sum, { at }) => sum.add(at), new THREE.Vector3()).multiplyScalar(size / this.flames.length);
      group.add(flameLight(this.flames[0].high > 0.1 ? 0.9 : 0.35, metres(4), middle.add(new THREE.Vector3(0, metres(0.12), metres(0.1)))));
    }
    return group;
  }
}

/** A size in metres, as the builders want it. */
export const inMetres = ({ width, depth, height }: Pick<FurnitureFit, 'width' | 'depth' | 'height'>) => ({ width: width / metres(1), depth: depth / metres(1), height: height / metres(1) });
export { ball, box, rod };
