// Props whose every part shows a piece of one sheet of pictures, so that all copies of each are drawn at once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PictureBox } from '../materials/flags';
import type { Swatch } from '../materials/arms';
import type { MaterialLibrary, MaterialName } from '../materials/library';

/** Of the parts of a piece, those with this name are fine work, to be seen from close by. */
export const FINE_WORK = 'Fine work';

/** The pixels of one of the library's materials, for a sheet to use a patch of. */
export function swatchOf(library: MaterialLibrary, name: MaterialName): Swatch {
  const { data, width, height } = library.get(name).map!.image as { data: Uint8Array; width: number; height: number };
  return { pixels: data, width, height };
}

/** Lays a part of the sheet over a shape, seen from the front. Its picture runs up the longest way of the shape, unless it is to stand upright. */
export function cover(source: THREE.BufferGeometry, [left, bottom, width, height]: PictureBox, isUpright = false): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const size = max.clone().sub(min);
  const [across, up] = size.x > size.y && !isUpright ? ['y', 'x'] as const : ['x', 'y'] as const;
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    uv[i * 2] = left + ((p[across] - min[across]) / Math.max(size[across], 1e-6)) * width;
    uv[i * 2 + 1] = bottom + ((p[up] - min[up]) / Math.max(size[up], 1e-6)) * height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/**
 * Lays a part of the sheet over a solid shape, each face seen square on and at one scale, its picture running along the
 * longer way of the face: for timber, whose grain does.
 */
export function wrap(source: THREE.BufferGeometry, [left, bottom, width, height]: PictureBox): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const size = max.clone().sub(min);
  const longest = Math.max(size.x, size.y, size.z);
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    const facing = b.fromBufferAttribute(position, i + 1).sub(a).cross(c.fromBufferAttribute(position, i + 2).sub(a));
    const [fx, fy, fz] = [Math.abs(facing.x), Math.abs(facing.y), Math.abs(facing.z)];
    const [one, other] = fy > fx && fy > fz ? ['x', 'z'] as const : fx > fz ? ['z', 'y'] as const : ['x', 'y'] as const;
    const [across, up] = size[one] > size[other] ? [other, one] : [one, other];
    for (let k = i; k < i + 3; k++) {
      a.fromBufferAttribute(position, k);
      uv[k * 2] = left + ((a[across] - min[across]) / longest) * width;
      uv[k * 2 + 1] = bottom + ((a[up] - min[up]) / longest) * height;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** The pieces of one thing: what is always drawn, and its fine work. */
export class Work<Stuff extends string> {
  private readonly plain: THREE.BufferGeometry[] = [];
  private readonly fine: THREE.BufferGeometry[] = [];

  /** `boxOf` says where on the sheet each stuff is. */
  constructor(private readonly boxOf: (stuff: Stuff) => PictureBox) {}

  add(stuff: Stuff | PictureBox, geometry: THREE.BufferGeometry, isFine = false): this {
    return this.lay(cover(geometry, typeof stuff === 'string' ? this.boxOf(stuff) : stuff), isFine);
  }

  /** Adds a solid of some stuff, its grain along each face. */
  solid(stuff: Stuff, geometry: THREE.BufferGeometry, isFine = false): this {
    return this.lay(wrap(geometry, this.boxOf(stuff)), isFine);
  }

  /** Adds a shape with a picture on its front, upright. */
  picture(stuff: Stuff, geometry: THREE.BufferGeometry, isFine = false): this {
    return this.lay(cover(geometry, this.boxOf(stuff), true), isFine);
  }

  /** Adds a shape that lies level, its picture seen from above, its top towards the back. */
  level(stuff: Stuff, geometry: THREE.BufferGeometry, isFine = false): this {
    return this.lay(cover(geometry.rotateX(Math.PI / 2), this.boxOf(stuff), true).rotateX(-Math.PI / 2), isFine);
  }

  /** Adds a shape that has its own places on the sheet. */
  lay(covered: THREE.BufferGeometry, isFine = false): this {
    for (const name of Object.keys(covered.attributes)) if (!['position', 'normal', 'uv'].includes(name)) covered.deleteAttribute(name);
    (isFine ? this.fine : this.plain).push(covered);
    return this;
  }

  /** Puts all of another's pieces somewhere in this. */
  take(other: Work<Stuff>, move: THREE.Matrix4): this {
    for (const [own, its] of [[this.plain, other.plain], [this.fine, other.fine]]) own.push(...its.map((geometry) => geometry.applyMatrix4(move)));
    return this;
  }

  build(name: string, material: THREE.Material): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [part, geometries] of [[name, this.plain], [FINE_WORK, this.fine]] as const) {
      if (!geometries.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries([...geometries]), material);
      mesh.name = part;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
    return group;
  }
}

/** A shape with flat faces, each catching its own light. */
export function faceted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  loose.computeVertexNormals();
  return loose;
}
/** An upright shaft or bar of a few sides. */
export const rod = (radius: number, from: number, to: number, { top = radius, sides = 6, flat = 1, x = 0, z = 0 } = {}) =>
  new THREE.CylinderGeometry(top, radius, to - from, sides, 1, true).scale(1, 1, flat).translate(x, (from + to) / 2, z);
export const ball = (radius: number, x: number, y: number, z: number, sides = 8) => new THREE.SphereGeometry(radius, sides, Math.max(4, Math.round(sides * 0.6))).translate(x, y, z);
