// The drawing of Dog's ram: what shuts the doorway, stones or a door, as it gives and as it is left; the spots over it for
// how hard the next blow has to be, and over her for how hard hers is; and dust.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { looseWall } from '../../castle/looseWall';
import { hungAt, takeDown } from '../../castle/ownLeaves';
import { MARKS, markTexture } from '../../guards/view';
import { puffShape } from '../../props/bargeThings';
import { doorLeaf } from '../../props/doors';
import { strainSpots, type SpotRow } from '../../props/strain';
import { metres } from '../../scale';
import { ease } from '../../sums';
import { inFrom } from '../doorway';
import type { MinigameStage } from '../stage';
import { DOOR, FALLS, HARDEST } from './measures';
import type { RamPlace, Shut } from './place';
import type { RamRun } from './ram';

type Spot3 = { readonly x: number; readonly y: number; readonly z: number };
export interface RamView {
  draw(run: RamRun, her: Spot3): void;
  /** With nobody at it: as it was left, or out of the way. */
  idle(run: RamRun, isOpen: boolean): void;
  dispose(): void;
}

/** Stones in a row, each about so wide. */
const STONE = metres(0.42);
const LAMP = { strength: 1.1, high: metres(1.9), far: metres(1.5) } as const;
/** Stars over her head once she has gone at it too hard, the guards' own for one knocked out: how many, how wide they go round, how high, and how big. */
const STARS = { count: 3, wide: metres(0.3), up: metres(1.72), size: metres(0.26), turns: 4.5 } as const;
const PUFFS = 30;
const PUFF_LASTS = 0.7;
/** Everything has come to rest so long after, in seconds. */
const LATER = 60;

