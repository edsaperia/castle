// The chest that Mouse rode in by, standing open where a heist has her start (src/heist/ridesIn.ts), for as long as the heist is on.
import * as THREE from 'three';
import { heistInPlay } from '../../heist/live';
import type { PackingChest } from '../../heist/ridesIn';
import { packingChest as chestShape } from '../../props/cart';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { isRoom } from '../storeys';

export const packingChest = feature({
  name: 'packing chest',

  view: ({ materials: { light } }) => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Packing chest';
    let shown: { at: PackingChest; mesh: THREE.Mesh; room?: string } | undefined;
    let inSight: ReadonlySet<string> | undefined;
    function clear() {
      if (!shown) return;
      object.remove(shown.mesh);
      shown.mesh.geometry.dispose();
      (shown.mesh.material as THREE.Material).dispose();
      shown = undefined;
    }
    function stand(at: PackingChest) {
      const room = dressed.storeys.under(at.x, at.y + 0.1, at.z);
      const mesh = new THREE.Mesh(chestShape(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }));
      mesh.scale.setScalar(metres(1));
      mesh.position.set(at.x, at.y, at.z);
      // Its front is towards +z, and one with a yaw of nothing looks to -z.
      mesh.rotation.y = at.yaw + Math.PI;
      if (isRoom(room)) lightInRoom(mesh, light, dressed.roomNumbers.get(room.id)!, 0.2);
      object.add(mesh);
      // Nothing the castle has moves of itself.
      mesh.updateMatrix();
      mesh.updateMatrixWorld(true);
      shown = { at, mesh, ...(isRoom(room) && { room: room.id }) };
    }
    return {
      object,
      showFor(seen) { inSight = seen.rooms; },
      move() {
        const at = heistInPlay(dressed)?.chest;
        if (at !== shown?.at) {
          clear();
          if (at) stand(at);
        }
        if (shown) shown.mesh.visible = !inSight || shown.room === undefined || inSight.has(shown.room);
      },
      dispose: clear,
    };
  },
});
