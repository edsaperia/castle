import * as THREE from 'three';
import { metres } from '../scale';

/**
 * Where a flat thing meets the floor or the wall it is on, as its prop says in `userData.contact`: an upright rectangle
 * at z = 0 of the prop, or a level one at height 0, round `middle`.
 */
export interface Contact {
  on: 'wall' | 'floor';
  width: number;
  /** Up the wall, or along the floor. */
  height: number;
  middle: readonly [number, number];
  /** How far its shadow spreads: further, the further it stands off. */
  spread: number;
}

/** How dark the shadow is under the thing's edge. */
const DARKEST = 0.55;
/** From just under the thing's edge outwards: shares of the spread, and how dark each is. It falls off as a soft shadow does. */
const RINGS = [[-0.5, 1], [0, 1], [0.3, 0.52], [0.62, 0.17], [1, 0]] as const;
/** Light mostly comes from above, so on a wall the shadow is this much of its spread lower than the thing. */
const DROP = 0.35;
/** It lies this far off its surface: nearer than any carpet's top or cloth, and far enough not to flicker. */
const LIFT = metres(0.003);
/** Steps round each corner. */
const TURN = 3;

/** A thing and where it stands. */
export interface Placed { contact: Contact; matrix: THREE.Matrix4 }

/**
 * The soft shadows that flat things press on what is behind them, however many, as one shape and one draw. They are
 * always there, whatever the light, and cost nothing to work out: a dark rim that fades out, its strength at its corners.
 */
export function contactShadows(things: readonly Placed[]): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const [position, colour, index]: [number[], number[], number[]] = [[], [], []];
  const p = new THREE.Vector3();
  for (const { contact: { on, width, height, middle, spread }, matrix } of things) {
    const around = 4 * (TURN + 1);
    const first = position.length / 3;
    for (const [out, share] of RINGS) {
      for (let k = 0; k < around; k++) {
        const corner = Math.floor(k / (TURN + 1));
        const angle = (corner + (k % (TURN + 1)) / TURN) * (Math.PI / 2);
        const [right, up] = [corner === 0 || corner === 3 ? 1 : -1, corner < 2 ? 1 : -1];
        const [x, y] = out > 0
          ? [right * width / 2 + Math.cos(angle) * out * spread, up * height / 2 + Math.sin(angle) * out * spread]
          : [right * Math.max(0, width / 2 + out * spread), up * Math.max(0, height / 2 + out * spread)];
        const [across, along] = [middle[0] + x, middle[1] + y - (on === 'wall' ? spread * DROP : 0)];
        p.set(across, on === 'wall' ? along : LIFT, on === 'wall' ? LIFT : -along).applyMatrix4(matrix);
        position.push(p.x, p.y, p.z);
        colour.push(0, 0, 0, share * DARKEST);
      }
    }
    for (let ring = 1; ring < RINGS.length; ring++) {
      for (let k = 0; k < around; k++) {
        const [a, b] = [first + (ring - 1) * around + k, first + (ring - 1) * around + ((k + 1) % around)];
        index.push(a, a + around, b + around, a, b + around, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
    .setIndex(index);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  material.name = 'Contact shadow';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Contact shadows';
  // Under anything else that can be seen through, such as light on the floor.
  mesh.renderOrder = -1;
  return mesh;
}

/** The contact shadows of every prop under `root` that has one, in `root`'s own coordinates; nothing if none has. */
export function contactShadowsIn(root: THREE.Object3D): THREE.Mesh | undefined {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const things: Placed[] = [];
  root.traverse((object) => {
    const contact = object.userData.contact as Contact | undefined;
    if (contact) things.push({ contact, matrix: back.clone().multiply(object.matrixWorld) });
  });
  return things.length ? contactShadows(things) : undefined;
}
