// The drawing of balancing: the beam or the ledge, the pole in Fox's paws, which tips as Fox does and reddens before a gust,
// and the gust itself. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { createRng } from '../../rng';
import { lanternFrame, lanternGlass } from '../../props/shotTargets';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { BalanceRun } from './balance';
import { BEAM, LEDGE } from './measures';
import type { Course } from './place';

export interface BalanceView { draw(run: BalanceRun, seconds: number, paws: { x: number; y: number; z: number }): void; dispose(): void }

const STREAKS = 34;
const POLE = metres(1.9);

export function createBalanceView({ group, carried }: MinigameStage, course: Course): BalanceView {
  const own = new THREE.Group();
  group.add(own);
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => { made.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D = own) => {
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const lit = (color: number, emissive: number) => keep(lightByCarried(new THREE.MeshLambertMaterial({ color, emissive, flatShading: true }), carried));
  const [oak, stone, iron] = [lit(0x8a5a30, 0x24160a), lit(0xd9d2c4, 0x2c2a26), lit(0x3a3a40, 0x101013)];
  const dark = keep(new THREE.MeshBasicMaterial({ color: 0x0b0a0c }));
  const glow = keep(new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false }));
  for (const { kind, from, to, out, isBuilt } of course.stretches) {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    const piece = add(new THREE.Group());
    piece.position.set((from.x + to.x) / 2, from.y, (from.z + to.z) / 2);
    piece.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
    if (kind === 'beam') {
      add(new THREE.Mesh(keep(new THREE.BoxGeometry(BEAM.wide, BEAM.thick, long + metres(0.2)).translate(0, -BEAM.thick / 2, 0)), oak), piece);
      // An iron strap here and there, by which one sees how fast one goes.
      const strap = keep(new THREE.BoxGeometry(BEAM.wide * 1.08, BEAM.thick * 1.04, metres(0.07)).translate(0, -BEAM.thick / 2, 0));
      for (let z = -long / 2 + metres(0.9); z < long / 2; z += metres(1.5)) add(new THREE.Mesh(strap, iron), piece).position.z = z;
      // An opening at each end, dark, with a stone round it: where one comes from, and where one goes.
      for (const end of [-1, 1]) {
        const frame = add(new THREE.Mesh(keep(new THREE.BoxGeometry(metres(1.05), metres(1.65), metres(0.1)).translate(0, metres(0.78), 0)), stone), piece);
        frame.position.z = end * (long / 2 - metres(0.03));
        const hole = add(new THREE.Mesh(keep(new THREE.BoxGeometry(metres(0.8), metres(1.45), metres(0.04)).translate(0, metres(0.74), 0)), dark), piece);
        hole.position.z = end * (long / 2 - metres(0.075));
      }
    } else if (!isBuilt) {
      const side = Math.sign(out!.x * Math.cos(piece.rotation.y) - out!.z * Math.sin(piece.rotation.y));
      add(new THREE.Mesh(keep(new THREE.BoxGeometry(LEDGE.deep, LEDGE.thick, long + metres(1.2)).translate(side * (LEDGE.deep / 2 - LEDGE.off), -LEDGE.thick / 2, 0)), stone), piece);
      const corbel = keep(new THREE.BoxGeometry(LEDGE.deep * 0.7, metres(0.2), metres(0.16)).translate(side * (LEDGE.deep * 0.35 - LEDGE.off), -LEDGE.thick - metres(0.1), 0));
      for (let z = -long / 2; z <= long / 2 + 0.01; z += long / Math.round(long / metres(1.2))) add(new THREE.Mesh(corbel, stone), piece).position.z = z;
    }
    // Where it goes to, to be seen from its beginning: a small lantern standing at its end.
    const end = add(new THREE.Group(), piece);
    end.position.set(0, to.y - from.y + metres(0.17), long / 2 - metres(0.12));
    add(new THREE.Mesh(keep(lanternFrame(metres(0.1))), iron), end);
    add(new THREE.Mesh(keep(lanternGlass(metres(0.1))), glow), end);
  }

  const [calm, red] = [new THREE.Color(0x6a4a1c), new THREE.Color(0xe0401a)];
  const wood = lit(0xe8c78a, 0x6a4a1c);
  const pole = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.018), metres(0.018), POLE, 7).rotateZ(Math.PI / 2)), wood));
  const knob = keep(new THREE.SphereGeometry(metres(0.05), 8, 6));
  for (const side of [-1, 1]) add(new THREE.Mesh(knob, wood), pole).position.x = side * (POLE / 2);

  const wind = keep(new THREE.MeshBasicMaterial({ color: 0xf2efe6, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const streaks = add(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, metres(0.008), metres(0.008))), wind, STREAKS));
  const rng = createRng(course.seed + 5);
  const flying = Array.from({ length: STREAKS }, () => ({ along: rng() * 8 - 2.5, up: rng() * 2 - 0.5, k: rng(), long: 0.25 + rng() * 0.5, pace: 0.8 + rng() * 0.5 }));
  const [matrix, turn, size, spare, Y] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];

  return {
    draw(now, seconds, paws) {
      const { from, to } = course.stretches[now.on];
      const yaw = Math.atan2(-(to.x - from.x), -(to.z - from.z));
      pole.visible = now.hangs === undefined && !now.isAcross;
      const { x, y, z } = now.at;
      const low = now.isUp ? 0 : metres(0.12);
      // Before the chest, and between the paws where they are.
      const high = Number.isFinite(paws.y) && Math.abs(paws.y - y) < 1 && now.isUp ? paws.y : y + metres(now.isUp ? 0.85 : 0.1);
      pole.position.set(x - Math.sin(yaw) * metres(0.3), Math.max(y + low, high), z - Math.cos(yaw) * metres(0.3));
      // Along a wall it is held short, by one end.
      const { out } = course.stretches[now.on];
      pole.scale.x = out ? 0.5 : 1;
      if (out) pole.position.add(spare.set(out.x, 0, out.z).multiplyScalar(metres(0.3)));
      pole.rotation.set(0, yaw, -now.lean * 0.75, 'YXZ');
      const { nears, blows, way } = now.gust;
      wood.emissive.copy(calm).lerp(red, nears);

      wind.opacity = 0.16 * nears + 0.45 * blows;
      streaks.visible = nears > 0;
      if (!streaks.visible) return;
      const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      turn.setFromAxisAngle(Y, yaw);
      flying.forEach((one, i) => {
        one.k = (one.k + seconds * one.pace * (0.5 + 1.6 * blows)) % 1;
        const across = way * (one.k * 6 - 3);
        matrix.compose(spare.set(x - Math.sin(yaw) * one.along + right.x * across, y + one.up, z - Math.cos(yaw) * one.along + right.z * across), turn, size.set(one.long * (0.6 + blows), 1, 1));
        streaks.setMatrixAt(i, matrix);
      });
      streaks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      own.removeFromParent();
      streaks.dispose();
      for (const one of made) one.dispose();
    },
  };
}
