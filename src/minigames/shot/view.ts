// The drawing of the shot: its marks on their brackets, what becomes of each, the bolts and their trails, and splinters.
// It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { boltShape } from '../../props/playThings';
import { crumb } from '../../props/climbingHolds';
import { bell } from '../../props/bell';
import { bracket, chain, cord, lanternFrame, lanternGlass, sack } from '../../props/shotTargets';
import { sub, type Vec } from '../../play/vec';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { ROPE, SACK_FALLS, SIZES } from './measures';
import { BRACKET } from './place';
import type { ShotRun } from './shot';

export interface ShotView { draw(run: ShotRun, seconds: number): void; dispose(): void }

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const CRUMBS = 40;
/** How long a bolt's trail is seen. */
const TRAIL = 0.7;

function glowPicture(): THREE.Texture {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r) ** 2)], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createShotView({ group, carried }: MinigameStage, run: ShotRun): ShotView {
  const own = new THREE.Group();
  group.add(own);
  const lit = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2a2118 }), carried);
  // What is not a light itself is a little brighter than the room, or it would be lost across it at night.
  const seen = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7a6238 }), carried);
  const map = glowPicture();
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D = own) => {
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const { marks } = run.range;
  const drawn = marks.map(({ kind, hook, out }) => {
    const arm = add(new THREE.Mesh(bracket(BRACKET), lit));
    arm.position.set(hook.x, hook.y, hook.z);
    arm.rotation.y = Math.atan2(out.x, out.z);
    const line = add(new THREE.Mesh(kind === 'rope' ? cord() : chain(), kind === 'rope' ? seen : lit));
    const thing = add(new THREE.Group());
    let glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined;
    let [glow, glint]: (THREE.Sprite | undefined)[] = [];
    if (kind === 'lantern') {
      add(new THREE.Mesh(lanternFrame(SIZES.lantern), lit), thing);
      glass = add(new THREE.Mesh(lanternGlass(SIZES.lantern), new THREE.MeshBasicMaterial({ color: 0xffd98a })), thing);
      glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffa640, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), thing);
      glow.scale.setScalar(metres(2));
    } else add(new THREE.Mesh(kind === 'bell' ? bell(SIZES.bell) : sack(), seen), thing);
    // A glint on the bell, for it is the furthest off.
    if (kind === 'bell') {
      glint = add(new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffe9b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), thing);
      glint.position.set(-SIZES.bell * 0.35, SIZES.bell * 0.15, SIZES.bell * 0.7);
    }
    // What is on the wall behind, so that a thing far off can be found.
    const pool = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color: kind === 'lantern' ? 0xff9b3a : 0xffe2b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: kind === 'lantern' ? 0.55 : 0.6, polygonOffset: true, polygonOffsetFactor: -2 })));
    pool.position.set(hook.x - out.x * (BRACKET - metres(0.03)), hook.y - metres(0.5), hook.z - out.z * (BRACKET - metres(0.03)));
    pool.rotation.y = arm.rotation.y;
    pool.scale.setScalar(metres(kind === 'lantern' ? 3.4 : 2.2));
    return { line, thing, glass, glow, glint, pool, spin: arm.rotation.y };
  });

  const bolts = add(new THREE.InstancedMesh(boltShape().scale(2, 2, 1.6), lit, 16));
  const trails = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(metres(0.03), metres(0.03), 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.6, depthWrite: false, fog: false }), 16));
  /** Where each bolt was loosed. */
  const from = new Map<number, { at: Vec; since: number }>();

  const crumbs = add(new THREE.InstancedMesh(crumb(), lit, CRUMBS));
  crumbs.setColorAt(0, new THREE.Color(1, 1, 1));
  const flying: { at: THREE.Vector3; way: THREE.Vector3; left: number; size: number; colour: THREE.Color }[] = [];
  const rng = createRng(3);
  const scatter = ({ x, y, z }: Vec, count: number, colour: number, pace = 1) => {
    for (let i = 0; i < count; i++) {
      if (flying.length >= CRUMBS) flying.shift();
      flying.push({ at: new THREE.Vector3(x, y, z), way: new THREE.Vector3((rng() - 0.5) * pace, rng() * pace, (rng() - 0.5) * pace), left: 1.3, size: 0.4 + rng() * 0.8, colour: new THREE.Color(colour) });
    }
  };
  const [matrix, place, turn, size, spare] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3()];
  let told = 0;
  const seenHit = marks.map(() => false);
  let time = 0;

  return {
    draw(now, seconds) {
      time += seconds;
      for (const one of now.happenings) {
        if (one.number <= told) continue;
        told = one.number;
        const bolt = now.quarrels.bolts.at(-1);
        if (one.kind === 'missed' && bolt) scatter(bolt.at, 16, 0xf0e2c0, 1.4);
      }
      marks.forEach((mark, i) => {
        const { line, thing, glass, glow, glint, pool, spin } = drawn[i];
        const middle = now.middle(i);
        const hit = now.hitAt[i];
        const since = hit === undefined ? -1 : now.time - hit;
        if (hit !== undefined && !seenHit[i]) {
          seenHit[i] = true;
          if (mark.kind === 'lantern') scatter(middle, 16, 0xffd98a, 1.8);
          if (mark.kind === 'rope') scatter(middle, 6, 0xb59a68);
        }
        const { hook, chain: long } = mark;
        const down = spare.set(middle.x - hook.x, middle.y - hook.y, middle.z - hook.z).normalize();
        turn.setFromUnitVectors(Y, down.clone().negate());
        line.position.set(hook.x, hook.y, hook.z);
        line.quaternion.copy(turn);
        line.scale.set(1, long, 1);
        if (mark.kind === 'rope') {
          // Cut, the sack falls with the rope below the cut, and what is above it springs up.
          const drop = since < 0 ? 0 : SACK_FALLS * since * since;
          if (since >= 0) line.scale.y = Math.max(long * 0.25, long / 2 - ROPE * 0.2);
          thing.position.set(hook.x + down.x * long, hook.y + down.y * long - drop, hook.z + down.z * long);
          thing.visible = drop < metres(9);
        } else {
          thing.position.set(middle.x, middle.y, middle.z);
          // Struck, it swings about on its chain; the bell the most.
          const swing = since < 0 ? 0 : Math.sin(since * 9) * Math.exp(-since * 0.9) * (mark.kind === 'bell' ? 0.6 : 0.4);
          thing.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(Y, spin)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, swing));
        }
        if (glass && glow) {
          const flicker = 0.94 + 0.05 * Math.sin(time * 11 + i * 2);
          glass.material.color.setHex(since < 0 ? 0xffd98a : 0x17140f);
          glow.visible = since < 0;
          glow.material.opacity = 0.85 * flicker;
          (pool.material as THREE.MeshBasicMaterial).opacity = 0.55 * flicker;
        }
        if (glint) {
          glint.visible = since < 0;
          glint.scale.setScalar(SIZES.bell * (1.5 + 0.9 * Math.max(0, Math.sin(time * 2.6)) ** 6));
        }
        // The light goes out of the wall as the lantern does, and off a mark that is done with.
        pool.visible = since < 0;
      });

      bolts.count = trails.count = 0;
      for (const bolt of now.quarrels.bolts) {
        if (!from.has(bolt.id)) from.set(bolt.id, { at: { ...now.camera, y: now.camera.y - metres(0.25) }, since: time });
        const start = from.get(bolt.id)!;
        const way = place.set(bolt.velocity.x, bolt.velocity.y, bolt.velocity.z);
        if (way.lengthSq() < 1e-12) way.set(0, 0, -1);
        turn.setFromUnitVectors(Z, way.normalize().negate());
        bolts.setMatrixAt(bolts.count++, matrix.compose(spare.set(bolt.at.x, bolt.at.y, bolt.at.z), turn, size.set(1, 1, 1)));
        if (time - start.since < TRAIL) {
          const to = sub(bolt.at, start.at);
          const far = Math.hypot(to.x, to.y, to.z) || 1;
          turn.setFromUnitVectors(Y, place.set(to.x / far, to.y / far, to.z / far));
          const thin = 1 - (time - start.since) / TRAIL;
          trails.setMatrixAt(trails.count++, matrix.compose(spare.set((bolt.at.x + start.at.x) / 2, (bolt.at.y + start.at.y) / 2, (bolt.at.z + start.at.z) / 2), turn, size.set(thin, far, thin)));
        }
      }
      bolts.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true;

      crumbs.count = 0;
      for (const one of flying) {
        one.left -= seconds;
        one.way.y -= 4.9 * seconds;
        one.at.addScaledVector(one.way, seconds);
        if (one.left <= 0) continue;
        crumbs.setColorAt(crumbs.count, one.colour);
        crumbs.setMatrixAt(crumbs.count++, matrix.compose(one.at, turn.identity(), size.setScalar(one.size * Math.min(1, one.left * 3))));
      }
      while (flying.length && flying[0].left <= 0) flying.shift();
      crumbs.instanceMatrix.needsUpdate = true;
      if (crumbs.instanceColor) crumbs.instanceColor.needsUpdate = true;
    },
    dispose() {
      own.removeFromParent();
      own.traverse((one) => {
        if (one instanceof THREE.Sprite) one.material.dispose();
        if (!(one instanceof THREE.Mesh)) return;
        one.geometry.dispose();
        if (one.material !== lit && one.material !== seen) (one.material as THREE.Material).dispose();
        if (one instanceof THREE.InstancedMesh) one.dispose();
      });
      lit.dispose();
      seen.dispose();
      map.dispose();
    },
  };
}
