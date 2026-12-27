// A record of the fox as it is drawn, short enough to keep: sums over blocks of its corners, so that a change to any one
// corner or colour, or to any joint of a pose, changes a number.
import * as THREE from 'three';

type Arrays = { getAttribute(name: string): { array: ArrayLike<number> } };
const round = (value: number) => Number(value.toFixed(4));

/** The sum of each `block` numbers in turn, each weighted by its place in the block, so that a swap shows too. */
export function blocks(values: ArrayLike<number>, block: number): number[] {
  const sums = new Array<number>(Math.ceil(values.length / block)).fill(0);
  for (let i = 0; i < values.length; i++) sums[Math.floor(i / block)] += values[i] * (1 + (i % 7) / 10);
  return sums.map(round);
}

export const shapeRecord = (geometry: Arrays) => ({
  corners: geometry.getAttribute('position').array.length / 3,
  places: blocks(geometry.getAttribute('position').array, 90),
  colours: blocks(geometry.getAttribute('color').array, 90),
  bones: blocks(geometry.getAttribute('skinIndex').array, 120),
});

/** Where every corner of a skinned mesh is drawn, x, y and z in turn. */
export function drawnPlaces(object: THREE.Object3D): Float64Array {
  let found = new Float64Array();
  object.updateMatrixWorld(true);
  object.traverse((one) => {
    if (!(one instanceof THREE.SkinnedMesh)) return;
    one.skeleton.update();
    const count = one.geometry.getAttribute('position').count;
    found = new Float64Array(count * 3);
    const corner = new THREE.Vector3();
    for (let i = 0; i < count; i++) one.getVertexPosition(i, corner).applyMatrix4(one.matrixWorld).toArray(found, i * 3);
  });
  return found;
}
