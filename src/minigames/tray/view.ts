// The drawing of Dog's tray on the minigame's stage: the shield under her with the loot on it, the jars and barrels on the way,
// arrows before the bends, sparks and dust.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { setLid } from '../../castle/lid';
import { chevronShape, jarShape, pipShape, puffShape, shardShape } from '../../props/bargeThings';
import { barrelsShape } from '../../props/pushThings';
import { LOOT_SHAPES, shieldShape } from '../../props/trayThings';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { at } from './course';
import { PACE, WINDS } from './measures';
import type { TrayRun } from './run';

export interface TrayView { draw(run: TrayRun, body: { x: number; y: number; z: number; yaw: number }, lift: number, looks: number): void; dispose(): void }

const JAR_SIZE = metres(0.62);
const BARRELS_SIZE = metres(0.86);
const BITS = 10;
const GRAVITY = metres(9.8);
const PUFFS = 26;
const PUFF_LASTS = 0.55;
/** Where each piece of loot rides, behind her and beside her, in metres. */
const RIDES = [[-0.24, 0.24], [0.22, 0.26], [0, 0.34], [-0.33, 0], [0.33, 0.02]] as const;
/** Of what stands on the way, only what is so far ahead of her and behind, and no further up or down, is drawn: beyond that the castle is not seen either. */
const NEAR = { ahead: metres(17), behind: metres(6), high: metres(1.6) } as const;
/** An arrow so far apart, before and through a bend; in the first rounds all along. */
const ARROWS = 1.1;

/** The castle is cut away round her: nothing higher than a knee stands between her and the eye, nor anything higher than walls over her. */
const CUT = { side: metres(9), near: metres(7), far: metres(16), knee: metres(0.55), walls: metres(1.7), over: metres(7) } as const;
function cutAway({ x, y, z }: { x: number; y: number; z: number }, lift: number, looks: number) {
  const away = { x: -Math.sin(looks), z: -Math.cos(looks) };
  const round = { left: -CUT.side, right: CUT.side, near: -CUT.near, far: CUT.far };
  setLid(lift <= 0 ? undefined : { origin: { x, y, z }, right: { x: -away.z, z: away.x }, away, board: round, room: { left: -60, right: 60, near: -60, far: 60 }, knee: CUT.over + (CUT.knee - CUT.over) * lift, walls: CUT.over + (CUT.walls - CUT.over) * lift });
}
/** Dark ground under all of it, so that no sky shows where a room is not drawn. */
const UNDER = { reach: metres(90), below: metres(0.4), colour: 0x16130f } as const;