export function createRamView({ group, castle, carried, library, litAt }: MinigameStage, place: RamPlace, shut: Shut): RamView {
  const lit = <Own extends THREE.Material>(one: Own): Own => (litAt ? litAt(one, place.room, inFrom(place, metres(0.6))) : lightByCarried(one, carried));
  const meshes: THREE.Object3D[] = [];
  const own: THREE.Material[] = [];
  const add = <T extends THREE.Mesh>(mesh: T): T => {
    mesh.frustumCulled = false;
    meshes.push(mesh);
    group.add(mesh);
    own.push(mesh.material as THREE.Material);
    return mesh;
  };
  const { at, out, arch, wide } = place;
  /** With z in, towards her, and x to her right as she faces it. */
  const facing = Math.atan2(-out.x, -out.z);

  const picture = library?.get('Carved stone').map;
  const wall = shut === 'stones' && picture ? looseWall({ half: arch.width / 2, high: arch.top }, picture, library!.span('Carved stone'), Math.max(2, Math.round(arch.width / STONE))) : undefined;
  if (wall) {
    wall.mesh.material = lit(wall.mesh.material as THREE.Material);
    add(wall.mesh).position.set(at.x, at.y, at.z);
    wall.mesh.rotation.y = facing;
  }
  // The door, a leaf or a pair, hung shut; the castle's own is drawn here for as long as this is, and not where it stood.
  const taken = `ram ${place.room} ${place.beyond}`;
  const hung = shut === 'door' && library && place.door ? hungAt(place.door).flatMap(({ way, hand, leaves, isGrand, shut: from, open: to }) => {
    const leaf = doorLeaf(library, way, { leaves, hand, isGrand });
    if (!leaf) return [];
    const irons = new Map<THREE.Material, THREE.Material>();
    leaf.traverse((one) => {
      if (!(one instanceof THREE.Mesh)) return;
      const of = one.material as THREE.Material;
      if (!irons.has(of)) irons.set(of, lit(of.clone()));
      one.material = irons.get(of)!;
      one.frustumCulled = false;
    });
    own.push(...irons.values());
    const hinge = new THREE.Group();
    hinge.add(leaf);
    group.add(hinge);
    meshes.push(hinge);
    return [{ hinge, from, to }];
  }) : [];
  if (hung.length && castle) takeDown(taken, castle, place.door!.leaves?.map(({ piece }) => piece));

  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  const over = inFrom(place, LAMP.far);
  lamp.position.set(over.x, over.y + LAMP.high, over.z);
  const spots = strainSpots(add);
  const puffs = add(new THREE.InstancedMesh(puffShape(), new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), PUFFS));
  const stunned = MARKS.find(({ states }) => states.includes('stunned'))!;
  const star = new THREE.SpriteMaterial({ map: markTexture(stunned.glyph, stunned.colour), depthTest: false, transparent: true });
  const stars = Array.from({ length: STARS.count }, () => {
    const one = new THREE.Sprite(star);
    one.scale.setScalar(STARS.size);
    one.renderOrder = 6;
    group.add(one);
    return one;
  });
  const [matrix, spot, turn, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  const { yaw } = place.camera;
  const dust: { x: number; y: number; z: number; at: number }[] = [];
  let heard = -1;
  let laid = '';

  /** Stones and door as they are at a time. */
  function stand({ blows, needs, throughAt }: RamRun, time: number, isOpen: boolean) {
    const since = blows.map((when) => (time - when) / FALLS);
    const isMoving = since.some((k) => k < 1);
    const key = `${blows.length} ${isOpen}`;
    if (!isMoving && key === laid) return;
    laid = isMoving ? '' : key;
    // Opened for others with no blow of hers, all of it lies as if she had been.
    const gone = isOpen || throughAt !== undefined;
    if (wall) {
      // The highest of it comes down first, a share of the rows with each blow, and all that is left with the last.
      const upTo = (i: number) => (i === needs.length - 1 ? 0 : Math.ceil(wall.rows * (1 - (0.55 * (i + 1)) / (needs.length - 1))));
      wall.lay((row) => {
        const i = needs.findIndex((_, k) => row >= upTo(k));
        if (since[i] !== undefined) return ease(Math.min(1, Math.max(0, since[i])));
        return gone && isOpen ? 1 : 0;
      });
    }
    const last = throughAt === undefined ? undefined : Math.min(1, (time - throughAt) / DOOR.swings);
    const ajar = since.slice(0, needs.length - 1).reduce((sum, k) => sum + (DOOR.gives / (needs.length - 1)) * Math.min(1, k * 6), 0);
    for (const { hinge, from, to } of hung) {
      const whole = to.turn - from.turn;
      const less = Math.min(1, ajar / Math.abs(whole));
      const k = last !== undefined ? less + (1 - less) * (1 - (1 - last) ** 3) : isOpen ? 1 : less;
      hinge.position.set(from.x + (to.x - from.x) * k, at.y, -(from.y + (to.y - from.y) * k));
      hinge.rotation.y = from.turn + whole * k;
    }
  }

  return {
    idle(run, isOpen) {
      group.remove(lamp);
      spots.mesh.visible = puffs.visible = false;
      for (const one of stars) one.visible = false;
      stand(run, run.time + LATER, isOpen);
      group.updateMatrixWorld(true);
    },
    draw(run, her) {
      const { time, need, wound, force, throughAt } = run;
      if (!lamp.parent) group.add(lamp);
      spots.mesh.visible = puffs.visible = true;
      stand(run, time, false);
      const rows: SpotRow[] = [];
      if (need !== undefined) {
        // Gold for just as many, and red again for one too many.
        const isRight = wound !== undefined && force === need;
        rows.push({ at: inFrom(place, metres(0.35)), up: Math.min(metres(1.95), arch.top - metres(0.25)), lit: need, count: need, colour: isRight ? 'gold' : 'red', size: 1.4 });
      }
      if (wound !== undefined && throughAt === undefined) rows.push({ at: her, up: metres(1.2), lit: force, count: HARDEST, colour: 'gold' });
      spots.draw(rows, yaw, time);

      stars.forEach((one, i) => {
        const angle = time * STARS.turns + (i / STARS.count) * Math.PI * 2;
        one.visible = run.seesStars;
        one.position.set(her.x + Math.cos(angle) * STARS.wide, her.y + STARS.up + Math.sin(angle * 2) * metres(0.04), her.z + Math.sin(angle) * STARS.wide);
      });
      const puff = (far: number, aside: number, up = 0) => { const from = inFrom(place, far, aside); dust.push({ x: from.x, y: from.y + up, z: from.z, at: time }); };
      if (wound !== undefined && time - (dust.at(-1)?.at ?? -1) > 0.06) dust.push({ x: her.x, y: her.y, z: her.z, at: time });
      for (const { kind, number } of run.happenings) if (number > heard) {
        if (kind === 'gives' || kind === 'through' || kind === 'loud') for (const k of [-0.8, -0.3, 0.3, 0.8]) for (const up of [0.2, 1.1]) puff(metres(0.35), k * (wide / 2), metres(up));
        if (kind === 'holds' || kind === 'knocks') for (const k of [-0.5, 0.5]) puff(metres(0.3), k * (wide / 2), metres(0.7));
      }
      heard = run.happenings.at(-1)?.number ?? heard;
      while (dust.length > PUFFS || (dust.length && time - dust[0].at > PUFF_LASTS)) dust.shift();
      puffs.count = dust.length;
      turn.setFromAxisAngle(spot.set(0, 1, 0), yaw);
      dust.forEach((one, i) => {
        const k = (time - one.at) / PUFF_LASTS;
        puffs.setMatrixAt(i, matrix.compose(spot.set(one.x, one.y + metres(0.08 + 0.35 * k), one.z), turn, scale.setScalar((0.35 + 0.9 * k) * Math.min(1, (1 - k) * 2.5))));
      });
      puffs.instanceMatrix.needsUpdate = true;
      group.updateMatrixWorld(true);
    },
    dispose() {
      if (hung.length && castle) takeDown(taken, undefined);
      group.remove(lamp, ...stars, ...meshes);
      star.map!.dispose();
      star.dispose();
      lamp.dispose();
      for (const mesh of meshes) {
        mesh.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
      for (const one of own) one.dispose();
    },
  };
}
