import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFoxModel, foxGeometry } from '../src/player/foxModel';
import { createFoxMotion } from '../src/player/foxMotion';

// In grid units, 2 m each: the player's body is 0.875 tall (1.75 m) and 0.25 across its middle (0.5 m).

/** The box round the fox's skinned mesh as posed, in metres. */
function drawnBox(object: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  object.traverse((one) => {
    if (!(one instanceof THREE.SkinnedMesh)) return;
    one.skeleton.update();
    const count = one.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) box.expandByPoint(one.getVertexPosition(i, corner).applyMatrix4(one.matrixWorld).multiplyScalar(2));
  });
  return box;
}

describe('the fox model', () => {
  it('is drawn in one go, with its shadow in another', () => {
    const fox = createFoxModel();
    const meshes: THREE.Mesh[] = [];
    fox.object.traverse((one) => { if (one instanceof THREE.Mesh) meshes.push(one); });
    expect(meshes.length).toBe(2);
    expect(meshes.filter((one) => one instanceof THREE.SkinnedMesh).length).toBe(1);
  });

  it('is few triangles, for a phone', () => {
    const triangles = foxGeometry().getAttribute('position').count / 3;
    expect(triangles).toBeLessThan(3000);
    console.log(`the fox: ${triangles} triangles`);
  });

  it('stands on its feet, about as tall as the player with its ears up, and its body within the player\'s', () => {
    // As it is drawn, standing at rest: the skinned corners, with the crossbow in the paws hidden. In metres (grid units × 2).
    const fox = createFoxModel();
    fox.place(0, 0, 0, 0);
    fox.apply(createFoxMotion(0).pose());
    fox.object.updateMatrixWorld(true);
    const box = drawnBox(fox.object);
    // The soles at 0, the ear tips at 1.75 m to 1.95 m.
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(box.max.y).toBeGreaterThan(1.75);
    expect(box.max.y).toBeLessThan(1.95);
    // Across the shoulders and arms no wider than the body's 0.5 m and a hand's breadth; the tail and muzzle stick out.
    expect(box.max.x - box.min.x).toBeLessThan(0.62);
  });

  it('carries what is hung on its hand along with the hand', () => {
    const fox = createFoxModel();
    const crossbow = new THREE.Object3D();
    fox.attach('handR').add(crossbow);
    const motion = createFoxMotion(0);
    const where = () => {
      fox.object.updateMatrixWorld(true);
      return crossbow.getWorldPosition(new THREE.Vector3());
    };
    fox.place(0, 0, 0, 0);
    fox.apply(motion.pose());
    const resting = where();
    // The hand hangs at the side, about 0.83 m up: 0.415 in grid units, on the right, +x.
    expect(resting.y).toBeGreaterThan(0.35);
    expect(resting.y).toBeLessThan(0.48);
    expect(resting.x).toBeGreaterThan(0.08);
    fox.apply(motion.pose({ arms: [{ swing: 0, spread: 0, bend: 0 }, { swing: Math.PI / 2, spread: 0, bend: 0 }] }));
    // Raised straight ahead, -z, at the shoulder's height, 1.35 m (0.675), and 0.51 m (0.255) out in front.
    const raised = where();
    expect(raised.z).toBeCloseTo(-0.255, 2);
    expect(raised.y).toBeCloseTo(0.675, 2);
    fox.place(3, 1, 0, 0);
    fox.apply(motion.pose({ arms: [{ swing: 0, spread: 0, bend: 0 }, { swing: Math.PI / 2, spread: 0, bend: 0 }] }));
    expect(where().x - raised.x).toBeCloseTo(3, 5);
  });
});
