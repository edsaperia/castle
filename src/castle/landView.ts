// Draws the land in as few triangles as look right from where the player stands.
import * as THREE from 'three';
import type { Extent } from './extents';
import { farTree, layTile, MOST_IN_TILE, nearTree, type Land } from './land';
import { openGeometry } from './packed';

/** Trees of a group nearer than this are drawn in full. */
const NEAR_TREES = 22;
/** The ground is laid again when the player has gone this far. Until then its faults grow by less than a pixel. */
const LAY_AGAIN = 6;

export interface LandView {
  readonly object: THREE.Object3D;
  /** Chooses how finely to draw each part, for an eye in the plan's drawing coordinates. */
  showFor(eye: { x: number; y: number; z: number }): void;
  /** Leaves out the parts that are hidden. */
  hide(sees: (extent: Extent) => boolean): void;
  dispose(): void;
}

export interface LandMaterials { ground: THREE.Material; water: THREE.Material; trees: THREE.Material }

export function createLandView(land: Land, toPlan: THREE.Matrix4, { ground, water, trees }: LandMaterials): LandView {
  const object = new THREE.Group();
  object.name = 'Land';
  const corners = openGeometry(land.ground);
  const ball = ([x, y, z, radius]: readonly [number, number, number, number]) => new THREE.Sphere(new THREE.Vector3(x, y, z), radius);

  const parts: { mesh: THREE.Object3D; extent: Extent }[] = [];
  const tiles = land.tiles.map((round, i) => {
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(MOST_IN_TILE), 1).setUsage(THREE.DynamicDrawUsage));
    for (const [name, attribute] of Object.entries(corners.attributes)) geometry.setAttribute(name, attribute);
    // Three.js would measure every corner of the land, not just this tile's.
    geometry.boundingSphere = ball(round);
    const mesh = new THREE.Mesh(geometry, ground);
    mesh.receiveShadow = true;
    mesh.name = 'Ground';
    object.add(mesh);
    parts.push({ mesh, extent: land.tilesAt[i] });
    return geometry;
  });

  const [near, far] = [nearTree(), farTree()];
  const groups = land.trees.map(({ matrices, colours, ball: round, extent }) => {
    const mesh = new THREE.InstancedMesh(far, trees, matrices.length / 16);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(colours, 3);
    mesh.boundingSphere = ball(round);
    mesh.name = 'Trees';
    object.add(mesh);
    parts.push({ mesh, extent });
    return { mesh, bounds: ball(round) };
  });

  const others = ([['Water', land.water, water], ['Distant hills', land.distantHills, ground], ['Distant sea', land.distantSea, water]] as const).flatMap(([name, { corners: packed, pieces }, material]) => {
    const { attributes } = openGeometry(packed);
    return pieces.map(({ index, ball: round, extent }) => {
      const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1));
      for (const [attribute, numbers] of Object.entries(attributes)) geometry.setAttribute(attribute, numbers);
      geometry.boundingSphere = ball(round);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      object.add(mesh);
      parts.push({ mesh, extent });
      return geometry;
    });
  });
  object.applyMatrix4(toPlan);

  const toMap = toPlan.clone().invert();
  const place = new THREE.Vector3();
  const laidFor = new THREE.Vector3(Infinity, 0, 0);

  function layGroundFor(eye: THREE.Vector3) {
    laidFor.copy(eye);
    tiles.forEach((geometry, i) => {
      const index = geometry.index!;
      const count = layTile(land, i, eye, index.array as Uint32Array);
      geometry.setDrawRange(0, count);
      index.clearUpdateRanges();
      index.addUpdateRange(0, count);
      index.needsUpdate = true;
    });
  }

  return {
    object,
    showFor(eye) {
      place.set(eye.x, eye.y, eye.z).applyMatrix4(toMap);
      if (Math.hypot(place.x - laidFor.x, place.z - laidFor.z) > LAY_AGAIN) layGroundFor(place);
      for (const { mesh, bounds } of groups) mesh.geometry = bounds.distanceToPoint(place) < NEAR_TREES ? near : far;
    },
    hide(sees) { for (const { mesh, extent } of parts) mesh.visible = sees(extent); },
    dispose() {
      for (const geometry of [...tiles, ...others, near, far, corners]) geometry.dispose();
      for (const { mesh } of groups) mesh.dispose();
    },
  };
}
