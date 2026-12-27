// The drawing of Dog's tug on the minigame's stage: the ham between the two of them, the barricade behind him, a line on the
// floor for each, spots over each for how hard they pull, dust, and the planks as he goes through.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { barricadeShape, barShape, pipShape, plankShape, puffShape } from '../../props/bargeThings';
import { hamShape, lineShape } from '../../props/tugThings';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { STANDS } from './measures';
import { inFrom, type TugPlace } from './place';
import type { TugRun } from './tug';

type Spot3 = { readonly x: number; readonly y: number; readonly z: number };
/** Where each of them stands, in from the doorway, and the ham's two ends. */
export interface TugSpots { readonly him: Spot3; readonly her: Spot3; readonly ham: { readonly at: Spot3; readonly roll: number; readonly tilt: number } }
export interface TugView { draw(run: TugRun, spots: TugSpots): void; dispose(): void }

const PLANKS = 40;
const PUFFS = 26;
const PUFF_LASTS = 0.5;
const GRAVITY = metres(9.8);
const SPOTS = 4;

export function createTugView({ group, carried }: MinigameStage, place: TugPlace): TugView {
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), carried);
  const own: THREE.Material[] = [material];
  const meshes: THREE.Mesh[] = [];
  const add = <T extends THREE.Mesh>(mesh: T): T => {
    mesh.frustumCulled = false;
    meshes.push(mesh);
    group.add(mesh);
    if (mesh.material !== material) own.push(mesh.material as THREE.Material);
    return mesh;
  };
  const { out } = place;
  /** Facing z out through the doorway; and with x along the way in from it. */
  const across = Math.atan2(-out.x, -out.z);
  const inward = Math.atan2(out.z, -out.x);
  const size = metres(1);
  const barricade = add(new THREE.Mesh(barricadeShape(size), material));
  barricade.position.set(place.at.x, place.at.y, place.at.z);
  barricade.rotation.y = across;
  barricade.scale.set(place.wide / size, 1.25, 1);
  const bars = [0.38, 0.85].map((up) => {
    const bar = add(new THREE.Mesh(barShape(size), new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x8a6242 })));
    const { x, y, z } = inFrom(place, metres(0.09));
    bar.position.set(x, y + metres(up), z);
    bar.rotation.y = across;
    bar.scale.x = place.wide / size;
    return bar;
  });
  const ham = add(new THREE.Mesh(hamShape(), material));
  // The line he is to be pulled over, gold, and the one she must not be.
  const lines = [[STANDS.him + STANDS.shifts, 0xffc648], [STANDS.him + STANDS.apart - STANDS.shifts, 0xe8503a]].map(([far, colour]) => {
    const line = add(new THREE.Mesh(lineShape(metres(1.3)), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
    const { x, y, z } = inFrom(place, far);
    line.position.set(x, y + metres(0.03), z);
    line.rotation.y = inward;
    return line;
  });
  const many = (shape: THREE.BufferGeometry, count: number, of: THREE.Material = material) => add(new THREE.InstancedMesh(shape, of, count));
  const pips = many(pipShape(metres(0.85)), SPOTS * 4, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }));
  pips.renderOrder = 5;
  const planks = many(plankShape(size), PLANKS);
  const puffs = many(puffShape(), PUFFS, new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  const [dull, gold, red, night] = [new THREE.Color(0x6a4a30), new THREE.Color(0xffc648), new THREE.Color(0xe8503a), new THREE.Color(0x1a120c)];
  const rng = createRng(77);
  const bits = Array.from({ length: PLANKS }, () => ({ aside: (rng() - 0.5) * place.wide, up: metres(0.2 + rng() * 1.1), on: metres(1 + rng() * 4), side: metres((rng() - 0.5) * 4), rise: metres(1 + rng() * 3.5), spin: (rng() - 0.5) * 24, axis: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), size: 0.6 + rng() * 0.7 }));
  const [matrix, at, turn, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const dust: { x: number; y: number; z: number; at: number }[] = [];
  const { yaw } = place.camera;
  const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
  let heard = -1;

  return {
    draw(run, { him, her, ham: held }) {
      const { time, phase, through, charge, dug } = run;
      const crash = run.happenings.find(({ kind }) => kind === 'crash');
      barricade.visible = crash === undefined && !(phase === 'flies' && through > 0.55);
      for (const bar of bars) bar.visible = barricade.visible;
      for (const line of lines) line.visible = run.flungAt === undefined;
      ham.position.set(held.at.x, held.at.y, held.at.z);
      ham.rotation.set(0, inward, held.tilt);
      ham.rotateX(held.roll);
      // The planks, from when he meets the barricade.
      const since = barricade.visible ? 0 : phase === 'flies' ? (through - 0.55) * 0.75 : 0.34 + (time - (crash?.at ?? time));
      planks.count = barricade.visible ? 0 : PLANKS;
      if (planks.count) bits.forEach((bit, i) => {
        const lands = (bit.rise + Math.sqrt(bit.rise ** 2 + 2 * GRAVITY * bit.up)) / GRAVITY;
        const t = Math.min(since, lands);
        const spot = inFrom(place, -bit.on * t, bit.aside + bit.side * t);
        planks.setMatrixAt(i, matrix.compose(at.set(spot.x, spot.y + Math.max(metres(0.04), bit.up + bit.rise * t - GRAVITY * t * t / 2), spot.z), turn.setFromAxisAngle(bit.axis, bit.spin * t), scale.setScalar(bit.size)));
      });
      planks.instanceMatrix.needsUpdate = true;
      // Spots over each: hers gold as she is wound up; his red as he shows what is coming, all of them as he pulls.
      const his = phase === 'tells' ? Math.ceil(through * (run.isFeint ? 2 : 3)) : phase === 'pulls' ? 3 : phase === 'rages' ? Math.ceil(through * 4) : phase === 'heaves all' ? 4 : 0;
      const rows: { at: Spot3; up: number; lit: number; colour: THREE.Color; count: number }[] = [];
      if (dug !== undefined) rows.push({ at: her, up: metres(1.25), lit: Math.floor(charge * SPOTS + 1e-6), colour: gold, count: SPOTS });
      if (his > 0) rows.push({ at: him, up: metres(2.05), lit: his, colour: red, count: phase === 'rages' || phase === 'heaves all' ? 4 : 3 });
      let used = 0;
      for (const row of rows) for (const isBack of [true, false]) for (let i = 0; i < row.count; i++) {
        const c = metres((i - (row.count - 1) / 2) * 0.2);
        const isLit = i < row.lit;
        const throb = isLit && row.colour === red ? 1 + 0.25 * Math.abs(Math.sin(time * 14)) : 1;
        pips.setMatrixAt(used, matrix.compose(at.set(row.at.x + rx * c, row.at.y + row.up, row.at.z + rz * c), turn.identity(), scale.setScalar((isLit ? 1 : 0.7) * throb + (isBack ? 0.35 : 0))));
        pips.setColorAt(used++, isBack ? night : isLit ? row.colour : dull);
      }
      pips.count = used;
      pips.instanceMatrix.needsUpdate = true;
      if (pips.instanceColor) pips.instanceColor.needsUpdate = true;
      // Dust from whoever's feet are sliding.
      const puff = (spot: Spot3, aside: number) => dust.push({ x: spot.x + out.z * aside, y: spot.y, z: spot.z - out.x * aside, at: time });
      if ((phase === 'pulls' || phase === 'heaves all') && time - (dust.at(-1)?.at ?? -1) > 0.05) puff(dug === undefined ? her : dust.length % 2 ? her : him, Math.sin(time * 80) * metres(0.2));
      for (const { kind, number } of run.happenings) if (number > heard) {
        if (kind === 'heaves' || kind === 'over the line') for (const side of [-0.2, 0, 0.2]) puff(him, metres(side));
        if (kind === 'crash') for (const side of [-0.6, -0.3, 0, 0.3, 0.6]) puff(inFrom(place, metres(-0.2)), metres(side));
      }
      heard = run.happenings.at(-1)?.number ?? heard;
      while (dust.length > PUFFS || (dust.length && time - dust[0].at > PUFF_LASTS)) dust.shift();
      puffs.count = dust.length;
      dust.forEach((one, i) => {
        const k = (time - one.at) / PUFF_LASTS;
        puffs.setMatrixAt(i, matrix.compose(at.set(one.x, one.y + metres(0.08 + 0.35 * k), one.z), turn.setFromEuler(euler.set(0, yaw, 0)), scale.setScalar((0.3 + 0.7 * k) * Math.min(1, (1 - k) * 2.5))));
      });
      puffs.instanceMatrix.needsUpdate = true;
      group.updateMatrixWorld(true);
    },
    dispose() {
      group.remove(...meshes);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
      for (const one of own) one.dispose();
    },
  };
}
