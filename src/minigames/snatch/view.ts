// The drawing of the snatch: the light on Bat's way where he has the keys or the lock straight ahead, a ring of light round
// what he is after, and the keys in his feet. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { keyRingShape } from '../../props/dungeon';
import { metres } from '../../scale';
import { band, NEARLY, OFF, ON, rounds } from '../drop/view';
import type { MinigameStage } from '../stage';
import { onRing } from './lay';
import type { SnatchRun } from './snatch';

export interface SnatchView { draw(run: SnatchRun): void; dispose(): void }

/** The keys hang so far under the middle of his body, and are drawn a little larger than they are. */
const [HANGS, LARGER] = [metres(0.42), 1.5];

export function createSnatchView({ group, carried }: MinigameStage, { snatch }: SnatchRun): SnatchView {
  const root = new THREE.Group();
  group.add(root);
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2606 }), carried);
  // Their iron is as dark as the bars: in the air they are brass, to be followed.
  material.color.setRGB(9, 6.4, 2.6);
  const keys = new THREE.Mesh(keyRingShape(), material);
  keys.scale.setScalar(LARGER);
  root.add(keys);
  const maps = [
    rounds((r) => Math.max(band(r, 0.78, 0.13), r < 0.3 ? 1 : 0, Math.max(0, 0.5 - r)), (r) => 0.5 * Math.max(band(r, 0.78, 0.2), r < 0.4 ? 1 : 0)),
    rounds((r) => band(r, 0.86, 0.12) + Math.max(0, 1 - r) * 0.12, (r) => 0.5 * band(r, 0.86, 0.19)),
  ];
  const sprite = (map: THREE.Texture, size: number) => {
    const one = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    one.scale.setScalar(size);
    one.renderOrder = 4;
    root.add(one);
    return one;
  };
  const [light, ring] = [sprite(maps[0], metres(0.5)), sprite(maps[1], metres(0.75))];
  return {
    draw({ at, yaw, time, hasKeys, aim, near, isGreen, part }) {
      const isAsked = part === 'round' || part === 'up' || part === 'back';
      light.visible = isAsked && part !== 'back';
      const { x, y, z } = onRing(snatch, aim.leaves);
      light.position.set(x, y, z);
      light.material.color.copy(isGreen ? ON : OFF).lerp(isGreen ? ON : NEARLY, near);
      light.scale.setScalar(metres(isGreen ? 0.72 + 0.06 * Math.sin(time * 16) : 0.46 + 0.1 * near));
      ring.visible = isAsked || part === 'down';
      ring.position.set(aim.thing.x + (aim.at.x - aim.thing.x) * 0.25, aim.thing.y - (hasKeys ? 0 : metres(0.12)), aim.thing.z + (aim.at.z - aim.thing.z) * 0.25);
      // One thing turns green, and that is the light.
      ring.material.color.copy(NEARLY);
      ring.material.opacity = 0.75 + 0.2 * Math.sin(time * 4);
      keys.visible = hasKeys && part !== 'lands' && part !== 'waits';
      const inLock = part === 'there';
      keys.position.set(inLock ? aim.thing.x + (aim.at.x - aim.thing.x) * 0.3 : at.x, inLock ? aim.thing.y : at.y - HANGS, inLock ? aim.thing.z + (aim.at.z - aim.thing.z) * 0.3 : at.z);
      keys.rotation.set(0.3 * Math.sin(time * 5), yaw, inLock ? time * 5 : 0.35 * Math.sin(time * 3.7));
    },
    dispose() {
      root.removeFromParent();
      keys.geometry.dispose();
      material.dispose();
      for (const map of maps) map.dispose();
      for (const one of [light, ring]) one.material.dispose();
    },
  };
}
