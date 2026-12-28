// The drawing of the long shot: the great crossbow, the ribbons that tell the wind, the post with its board and lantern, the
// line that goes with the bolt, the umbrella that opens as it is across, and the spyglass's own dark edge.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { sub, type Vec } from '../../play/vec';
import { longShotShape, umbrellaShape } from '../../props/longShot';
import { lanternFrame, lanternGlass } from '../../props/shotTargets';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { placeOf, type LongRun } from './longshot';
import { LONG, POST, SHOULDER } from './measures';
import type { Range } from './place';

export interface LongShotView { draw(run: LongRun, seconds: number): void; dispose(): void }

const Z = new THREE.Vector3(0, 0, 1);
const RIBBON = { long: metres(1.6), wide: metres(0.09), parts: 12 } as const;
const LINE_PARTS = 40;

export function createLongShotView({ group, carried }: MinigameStage, range: Range, leaves = false): LongShotView {
  const own = new THREE.Group();
  group.add(own);
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => { made.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D = own) => {
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const { feet, mark, ground, round } = range;
  const seen = keep(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a3226 }), carried));
  const plain = (color: number, more: Partial<THREE.MeshBasicMaterialParameters> = {}) => keep(new THREE.MeshBasicMaterial({ color, fog: false, ...more }));

  // The bow on its two legs, which are 0.75 m long.
  const bow = add(new THREE.Group());
  bow.position.set(feet.x, feet.y + SHOULDER - metres(0.12), feet.z);
  const drawnBow = add(new THREE.Mesh(keep(longShotShape(1)), seen), bow);
  const looseBow = add(new THREE.Mesh(keep(longShotShape(0, 3)), seen), bow);
  // What its legs stand on: a barrel's end, for a parapet is as high as it happens to be.
  const stand = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.36), metres(0.34), SHOULDER - metres(0.85), 14).translate(0, (SHOULDER - metres(0.85)) / 2, 0)), keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0x7a5230, emissive: 0x1c1208, flatShading: true }), carried))));
  stand.position.set(feet.x, feet.y, feet.z);

  // The post: a board on it, white with a red middle, and a lantern over it.
  const { board } = LONG[round];
  const post = add(new THREE.Group());
  post.position.set(mark.x, ground, mark.z);
  post.rotation.y = Math.atan2(feet.x - mark.x, feet.z - mark.z);
  const high = mark.y - ground;
  add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.09), metres(0.12), POST.high + metres(0.9), 8).translate(0, (POST.high + metres(0.9)) / 2, -metres(0.1))), plain(0x4a3420)), post);
  for (const [size, colour, out] of [[1, 0xf2e6c8, 0], [0.66, 0xc23a24, 0.012], [0.3, 0xf2e6c8, 0.024]] as const) {
    const disc = add(new THREE.Mesh(keep(new THREE.CircleGeometry(board * size, 28)), plain(colour)), post);
    disc.position.set(0, high, metres(out));
  }
  const lamp = add(new THREE.Group(), post);
  lamp.position.set(0, POST.high + metres(0.75), metres(0.16));
  add(new THREE.Mesh(keep(lanternFrame(metres(0.2))), seen), lamp);
  add(new THREE.Mesh(keep(lanternGlass(metres(0.2))), plain(0xffd98a)), lamp);
  const map = keep(glow());
  const halo = add(new THREE.Sprite(keep(new THREE.SpriteMaterial({ map, color: 0xffa640, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))), lamp);
  halo.scale.setScalar(metres(5));

  // Ribbons: one by the bow, one half way in the spyglass's picture, and one at the post.
  const to = sub(mark, { ...feet, y: feet.y + SHOULDER });
  const right = new THREE.Vector3(-to.z, 0, to.x).normalize();
  const flat = new THREE.Vector3(to.x, 0, to.z).normalize();
  const red = plain(0xe4452a, { side: THREE.DoubleSide });
  const ribbons = [
    { at: new THREE.Vector3(feet.x, feet.y + SHOULDER + metres(0.75), feet.z).addScaledVector(flat, metres(1.6)).addScaledVector(right, metres(-0.9)), size: 0.55 },
    { at: new THREE.Vector3(mark.x, ground + POST.high + metres(1.9), mark.z).addScaledVector(right, metres(1.5)), size: 1.5 },
  ].map(({ at, size }) => {
    const shape = keep(new THREE.PlaneGeometry(1, 1, RIBBON.parts, 1));
    add(new THREE.Mesh(shape, red));
    // Down to the ground at the post, and to the parapet by the bow.
    const high = size > 1 ? at.y - ground : metres(0.9) * size;
    const pole = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.02) * size, metres(0.02) * size, high, 6)), plain(0x3a2a1a)));
    pole.position.copy(at).y -= high / 2;
    return { shape, at, size };
  });

  // The bolt, laid along its way; and open, once it is across.
  const bolt = add(new THREE.Mesh(keep(umbrellaShape().rotateZ(-0.08).rotateX(Math.PI / 2)), seen));
  const canopy = add(new THREE.Group());
  add(new THREE.Mesh(keep(new THREE.ConeGeometry(metres(0.62), metres(0.32), 9, 1, true).rotateX(-Math.PI / 2)), keep(lightByCarried(new THREE.MeshLambertMaterial({ color: 0x7a5aa8, emissive: 0x3a2858, side: THREE.DoubleSide, flatShading: true }), carried))), canopy);
  const line = add(new THREE.Mesh(keep(new THREE.BufferGeometry()), plain(0xe8d8b0)));
  const linePlaces = new Float32Array((LINE_PARTS + 1) * 4 * 3);
  line.geometry.setAttribute('position', new THREE.BufferAttribute(linePlaces, 3));
  line.geometry.setIndex(Array.from({ length: LINE_PARTS }, (_, i) => [0, 2].flatMap((k) => [i * 4 + k, i * 4 + k + 1, i * 4 + k + 4, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4])).flat());
  (line.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;

  const dots = add(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(metres(0.05), 6, 5)), plain(0xffffff, { transparent: true, opacity: 0.85, depthWrite: false }), 40));
  // The glass's dark edge, right before the eye, wholly dark all round it. It is drawn with what can be seen through,
  // and last of that, so that no glow beyond it, as the lantern's, comes over it.
  const edge = add(new THREE.Mesh(keep(new THREE.RingGeometry(0.052, 0.4, 48)), plain(0x050506, { depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, opacity: 1 })));
  const rim = add(new THREE.Mesh(keep(new THREE.RingGeometry(0.0505, 0.0525, 48)), plain(0x2f6a42, { depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, opacity: 1 })));
  edge.renderOrder = 20;
  rim.renderOrder = 21;
  const [matrix, turn, one, spare, way] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(), new THREE.Vector3()];
  let [time, blows] = [0, 0];

  const wave = ({ shape, at, size }: (typeof ribbons)[number]) => {
    const places = shape.getAttribute('position') as THREE.BufferAttribute;
    // Slack, it hangs; in a wind it streams out to the side.
    const out = Math.min(1, Math.abs(blows) * 1.5);
    const [x, y, z] = [at.x, at.y, at.z];
    for (let i = 0; i <= RIBBON.parts; i++) {
      const k = i / RIBBON.parts;
      const flutters = Math.sin(time * (4 + 9 * out) - k * 7) * k * (0.05 + 0.13 * out);
      const long = RIBBON.long * size;
      const [aside, down] = [Math.sign(blows) * k * long * Math.sin(out * 1.4), k * long * Math.cos(out * 1.4) - flutters * long * out];
      for (const edgeOf of [0, 1]) {
        const lift = (edgeOf - 0.5) * RIBBON.wide * size * 2;
        // As wide across the way it streams: up and down when it is out, side to side when it hangs.
        places.setXYZ(edgeOf * (RIBBON.parts + 1) + i, x + right.x * (aside + lift * (1 - out)) + flat.x * flutters * long, y - down + lift * out, z + right.z * (aside + lift * (1 - out)) + flat.z * flutters * long);
      }
    }
    places.needsUpdate = true;
  };

  return {
    draw(now, seconds) {
      time += seconds;
      blows += (now.wind - blows) * Math.min(1, seconds * 5);
      ribbons.forEach(wave);
      const { flown, camera } = now;
      bow.rotation.set(now.pitch, now.yaw, 0, 'YXZ');
      drawnBow.visible = !flown;
      looseBow.visible = flown !== undefined;
      halo.scale.setScalar(metres(5 + 0.3 * Math.sin(time * 9)));

      const isAtGlass = !flown && now.glass > 0.55;
      edge.visible = rim.visible = isAtGlass;
      if (isAtGlass) {
        way.set(-Math.sin(camera.yaw) * Math.cos(camera.pitch), Math.sin(camera.pitch), -Math.cos(camera.yaw) * Math.cos(camera.pitch));
        for (const part of [edge, rim]) {
          part.position.set(camera.x, camera.y, camera.z).addScaledVector(way, 0.11);
          part.rotation.set(camera.pitch, camera.yaw, 0, 'YXZ');
          part.scale.setScalar(1 + (1 - Math.min(1, (now.glass - 0.55) / 0.45)) * 1.5);
        }
      }

      dots.count = 0;
      for (const at of now.dots) {
        const far = Math.hypot(at.x - camera.x, at.y - camera.y, at.z - camera.z);
        // As large in the picture near by as far off, and none right before the eye.
        if (far < metres(1.5)) continue;
        dots.setMatrixAt(dots.count++, matrix.compose(spare.set(at.x, at.y, at.z), turn.identity(), one.setScalar(Math.min(1.6, 0.25 + far * 0.09))));
      }
      dots.instanceMatrix.needsUpdate = true;

      bolt.visible = line.visible = flown !== undefined;
      canopy.visible = false;
      if (!flown) return;
      const at = placeOf(flown, flown.gone);
      const before = placeOf(flown, Math.max(0, flown.gone - 0.02));
      way.set(at.x - before.x, at.y - before.y, at.z - before.z);
      if (way.lengthSq() < 1e-9) way.set(flown.way.x, flown.way.y, flown.way.z);
      way.normalize();
      turn.setFromUnitVectors(Z, spare.copy(way).negate());
      bolt.position.set(at.x, at.y, at.z);
      bolt.quaternion.copy(turn);
      if (flown.since !== undefined) {
        const opens = Math.min(1, flown.since * 5);
        canopy.visible = true;
        canopy.position.copy(bolt.position).addScaledVector(way, -metres(0.18));
        canopy.quaternion.copy(turn);
        canopy.scale.set(opens * (1 + 0.15 * Math.sin(Math.min(1, flown.since * 2.5) * Math.PI)), opens, 1);
      }
      // The line, from the bow to the bolt's crook: it hangs a little, and is pulled taut at the end.
      const from: Vec = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };
      const taut = flown.since === undefined ? 0 : flown.isHit ? Math.min(1, flown.since * 1.5) : -Math.min(1, flown.since);
      const long = Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z);
      for (let i = 0; i <= LINE_PARTS; i++) {
        const k = i / LINE_PARTS;
        const sags = 4 * k * (1 - k) * long * 0.045 * (1 - taut * 0.8);
        const [x, y, z] = [from.x + (at.x - from.x) * k, from.y + (at.y - from.y) * k - sags, from.z + (at.z - from.z) * k];
        const thick = metres(0.016) + 0.0035 * Math.hypot(x - camera.x, y - camera.y, z - camera.z);
        linePlaces.set([x, y - thick / 2, z, x, y + thick / 2, z, x - (right.x * thick) / 2, y, z - (right.z * thick) / 2, x + (right.x * thick) / 2, y, z + (right.z * thick) / 2], i * 12);
      }
      line.geometry.getAttribute('position').needsUpdate = true;
      // Taut across, it is the castle's rope from then on, and drawn as that.
      if (leaves && taut >= 1) line.visible = false;
    },
    dispose() {
      own.removeFromParent();
      dots.dispose();
      for (const part of made) part.dispose();
    },
  };
}

function glow(): THREE.Texture {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r) ** 2)], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
