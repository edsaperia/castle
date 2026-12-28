// The drawing of the kit: his rope with its hook while he has it, and a small sign where the hook would hold.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { hookShape, ropeShape } from '../../props/playThings';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { STRUNG } from '../../castle/features/ropes';
import type { Kit } from './kit';
import { drawnReach, isReaching } from './words';

type Place = { readonly x: number; readonly y: number; readonly z: number };
/** The rope across is drawn in so many. */
const PIECES = 13;
/** The ring where the hook would hold, and the same as he whirls it far enough. */
const [BLUE, GREEN] = [0x8fd8ff, 0x8dff9a];
/** The hook goes round at his side so many times a second, so far out from his paws. */
const WHIRL = { turns: 1.7, wide: metres(0.75) } as const;
/** The dashes are so many times as thick as a rope is made, to be told from stone. */
const POINTED = 5.5;
export interface KitView { draw(kit: Kit, paws: Place): void; dispose(): void }

export function createKitView({ group, carried }: MinigameStage): KitView {
  const root = new THREE.Group();
  group.add(root);
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2c1c }), carried);
  const [line, hook] = [ropeShape(), hookShape()];
  const thrownRope = { rope: new THREE.Mesh(line, material), end: new THREE.Mesh(hook, material) };
  thrownRope.rope.frustumCulled = thrownRope.end.frustumCulled = false;
  root.add(thrownRope.rope, thrownRope.end);
  // The rope across, in pieces for it to hang slack.
  const pieces = Array.from({ length: PIECES }, () => new THREE.Mesh(line, material));
  const far = new THREE.Mesh(hook, material);
  for (const one of [...pieces, far]) one.frustumCulled = false;
  root.add(...pieces, far);
  function across({ rope, thrown, tight, reach: has = 1 }: NonNullable<Kit['across']>, near: Place, paws: Place, isAimed: boolean, isDrawnIn: boolean) {
    const [{ at: a }, { at: b }] = rope.ends;
    const isFirst = Math.hypot(a.x - near.x, a.z - near.z) < Math.hypot(b.x - near.x, b.z - near.z);
    const [end0, to] = isFirst ? [a, b] : [b, a];
    // Aimed, the line is where it will lie; thrown, it is in his paws until it is tight.
    const from = isAimed ? end0 : paws;
    const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    // As far as the hook has reach for, and no further than the far end.
    const reach = drawnReach(has) * (isAimed ? 1 : thrown);
    // Thrown, it goes over in an arc; held, it hangs until it is pulled tight.
    // Too short, it hangs into the gap from his paws as he draws it in.
    const drop = isDrawnIn ? metres(3) * thrown * Math.min(1, (1 - thrown) * 5) : 0;
    const bow = isAimed || isDrawnIn ? 0 : thrown < 1 ? long * 0.16 * (1 - thrown) : -long * 0.16 * Math.max(0, 1 - tight);
    const at = (k: number): Place => ({ x: from.x + (to.x - from.x) * k * reach, y: from.y + (to.y - from.y) * k * reach + bow * 4 * k * (1 - k) - drop * k * k, z: from.z + (to.z - from.z) * k * reach });
    pieces.forEach((one, i) => {
      // Only aimed at, it is a line of dashes.
      one.visible = !isAimed || i % 2 === 0;
      lay(one, at((i + 1) / PIECES), at(i / PIECES), isAimed ? POINTED : STRUNG);
    });
    far.visible = !isAimed;
    const end = at(1);
    far.position.set(end.x, end.y, end.z);
    far.quaternion.copy(pieces[PIECES - 1].quaternion);
    far.scale.setScalar(1.6);
  }
  function pointing({ to, reach: has = 1 }: NonNullable<Kit['points']>, from: Place) {
    const reach = drawnReach(has);
    const at = (k: number): Place => ({ x: from.x + (to.x - from.x) * k * reach, y: to.y, z: from.z + (to.z - from.z) * k * reach });
    pieces.forEach((one, i) => { one.visible = i % 2 === 0; lay(one, at((i + 1) / PIECES), at(i / PIECES), POINTED); });
  }
  const sign = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 28), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  sign.renderOrder = 8;
  sign.onBeforeRender = (_renderer, _scene, camera) => { sign.quaternion.copy(camera.quaternion); sign.updateMatrixWorld(); sign.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sign.matrixWorld); };
  root.add(sign);
  const [up, way] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
  function lay(rope: THREE.Mesh, from: Place, to: Place, thick = 2) {
    way.set(from.x - to.x, from.y - to.y, from.z - to.z);
    const long = Math.max(1e-3, way.length());
    rope.position.set(to.x, to.y, to.z);
    rope.quaternion.setFromUnitVectors(up, way.divideScalar(long));
    rope.scale.set(thick, long, thick);
  }
  function hang({ rope, end }: typeof thrownRope, from: Place | undefined, to: Place | undefined) {
    rope.visible = end.visible = from !== undefined && to !== undefined;
    if (!from || !to) return;
    lay(rope, from, to);
    end.position.set(from.x, from.y, from.z);
    end.quaternion.copy(rope.quaternion);
    end.scale.setScalar(1.6);
  }
  return {
    draw(kit, paws) {
      const { rope, hold, next, doing, time, since } = kit;
      // Thrown, it goes out from his paws to where it holds.
      const thrown = doing === 'swings' ? Math.min(1, (time - since) / 0.22) : 1;
      hang(thrownRope, rope && { x: paws.x + (rope.anchor.x - paws.x) * thrown, y: paws.y + (rope.anchor.y - paws.y) * thrown + Math.sin(Math.PI * thrown) * metres(0.6), z: paws.z + (rope.anchor.z - paws.z) * thrown }, paws);
      for (const one of [...pieces, far]) one.visible = false;
      // Sent to throw to one place, the line is there whichever way he points.
      if (kit.points && !kit.across) pointing(kit.points, kit.at);
      if (kit.across) across(kit.across, kit.at, paws, doing === 'aims across', doing === 'draws in');
      // Whirled, it goes round at his side.
      if (doing === 'aims across' && (kit.across?.reach ?? kit.points?.reach) !== undefined) {
        const round = time * WHIRL.turns * 2 * Math.PI;
        const [on, over] = [Math.cos(round) * WHIRL.wide, Math.sin(round) * WHIRL.wide];
        hang(thrownRope, { x: paws.x - Math.sin(kit.yaw) * on, y: paws.y + over, z: paws.z - Math.cos(kit.yaw) * on }, paws);
      }
      sign.visible = hold !== undefined;
      if (kit.points && !kit.across) {
        const { goal } = kit.points;
        sign.visible = true;
        sign.position.set(goal.x, goal.y, goal.z);
        sign.scale.setScalar(metres(0.34));
        const drawn = sign.material as THREE.MeshBasicMaterial;
        drawn.color.setHex(BLUE);
        drawn.opacity = 0.7;
      }
      if (doing === 'aims across' && kit.across) {
        const { ends: [{ at: a }, { at: b }] } = kit.across.rope;
        const end = Math.hypot(a.x - kit.at.x, a.z - kit.at.z) > Math.hypot(b.x - kit.at.x, b.z - kit.at.z) ? a : b;
        sign.visible = true;
        sign.position.set(end.x, end.y, end.z);
        // Green, and larger, while it would catch.
        const isNow = isReaching(kit);
        sign.scale.setScalar(metres(isNow ? 0.5 : 0.34 + 0.04 * Math.sin(time * 9)));
        const drawn = sign.material as THREE.MeshBasicMaterial;
        drawn.color.setHex(isNow ? GREEN : BLUE);
        drawn.opacity = 0.95;
      }
      if (hold) {
        (sign.material as THREE.MeshBasicMaterial).color.setHex(BLUE);
        sign.position.set(hold.x, hold.y, hold.z);
        const isNow = next === 'hook';
        sign.scale.setScalar(metres(isNow ? 0.34 + 0.04 * Math.sin(time * 9) : 0.2));
        (sign.material as THREE.MeshBasicMaterial).opacity = isNow ? 0.95 : 0.4;
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      root.removeFromParent();
      for (const one of [line, hook, sign.geometry]) one.dispose();
      for (const one of [material, sign.material as THREE.Material]) one.dispose();
    },
  };
}

export interface MarksView { draw(at: Place | undefined, time: number): void; dispose(): void }
/** Where he is to go: a ring about it that breathes, seen through stone, as large in the picture from far off as from near. */
export function createMarksView({ group }: MinigameStage): MarksView {
  const material = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36), material);
  ring.renderOrder = 8;
  ring.frustumCulled = false;
  let breath = 1;
  ring.onBeforeRender = (_renderer, _scene, camera) => {
    const far = camera.position.distanceTo(ring.position);
    ring.quaternion.copy(camera.quaternion);
    ring.scale.setScalar(Math.max(metres(0.9), far * 0.05) * breath);
    ring.updateMatrixWorld();
    ring.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, ring.matrixWorld);
  };
  group.add(ring);
  return {
    draw(at, time) {
      ring.visible = at !== undefined;
      if (at) ring.position.set(at.x, at.y + metres(0.6), at.z);
      breath = 1 + 0.08 * Math.sin(time * 4);
    },
    dispose() {
      ring.removeFromParent();
      ring.geometry.dispose();
      material.dispose();
    },
  };
}