export function createTrayView({ group, carried }: MinigameStage, run: TrayRun): TrayView {
  const { course, things, round } = run;
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), carried);
  const meshes: THREE.Mesh[] = [];
  const own: THREE.Material[] = [material];
  const many = (shape: THREE.BufferGeometry, count: number, of: THREE.Material = material) => {
    const mesh = new THREE.InstancedMesh(shape, of, Math.max(1, count));
    mesh.count = count;
    mesh.frustumCulled = false;
    if (of !== material) own.push(of);
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const [matrix, place, turn, size, axis] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 1, 0)];
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, scale = 1) => mesh.setMatrixAt(i, matrix.compose(place.set(x, y, z), turn, size.setScalar(scale)));

  const jars = many(jarShape(JAR_SIZE), things.filter(({ kind }) => kind === 'jar').length);
  const stacks = things.filter(({ kind }) => kind === 'barrels');
  const barrels = many(barrelsShape(BARRELS_SIZE), stacks.length);
  // Arrows on the floor, the way it bends.
  const signs: number[] = [];
  for (let s = 2; s < course.length - 1; s += ARROWS) if (round <= 2 || Math.abs(at(course, s + 0.8).bend) > 0.4) signs.push(s);
  const arrows = many(chevronShape(metres(0.9)), signs.length, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  const lowest = Math.min(...course.points.map(({ y }) => y));
  const ground = many(new THREE.CircleGeometry(UNDER.reach, 32).rotateX(-Math.PI / 2), 1, new THREE.MeshBasicMaterial({ color: UNDER.colour }));
  turn.identity();
  put(ground, 0, course.points[0].x, lowest - UNDER.below, course.points[0].z);
  const shield = many(shieldShape(), 1);
  const loot = LOOT_SHAPES.slice(0, run.pieces).map((shape) => many(shape(), 1));
  const shards = many(shardShape(JAR_SIZE), jars.count * BITS);
  const puffs = many(puffShape(), PUFFS, new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  const sparks = many(pipShape(metres(0.25)), 14, new THREE.MeshBasicMaterial({ color: 0xffc65a }));
  /** Her force, before she sets off. */
  const pips = many(pipShape(metres(1)), WINDS.length * 2, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }));
  pips.renderOrder = 5;
  const [dull, lit, night] = [new THREE.Color(0x6a4a30), new THREE.Color(0xffc648), new THREE.Color(0x1a120c)];
  const dust: { x: number; y: number; z: number; at: number }[] = [];

  return {
    draw(now, body, lift, looks) {
      cutAway(body, lift, looks);
      const { time, s, u, pace, aside, dropped, smashed, isDug, charge, isOff, wound, endedAt } = now;
      const here = at(course, s, u);
      const [sin, cos] = [Math.sin(body.yaw), Math.cos(body.yaw)];
      const [across, along] = [Math.cos(looks), -Math.sin(looks)];
      const isNear = (from: number, y: number) => from < s + NEAR.ahead && from > s - NEAR.behind && Math.abs(y - here.y) < NEAR.high;
      let [stacked, signed] = [0, 0];
      stacks.forEach(({ s: from, u: by }, i) => {
        const { x, y, z } = at(course, from, by);
        if (!isNear(from, y)) return;
        turn.setFromAxisAngle(axis, i * 1.7);
        put(barrels, stacked++, x, y, z);
      });
      for (const from of signs) {
        const { x, y, z, dx, dz, drop } = at(course, from);
        if (from < s || !isNear(from, y)) continue;
        turn.setFromEuler(euler.set(-Math.atan(drop), Math.atan2(-dx, -dz), 0));
        put(arrows, signed++, x, y + metres(0.035 + 0.12 * Math.min(1, Math.abs(drop) * 2)), z);
      }
      [barrels.count, arrows.count] = [stacked, signed];
      barrels.instanceMatrix.needsUpdate = arrows.instanceMatrix.needsUpdate = true;
      // The shield, tipped as the way is steep, and rattling.
      const rattle = isOff && endedAt === undefined ? (0.02 + 0.05 * Math.min(1, Math.abs(here.drop))) * Math.sin(time * 47) : 0;
      const lean = Math.max(-0.35, Math.min(0.35, aside * -0.12));
      euler.set(-Math.atan(here.drop) * 0.8 + rattle, body.yaw, lean + rattle * 0.6);
      turn.setFromEuler(euler);
      const spin = turn.clone();
      put(shield, 0, body.x, body.y, body.z);
      shield.instanceMatrix.needsUpdate = true;
      // The loot on it, and what has fallen off, bouncing away behind.
      loot.forEach((mesh, i) => {
        const fell = dropped[run.pieces - 1 - i];
        if (!fell) {
          const [x, z] = [metres(RIDES[i][0]), metres(RIDES[i][1])];
          const jolt = isOff && endedAt === undefined ? metres(0.015) * Math.abs(Math.sin(time * 31 + i * 2)) * Math.min(1.5, pace / PACE.cruise) : 0;
          turn.copy(spin);
          const offset = place.set(x, metres(0.09) + jolt, z).applyQuaternion(spin).clone();
          put(mesh, 0, body.x + offset.x, body.y + offset.y, body.z + offset.z);
        } else {
          const t = time - fell.at;
          const from = at(course, fell.s + Math.min(1, t) * fell.pace * 0.45, fell.u + (i % 2 ? 0.25 : -0.25) * Math.min(1, t * 1.6));
          const flying = Math.max(0, 0.35 * t * metres(4) - GRAVITY * t * t * 0.4, t < 1.2 ? metres(0.18) * Math.abs(Math.sin(t * 7)) * (1.2 - t) : 0);
          turn.setFromEuler(euler.set(t < 1.2 ? t * 11 : 1.5, i, 0));
          put(mesh, 0, from.x, from.y + flying + metres(0.06), from.z);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
      // The jars, and the bits of those she went through.
      let [standing, used] = [0, 0];
      things.forEach((thing, i) => {
        if (thing.kind !== 'jar') return;
        const { x, y, z, dx, dz } = at(course, thing.s, thing.u);
        if (!isNear(thing.s, y)) return;
        const gone = smashed.get(i);
        if (!gone) {
          turn.setFromAxisAngle(axis, i * 2.1);
          put(jars, standing++, x, y, z);
          return;
        }
        const t = time - gone.at;
        if (t > 4) return;
        const rng = createRng(i * 97 + 5);
        for (let k = 0; k < BITS; k++) {
          const [on, side, vy, up] = [gone.pace * (0.3 + rng() * 0.75), (rng() - 0.5) * metres(5), metres(1.4 + rng() * 3.4), metres(0.4) * rng()];
          const lands = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * up)) / GRAVITY;
          const k2 = Math.min(t, lands);
          turn.setFromAxisAngle(axis, k).multiply(new THREE.Quaternion().setFromAxisAngle(place.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), (rng() - 0.5) * 26 * k2));
          put(shards, used++, x + (dx * on - dz * side) * k2, y + Math.max(metres(0.03), up + vy * k2 - GRAVITY * k2 * k2 / 2), z + (dz * on + dx * side) * k2, 0.8 + rng() * 0.6);
        }
      });
      jars.count = standing;
      shards.count = used;
      jars.instanceMatrix.needsUpdate = shards.instanceMatrix.needsUpdate = true;
      // Dust behind her, thick where her paws are dug in; and sparks once she is wound up on a bend.
      if ((isOff && endedAt === undefined || wound !== undefined) && time - (dust.at(-1)?.at ?? -1) > (isDug ? 0.03 : 0.08)) {
        const by = Math.sin(time * 91) * metres(0.3);
        dust.push({ x: body.x + sin * metres(0.4) + cos * by, y: body.y, z: body.z + cos * metres(0.4) - sin * by, at: time });
      }
      while (dust.length > PUFFS || (dust.length && time - dust[0].at > PUFF_LASTS)) dust.shift();
      puffs.count = dust.length;
      dust.forEach((puff, i) => {
        const k = (time - puff.at) / PUFF_LASTS;
        turn.setFromEuler(euler.set(-0.9, looks, 0));
        put(puffs, i, puff.x, puff.y + metres(0.08 + 0.3 * k), puff.z, (0.15 + 0.4 * k) * Math.min(1, (1 - k) * 2.5));
      });
      puffs.instanceMatrix.needsUpdate = true;
      sparks.count = isDug && charge > 0.15 ? Math.ceil(14 * charge) : 0;
      turn.identity();
      for (let i = 0; i < sparks.count; i++) {
        const k = (time * 5 + i * 0.37) % 1;
        const by = metres(0.36) * (i % 2 ? 1 : -1);
        put(sparks, i, body.x + cos * by + sin * metres(0.2 + 0.7 * k), body.y + metres(0.05 + 0.5 * k * (1 - k) * 2 * (0.5 + (i % 3) / 2)), body.z - sin * by + cos * metres(0.2 + 0.7 * k), 0.35 + (1 - k) * 0.5 * charge);
      }
      sparks.instanceMatrix.needsUpdate = true;
      const isShown = wound !== undefined || (isDug && charge > 0.1);
      const force = wound !== undefined ? now.force : charge * WINDS.length;
      pips.count = isShown ? WINDS.length * 2 : 0;
      if (isShown) for (let i = 0; i < WINDS.length; i++) for (const [k, by, colour] of [[i, 0.55, night], [WINDS.length + i, 0, force >= i + 1 - 1e-6 ? lit : dull]] as const) {
        const c = metres((i - 1.5) * (lift > 0 ? 0.3 : 0.14));
        put(pips, k, body.x + across * c, body.y + metres(lift > 0 ? 1.5 : 1.35), body.z + along * c, (0.75 + by * 0.6) * (lift > 0 ? 1 : 0.45));
        pips.setColorAt(k, colour);
      }
      pips.instanceMatrix.needsUpdate = true;
      if (pips.instanceColor) pips.instanceColor.needsUpdate = true;
      group.updateMatrixWorld(true);
    },
    dispose() {
      setLid(undefined);
      group.remove(...meshes);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh as THREE.InstancedMesh).dispose();
      }
      for (const one of own) one.dispose();
    },
  };
}
