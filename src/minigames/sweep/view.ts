// The drawing of the sweep: the lanterns on their chains, the light each throws and its pool on the floor, and the mark
// where a dash would land. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { chain, lanternFrame, lanternGlass } from '../../props/shotTargets';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { darkness, poolAt } from './floor';
import { placeAt, yawOf, type Gallery } from './place';
import type { SweepRun } from './sweep';

export interface SweepView { draw(run: SweepRun, seconds: number): void; dispose(): void }

const DOTS = 26;
const LAMP = metres(0.16);
/** The chains are so long, and the lantern so far under where they hang from. */
const CHAIN = metres(0.7);

/** A pool of light: even, with a clear edge, for that is what the game is about. */
function poolPicture(): THREE.Texture {
  const size = 96;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    const edge = Math.max(0, 1 - Math.abs(r - 0.94) / 0.05);
    pixels.set([255, 255, 255, r > 0.99 ? 0 : Math.round(255 * Math.min(1, 0.55 + 0.25 * (1 - r) + 0.4 * edge))], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createSweepView({ group, carried }: MinigameStage, gallery: Gallery): SweepView {
  const own = new THREE.Group();
  group.add(own);
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => { made.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T) => {
    one.frustumCulled = false;
    own.add(one);
    return one;
  };
  const iron = keep(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2a2118 }), carried));
  const glass = keep(new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  const [frame, pane, link] = [keep(lanternFrame(LAMP)), keep(lanternGlass(LAMP)), keep(chain())];
  const map = keep(poolPicture());
  const flat = keep(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
  const cone = keep(new THREE.CylinderGeometry(0.06, 1, 1, 28, 1, true).translate(0, -0.5, 0));
  const light = (opacity: number) => keep(new THREE.MeshBasicMaterial({ color: 0xffb64a, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const lamps = gallery.lanes.lights.map(() => {
    const pool = light(0.6);
    pool.map = map;
    pool.polygonOffset = true;
    pool.polygonOffsetFactor = -4;
    return { chain: add(new THREE.Mesh(link, iron)), frame: add(new THREE.Mesh(frame, iron)), glass: add(new THREE.Mesh(pane, glass)), pool: add(new THREE.Mesh(flat, pool)), cone: add(new THREE.Mesh(cone, light(0.09))) };
  });

  const markMaterial = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, fog: false }));
  // A paw print, on the floor, and seen through Fox, who stands before it.
  const mark = add(new THREE.Group());
  const pad = keep(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2));
  for (const [x, z, wide, long] of [[0, 0.09, 0.13, 0.1], [-0.14, -0.06, 0.05, 0.065], [-0.05, -0.13, 0.05, 0.07], [0.05, -0.13, 0.05, 0.07], [0.14, -0.06, 0.05, 0.065]] as const) {
    const part = new THREE.Mesh(pad, markMaterial);
    part.position.set(metres(x), metres(0.03), metres(z));
    part.scale.set(metres(wide), 1, metres(long));
    mark.add(part);
  }
  const ring = add(new THREE.Mesh(keep(new THREE.RingGeometry(0.86, 1, 32).rotateX(-Math.PI / 2)), markMaterial));
  const dots = add(new THREE.InstancedMesh(pad, keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false })), DOTS));
  dots.setColorAt(0, new THREE.Color(1, 1, 1));
  mark.traverse((one) => { one.renderOrder = 5; });
  ring.renderOrder = dots.renderOrder = 5;
  const end = add(new THREE.Mesh(keep(new THREE.PlaneGeometry(gallery.lanes.half * 2, metres(0.12)).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.55, depthWrite: false, fog: false }))));
  const yaw = yawOf(gallery);
  const last = placeAt(gallery, { far: gallery.lanes.long, side: 0 }, metres(0.03));
  end.position.set(last.x, last.y, last.z);
  end.rotation.y = yaw;
  const [matrix, spare, none, small, up, down] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(metres(0.045), 1, metres(0.045)), new THREE.Vector3(0, 1, 0), new THREE.Vector3()];

  const [lit, clear] = [new THREE.Color(0xff3b1f), new THREE.Color(0xffffff)];

  return {
    draw(now) {
      gallery.lanes.lights.forEach((one, i) => {
        const lamp = lamps[i];
        const at = poolAt(one, now.time);
        const on = placeAt(gallery, at, metres(0.025));
        const hook = placeAt(gallery, one, gallery.hangs);
        // The chain points at the middle of its pool.
        down.set(on.x - hook.x, on.y - hook.y, on.z - hook.z);
        const far = down.length();
        down.divideScalar(far);
        lamp.chain.position.set(hook.x, hook.y, hook.z);
        lamp.chain.quaternion.setFromUnitVectors(up, spare.copy(down).negate());
        lamp.chain.scale.set(1, CHAIN, 1);
        for (const part of [lamp.frame, lamp.glass]) {
          part.position.set(hook.x + down.x * CHAIN, hook.y + down.y * CHAIN, hook.z + down.z * CHAIN);
          part.quaternion.copy(lamp.chain.quaternion);
        }
        lamp.pool.position.set(on.x, on.y, on.z);
        lamp.pool.scale.set(one.pool * now.size, 1, one.pool * now.size);
        lamp.cone.position.copy(lamp.frame.position);
        lamp.cone.quaternion.copy(lamp.chain.quaternion);
        lamp.cone.scale.set(one.pool * now.size, far - CHAIN, one.pool * now.size);
        (lamp.pool.material as THREE.MeshBasicMaterial).color.setHex(now.caught !== undefined ? 0xff5a2a : 0xffb64a);
      });
      const isAiming = !now.dash && now.caught === undefined && !now.isAcross;
      mark.visible = ring.visible = dots.visible = isAiming;
      if (!isAiming) return;
      const { fox, aims } = now;
      const to = placeAt(gallery, aims);
      const turn = yaw - Math.atan2(aims.side - fox.side, aims.far - fox.far);
      mark.position.set(to.x, to.y, to.z);
      mark.rotation.y = turn;
      ring.position.set(to.x, to.y + metres(0.03), to.z);
      ring.scale.setScalar(metres(now.isHeld ? 0.27 : 0.33));
      markMaterial.opacity = now.isHeld ? 0.95 : 0.4;
      const long = Math.hypot(aims.far - fox.far, aims.side - fox.side);
      dots.count = 0;
      for (let far = metres(0.5); far < long - metres(0.3) && dots.count < DOTS; far += metres(0.24)) {
        const k = far / long;
        const on = { far: fox.far + (aims.far - fox.far) * k, side: fox.side + (aims.side - fox.side) * k };
        const at = placeAt(gallery, on, metres(0.03));
        dots.setColorAt(dots.count, darkness(gallery.lanes.lights, on, now.time, now.size) < 0 ? lit : clear);
        dots.setMatrixAt(dots.count++, matrix.compose(spare.set(at.x, at.y, at.z), none, small));
      }
      dots.instanceMatrix.needsUpdate = true;
      if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    },
    dispose() {
      own.removeFromParent();
      dots.dispose();
      for (const one of made) one.dispose();
    },
  };
}
