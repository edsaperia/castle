import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeMaterial, type MaterialLibrary, type MaterialName } from '../materials/library';

/**
 * Lays a repeating material on a shape at its true scale, each face seen square on.
 * `span` is the length one repeat covers. Every face gets its own corners.
 */
export function projectUVs(source: THREE.BufferGeometry, span: number): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.getAttribute('position');
  const uvs = new Float32Array(position.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const facing = b.cross(c);
    const [fx, fy, fz] = [Math.abs(facing.x), Math.abs(facing.y), Math.abs(facing.z)];
    for (let k = i; k < i + 3; k++) {
      const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
      const [u, v] = fy > fx && fy > fz ? [x, -z] : fx > fz ? [z, y] : [x, y];
      uvs[k * 2] = u / span;
      uvs[k * 2 + 1] = v / span;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/** Collects a prop's pieces and joins those of one material into one mesh, so that a prop is quick to draw. */
export class Parts {
  private readonly pieces = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(private readonly library: MaterialLibrary) {}

  /**
   * Adds a piece made of one of the library's materials. `move` turns or shifts it after the material is laid
   * on, so that a beam can lie on its side with its grain still running along it.
   */
  add(name: MaterialName, geometry: THREE.BufferGeometry, move?: THREE.Matrix4): this {
    const laid = projectUVs(geometry, this.library.span(name));
    return this.addWith(this.library.get(name), move ? laid.applyMatrix4(move) : laid);
  }

  /** Adds a piece that has its own material, and its own texture coordinates if it needs any. */
  addWith(material: THREE.Material, geometry: THREE.BufferGeometry): this {
    const loose = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const attribute of Object.keys(loose.attributes)) {
      if (!['position', 'normal', 'uv'].includes(attribute)) loose.deleteAttribute(attribute);
    }
    const list = this.pieces.get(material);
    if (list) list.push(loose);
    else this.pieces.set(material, [loose]);
    return this;
  }

  build(name: string): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [material, geometries] of this.pieces) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      for (const geometry of geometries) geometry.dispose();
    }
    return group;
  }
}

export const box = (width: number, height: number, depth: number, x = 0, y = 0, z = 0): THREE.BufferGeometry =>
  new THREE.BoxGeometry(width, height, depth).translate(x, y, z);

/** A round upright bar standing on `y`. */
export const post = (radius: number, height: number, x = 0, y = 0, z = 0, topRadius = radius): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(topRadius, radius, height, 12).translate(x, y + height / 2, z);

/** A shape turned on a lathe: pairs of a distance from the middle and a height, from the bottom up. */
export const turned = (profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides = 16): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides).translate(x, y, z);

/** A bent bar through some points. */
export const bar = (points: readonly THREE.Vector3[], radius: number, steps = 20): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...points]), steps, radius, 8);

export const ball = (radius: number, x: number, y: number, z: number): THREE.BufferGeometry =>
  new THREE.SphereGeometry(radius, 10, 8).translate(x, y, z);

export const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/**
 * Frees a prop's shapes, materials and textures. A material still in use elsewhere, such as a library's,
 * comes to no harm: Three.js loads it again the next time it is drawn.
 */
export function disposeProp(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    disposeMaterial(object.material as THREE.Material);
  });
}

/** The box a prop fills, glows round its flames left out. */
export function propBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) bounds.union(new THREE.Box3().setFromObject(object, true));
  });
  return bounds;
}
