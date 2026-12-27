// Draws the things that can fall on the ways of a heist (src/clatter/): every piece of one shape at once, where they stand,
// rock, fly and lie. It makes nothing, and draws nothing until there are some.
import * as THREE from 'three';
import { clatterInPlay } from '../../clatter/live';
import type { Placed, Vec } from '../../clatter/clatter';
import type { PieceShape } from '../../clatter/kinds';
import { CLATTER_SHAPES } from '../../props/clatter';
import { lightByCorner } from '../castleLight';
import type { CornerLight } from '../copies';
import type { DressedCastle } from '../dressCastle';
import { feature } from '../feature';

/** The light where something stands, as the stone near it has it: its room's number, lamplight from other rooms, and the sky's share. */
function lightAt({ rooms, roomNumbers }: DressedCastle, room: string | undefined, { x, y, z }: Vec): CornerLight {
  const number = (room !== undefined && roomNumbers.get(room)) || 0;
  let [sum, spill, sky] = [1e-6, 0, 0];
  for (const { positions, light } of (room !== undefined && rooms.get(room)) || []) {
    for (let i = 0; i < positions.length / 3; i++) {
      const square = (positions[i * 3] - x) ** 2 + (positions[i * 3 + 1] - y - 0.3) ** 2 + (positions[i * 3 + 2] - z) ** 2;
      const counts = 1 / (square + 0.1) ** 3;
      sum += counts;
      spill += counts * light[i * 4 + 2];
      sky += counts * light[i * 4 + 3];
    }
  }
  return [(number & 255) / 255, (number >> 8) / 255, spill / sum / 255, sky / sum / 255];
}

export const clatter = feature({
  name: 'clatter',

  view: ({ materials: { light } }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Clatter';
    // Lit where they stand, as the castle's furnishings are, and a little of their own so that none is lost in a dark corner.
    const material = lightByCorner(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0c0805 }), light);
    const lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const meshes = new Map<PieceShape, THREE.InstancedMesh>();
    const [matrix, place, turn, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    let drawn = -1;
    let [litFor, lights]: [readonly Placed[] | undefined, CornerLight[]] = [undefined, []];
    const clear = () => {
      for (const mesh of meshes.values()) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.dispose();
      }
      meshes.clear();
    };
    return {
      object,
      move() {
        const play = clatterInPlay(dressed);
        if (!play) {
          if (meshes.size) clear();
          drawn = -1;
          return;
        }
        if (play.version === drawn) return;
        drawn = play.version;
        if (litFor !== play.things) [litFor, lights] = [play.things, play.things.map((one) => lightAt(dressed, one.room, one.at))];
        const counts = new Map<PieceShape, number>();
        for (const { shape } of play.pieces.flat()) counts.set(shape, (counts.get(shape) ?? 0) + 1);
        for (const [shape, count] of counts) {
          const own = meshes.get(shape);
          if (own && own.instanceMatrix.count >= count) continue;
          own?.removeFromParent();
          own?.dispose();
          const mesh = new THREE.InstancedMesh(own?.geometry ?? CLATTER_SHAPES[shape](), shape === 'flame' ? lit : material, Math.ceil(count * 1.5) + 2);
          mesh.frustumCulled = false;
          mesh.geometry.setAttribute('cornerLight', new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 4), 4));
          object.add(mesh);
          meshes.set(shape, mesh);
        }
        for (const mesh of meshes.values()) mesh.count = 0;
        play.pieces.forEach((all, of) => all.forEach(({ shape, x, y, z, turn: [i, j, k, w], size: big }) => {
          const mesh = meshes.get(shape)!;
          (mesh.geometry.getAttribute('cornerLight') as THREE.InstancedBufferAttribute).setXYZW(mesh.count, ...lights[of]);
          mesh.setMatrixAt(mesh.count++, matrix.compose(place.set(x, y, z), turn.set(i, j, k, w), size.setScalar(big)));
        }));
        for (const mesh of meshes.values()) mesh.instanceMatrix.needsUpdate = mesh.geometry.getAttribute('cornerLight').needsUpdate = true;
      },
      dispose() {
        clear();
        material.dispose();
        lit.dispose();
      },
    };
  },
});
