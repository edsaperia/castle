// Draws the land in as few triangles as look right from where the player stands.
import * as THREE from 'three';
import { createBatch, type Stretch } from './batch';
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
  /** Draws the parts that may be seen, by the ball round each in the plan's drawing coordinates, and where it is. After `showFor`. */
  showParts(sees: (ball: THREE.Sphere, extent: Extent) => boolean): void;
  dispose(): void;
}

export interface LandMaterials { ground: THREE.Material; water: THREE.Material; trees: THREE.Material }

export function createLandView(land: Land, toPlan: THREE.Matrix4, { ground, water, trees }: LandMaterials): LandView {
  const object = new THREE.Group();
  object.name = 'Land';
  const corners = openGeometry(land.ground);
  /** Round a part, in the plan's coordinates. */
  const ball = ([x, y, z, radius]: readonly [number, number, number, number]) => new THREE.Sphere(new THREE.Vector3(x, y, z), radius).applyMatrix4(toPlan);
  interface Part { ball: THREE.Sphere; extent: Extent }

  // All the tiles have their corners in one list, each with room for as many as it can ever need.
  const laid = new THREE.BufferAttribute(new Uint32Array(land.tiles.length * MOST_IN_TILE), 1).setUsage(THREE.DynamicDrawUsage);
  const groundShape = new THREE.BufferGeometry().setIndex(laid);
  for (const [name, attribute] of Object.entries(corners.attributes)) groundShape.setAttribute(name, attribute);
  const tiles = createBatch(groundShape, ground);
  tiles.mesh.receiveShadow = true;
  tiles.mesh.name = 'Ground';
  object.add(tiles.mesh);
  const tileParts = land.tiles.map((round, i): Part & Stretch => ({ ball: ball(round), extent: land.tilesAt[i], from: i * MOST_IN_TILE, count: 0 }));

  const [near, far] = [nearTree(), farTree()];
  const groups = land.trees.map(({ matrices, colours, ball: round, extent }) => {
    const mesh = new THREE.InstancedMesh(far, trees, matrices.length / 16);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(colours, 3);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(round[0], round[1], round[2]), round[3]);
    mesh.name = 'Trees';
    object.add(mesh);
    return { mesh, extent, ball: ball(round) };
  });

  const others = ([['Water', land.water, water], ['Distant hills', land.distantHills, ground], ['Distant sea', land.distantSea, water]] as const).flatMap(([name, { corners: packed, pieces }, material]) => {
    if (pieces.length === 0) return [];
    const { attributes } = openGeometry(packed);
    const index = new Uint32Array(pieces.reduce((sum, piece) => sum + piece.index.length, 0));
    let from = 0;
    const parts = pieces.map(({ index: own, ball: round, extent }): Part & Stretch => {
      index.set(own, from);
      from += own.length;
      return { ball: ball(round), extent, from: from - own.length, count: own.length };
    });
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1));
    for (const [attribute, numbers] of Object.entries(attributes)) geometry.setAttribute(attribute, numbers);
    const batch = createBatch(geometry, material);
    batch.mesh.name = name;
    object.add(batch.mesh);
    return [{ batch, parts }];
  });
  object.applyMatrix4(toPlan);

  const toMap = toPlan.clone().invert();
  const [place, eyeInPlan] = [new THREE.Vector3(), new THREE.Vector3()];
  const laidFor = new THREE.Vector3(Infinity, 0, 0);

  function layGroundFor(eye: THREE.Vector3) {
    laidFor.copy(eye);
    laid.clearUpdateRanges();
    tileParts.forEach((tile, i) => {
      tile.count = layTile(land, i, eye, (laid.array as Uint32Array).subarray(tile.from, tile.from + MOST_IN_TILE));
      laid.addUpdateRange(tile.from, tile.count);
    });
    laid.needsUpdate = true;
  }

  return {
    object,
    showFor(eye) {
      place.set(eye.x, eye.y, eye.z).applyMatrix4(toMap);
      if (Math.hypot(place.x - laidFor.x, place.z - laidFor.z) > LAY_AGAIN) layGroundFor(place);
      for (const { mesh, ball: round } of groups) mesh.geometry = round.distanceToPoint(eyeInPlan.set(eye.x, eye.y, eye.z)) < NEAR_TREES ? near : far;
    },
    showParts(sees) {
      for (const { mesh, ball: round, extent } of groups) mesh.visible = sees(round, extent);
      for (const { batch, parts } of [{ batch: tiles, parts: tileParts }, ...others]) batch.show(parts.filter((part) => sees(part.ball, part.extent)));
    },
    dispose() {
      for (const geometry of [groundShape, ...others.map(({ batch }) => batch.mesh.geometry), near, far, corners]) geometry.dispose();
      for (const { mesh } of groups) mesh.dispose();
    },
  };
}
