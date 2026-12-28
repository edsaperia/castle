// How a pull on a chain is shown, for the tug and for the mill's hand wheel: rows of spots over whoever and whatever pulls,
// filling as it comes, and a chain through any places, link after link.
import * as THREE from 'three';
import { pipShape } from './bargeThings';
import { linkShape } from './tugThings';
import { metres } from '../scale';

export type Spot3 = { readonly x: number; readonly y: number; readonly z: number };
type Add = <T extends THREE.Mesh>(mesh: T) => T;

/** So many spots over her as she is wound up. */
export const SPOTS = 4;
export interface SpotRow { readonly at: Spot3; readonly up: number; readonly lit: number; /** Hers are gold; red ones throb, and mean hold on. */ readonly colour: 'gold' | 'red'; readonly count: number; /** Larger than usual, for one seen from further off. */ readonly size?: number }

const COLOURS = { gold: new THREE.Color(0xffc648), red: new THREE.Color(0xe8503a) } as const;
const [DULL, NIGHT] = [new THREE.Color(0x6a4a30), new THREE.Color(0x1a120c)];

export function strainSpots(add: Add) {
  const mesh = add(new THREE.InstancedMesh(pipShape(metres(0.85)), new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }), SPOTS * 4));
  // Drawn with what can be seen through, as the crew are, and after them: one who stood by hid some of the spots.
  mesh.renderOrder = 5;
  const [matrix, at, turn, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  return {
    mesh,
    /** Rows of them across the picture, seen along `yaw`. */
    draw(rows: readonly SpotRow[], yaw: number, time: number) {
      const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
      let used = 0;
      for (const row of rows) for (const isBack of [true, false]) for (let i = 0; i < row.count; i++) {
        const { size = 1 } = row;
        const c = metres((i - (row.count - 1) / 2) * 0.2 * size);
        const isLit = i < row.lit;
        const throb = isLit && row.colour === 'red' ? 1 + 0.25 * Math.abs(Math.sin(time * 14)) : 1;
        mesh.setMatrixAt(used, matrix.compose(at.set(row.at.x + rx * c, row.at.y + row.up, row.at.z + rz * c), turn, scale.setScalar(size * ((isLit ? 1 : 0.7) * throb + (isBack ? 0.35 : 0)))));
        mesh.setColorAt(used++, isBack ? NIGHT : isLit ? COLOURS[row.colour] : DULL);
      }
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

/** Links of a chain at most, and how far one is from the next. */
const [LINKS, LINK] = [130, metres(0.085)];
const AHEAD = new THREE.Vector3(0, 0, 1);
const QUARTER = new THREE.Quaternion().setFromAxisAngle(AHEAD, Math.PI / 2);

export function chainOfLinks(add: Add, material: THREE.Material) {
  const mesh = add(new THREE.InstancedMesh(linkShape(LINK), material, LINKS));
  const [matrix, at, turn, turned, one] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
  const [from, to, along] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    mesh,
    through(places: readonly Spot3[]) {
      let [used, over] = [0, 0];
      for (let i = 1; i < places.length; i++) {
        from.set(places[i - 1].x, places[i - 1].y, places[i - 1].z);
        to.set(places[i].x, places[i].y, places[i].z);
        const long = along.subVectors(to, from).length();
        if (long < 1e-6) continue;
        turn.setFromUnitVectors(AHEAD, along.divideScalar(long));
        for (; over < long && used < LINKS; over += LINK) {
          // Each a quarter turned from the last.
          mesh.setMatrixAt(used++, matrix.compose(at.copy(from).addScaledVector(along, over), used % 2 ? turned.copy(turn).multiply(QUARTER) : turn, one));
        }
        over -= long;
      }
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
