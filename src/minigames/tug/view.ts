// The drawing of Dog's tug: the portcullis in the doorway behind him, and its chain, which comes over the arch to his paw and on
// to her teeth, so that every pace he is hauled lifts it; a line on the floor for him, spots over each for how hard they pull,
// and dust. The portcullis and the chain are the castle's, and stand there with nobody playing too.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { pipShape, puffShape } from '../../props/bargeThings';
import { portcullis } from '../../props/doors';
import { lineShape, linkShape } from '../../props/tugThings';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { STANDS } from './measures';
import { inFrom, type TugPlace } from './place';
import type { TugRun } from './tug';

type Spot3 = { readonly x: number; readonly y: number; readonly z: number };
/** Where each of them stands; where they hold the chain, she only until she lets go; and how far up the portcullis is, from 0 to 1. */
export interface TugSpots { readonly him: Spot3; readonly her: Spot3; readonly his: Spot3; readonly hers?: Spot3; readonly up: number }
export interface TugView {
  draw(run: TugRun, spots: TugSpots): void;
  /** With nobody at it: down, with its chain hanging, or up. */
  idle(isUp: boolean): void;
  dispose(): void;
}

/** Links of the chain at most, and how far one is from the next. */
const [LINKS, LINK] = [130, metres(0.085)];
/** The chain comes out over the arch, so far in from it. */
const OVER = { up: metres(0.12), out: metres(0.32) } as const;
const LAMP = { strength: 3.2, high: metres(1.7), towards: metres(1.5) } as const;
/** With nobody at it, so much of it lies on the floor. */
const LIES = metres(1.1);
const PUFFS = 26;
const PUFF_LASTS = 0.5;
const SPOTS = 4;

export function createTugView({ group, carried, library, litAt }: MinigameStage, place: TugPlace): TugView {
  const lit = <Own extends THREE.Material>(one: Own): Own => (litAt ? litAt(one, place.room, inFrom(place, metres(1))) : lightByCarried(one, carried));
  const material = lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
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
  // The castle's own iron, in the middle of the wall.
  const grille = (library && portcullis(library, place.arch)) ?? new THREE.Group();
  const irons = new Map<THREE.Material, THREE.Material>();
  grille.traverse((one) => {
    if (!(one instanceof THREE.Mesh)) return;
    const of = one.material as THREE.Material;
    if (!irons.has(of)) irons.set(of, lit(of.clone()));
    one.material = irons.get(of)!;
    one.frustumCulled = false;
  });
  grille.rotation.y = across;
  group.add(grille);
  // The line he is to be pulled over.
  const lines = [[STANDS.him + STANDS.shifts, 0xffc648]].map(([far, colour]) => {
    const line = add(new THREE.Mesh(lineShape(metres(1.3)), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
    const { x, y, z } = inFrom(place, far);
    line.position.set(x, y + metres(0.03), z);
    line.rotation.y = inward;
    return line;
  });
  const many = (shape: THREE.BufferGeometry, count: number, of: THREE.Material = material) => add(new THREE.InstancedMesh(shape, of, count));
  const pips = many(pipShape(metres(0.85)), SPOTS * 4, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }));
  pips.renderOrder = 5;
  // A light on the two of them, from between them and the camera, while they are at it.
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  const mid = inFrom(place, STANDS.him + STANDS.apart / 2);
  const [cx, cz] = [place.camera.x - mid.x, place.camera.z - mid.z];
  const off = LAMP.towards / Math.hypot(cx, cz);
  lamp.position.set(mid.x + cx * off, mid.y + LAMP.high, mid.z + cz * off);
  const links = many(linkShape(LINK), LINKS);
  const puffs = many(puffShape(), PUFFS, new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  const [dull, gold, red, night] = [new THREE.Color(0x6a4a30), new THREE.Color(0xffc648), new THREE.Color(0xe8503a), new THREE.Color(0x1a120c)];
  const [matrix, at, turn, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const dust: { x: number; y: number; z: number; at: number }[] = [];
  const { yaw } = place.camera;
  const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
  let heard = -1;

  /** Where the chain comes out of the wall over the arch. */
  const top = inFrom(place, OVER.out);
  const wheel = { ...top, y: top.y + place.arch.top + OVER.up };
  const [from, to, along, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];
  /** The portcullis so far up, and the chain through these places, link after link. */
  const hang = (up: number, through: readonly Spot3[]) => {
    grille.position.set(place.at.x, place.at.y + up * place.arch.top, place.at.z);
    let [used, over] = [0, 0];
    for (let i = 1; i < through.length; i++) {
      from.set(through[i - 1].x, through[i - 1].y, through[i - 1].z);
      to.set(through[i].x, through[i].y, through[i].z);
      const long = along.subVectors(to, from).length();
      if (long < 1e-6) continue;
      turn.setFromUnitVectors(ahead, along.divideScalar(long));
      for (; over < long && used < LINKS; over += LINK) {
        // Each a quarter turned from the last.
        const own = used % 2 ? turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(ahead, Math.PI / 2)) : turn;
        links.setMatrixAt(used++, matrix.compose(at.copy(from).addScaledVector(along, over), own, scale.setScalar(1)));
      }
      over -= long;
    }
    links.count = used;
    links.instanceMatrix.needsUpdate = true;
  };

  return {
    idle(isUp) {
      group.remove(lamp);
      for (const one of [...lines, pips, puffs]) one.visible = false;
      // Up, it is hooked at the side, out of the way.
      const foot = { ...top, y: place.at.y + metres(0.03) };
      const lies = inFrom(place, OVER.out + LIES, metres(0.2));
      hang(isUp ? 1 : 0, isUp ? [wheel, { ...inFrom(place, OVER.out, place.wide / 2 + metres(0.15)), y: place.at.y + metres(1) }] : [wheel, foot, { ...lies, y: foot.y }]);
      group.updateMatrixWorld(true);
    },
    draw(run, { him, her, his: held, hers, up }) {
      const { time, phase, through, charge, dug } = run;
      if (!lamp.parent) group.add(lamp);
      for (const one of [pips, puffs]) one.visible = true;
      for (const line of lines) line.visible = run.flungAt === undefined;
      hang(up, [wheel, held, ...(hers ? [hers] : [])]);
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
      group.remove(lamp, grille, ...meshes);
      lamp.dispose();
      grille.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      for (const iron of irons.values()) iron.dispose();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
      for (const one of own) one.dispose();
    },
  };
}
