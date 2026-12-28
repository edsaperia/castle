// The drawing of the steady paw: his table, the crooked hook, the ring with its keys, and the paw that holds it. It reads
// the run, and changes nothing in it.
import * as THREE from 'three';
import type { CrewName } from '../../heist/ask';
import { lightByCarried } from '../../castle/carriedLight';
import { gaolerTable } from '../../props/dungeon';
import { furnitureMaterial } from '../../props/furnitureWork';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { HOOK_UP, OUT, STIRS, TABLE, WIRE } from './measures';
import { showing } from './showing';
import { sinceFree, type PawRun } from './paw';
import { ARMS, BELT_WIRE, beltHook, crookedWire, EDGE, hangingBell, hangingCrown } from '../../props/crookedHook';
import { facing, isPrizes, placeAt, type Table } from './place';
import { onWire, type Flat } from './wire';

/** How brightly its gold gives light of its own, as it hangs, and held up at the end. */
const GOLD = { hangs: 0.55, held: 1.15 } as const;

const UP = new THREE.Vector3(0, 1, 0);
/** The crown, its hook and the arm to it are drawn as if nearer by so many of the smallest steps of depth, a hand's breadth or two at that range. */
const OVER = 4e5;

/** Each one's paw and sleeve, and what light they have of their own: the mouse's paws are bare. */
const PAWS: Readonly<Record<CrewName, { readonly paw: readonly [number, number]; readonly sleeve: readonly [number, number] }>> = {
  fox: { paw: [0x8a4322, 0x2c140a], sleeve: [0x5a4033, 0x1c120d] }, mouse: { paw: [0xd98f88, 0x3a2220], sleeve: [0x5f6145, 0x1c1d14] },
  bat: { paw: [0x5b4358, 0x1e161d], sleeve: [0x4a2450, 0x180b1a] }, dachshund: { paw: [0x6b3a22, 0x22120a], sleeve: [0x5a4033, 0x1c120d] },
};

export interface PawView { draw(run: PawRun, seconds: number): void; dispose(): void }

export function createPawView({ group, carried, library }: MinigameStage, run: PawRun, table: Table, hasTable: boolean): PawView {
  const own = new THREE.Group();
  group.add(own);
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => { made.push(one); return one; };
  const add = <T extends THREE.Object3D>(one: T, to: THREE.Object3D = own) => {
    one.frustumCulled = false;
    to.add(one);
    return one;
  };
  const lit = (color: number, emissive: number) => keep(lightByCarried(new THREE.MeshLambertMaterial({ color, emissive }), carried));
  const yaw = facing(table);
  if (hasTable && library) {
    const wood = add(gaolerTable({ width: TABLE / metres(1), depth: 0.68, height: 0.74, design: 'Red', timber: 'oak' }).build('Sleeper’s table', furnitureMaterial(library)));
    wood.traverse((one) => { if (one instanceof THREE.Mesh) keep(one.geometry as THREE.BufferGeometry); });
    const { x, y, z } = placeAt(table, 0);
    wood.position.set(x, y, z);
    wood.rotation.y = yaw;
    wood.scale.setScalar(metres(1));
  }
  // All that is played with is flat, in a plane of its own that faces the picture.
  const flat = add(new THREE.Group());
  const at = placeAt(table, OUT.hook, 0, HOOK_UP);
  flat.position.set(at.x, at.y, at.z);
  flat.rotation.y = yaw;
  // Keys of steel on a hook of brass; and the crown, with a ring of its own gold, on one of steel.
  const isCrown = isPrizes(table);
  const isBell = table.takes === 'bell';
  const [BRASS, STEEL] = [[0xffd277, 0xb98a34], [0xe6edf4, 0x8894a0]] as const;
  const ofHook = isCrown ? STEEL : BRASS;
  const ofRing = isCrown ? BRASS : STEEL;
  const hook = lit(ofHook[0], ofHook[1]);
  const thick = isCrown ? WIRE : BELT_WIRE;
  const [calm, red] = [new THREE.Color(ofHook[1]), new THREE.Color(0xe04a1c)];
  const wire = add(new THREE.Mesh(keep(crookedWire(run.wire.points, thick)), hook), flat);
  // The keys' has a dark edge, so that it is a thing and no line.
  const edge = isCrown ? undefined : add(new THREE.Mesh(keep(crookedWire(run.wire.points, thick + EDGE * 2)), Object.assign(lit(0x1c130c, 0x0c0805), { side: THREE.BackSide })), flat);
  const knob = add(new THREE.Mesh(keep(new THREE.SphereGeometry(thick, 8, 6)), hook), flat);
  // What it hangs from: a strap from the sleeper's belt, with a plate of brass at each end.
  const held = isCrown ? undefined : beltHook({ x: 0, y: 0 });
  const belt = add(new THREE.Group(), flat);
  if (held) {
    add(new THREE.Mesh(keep(held.strap), lit(0x4a2f20, 0x1a100a)), belt);
    add(new THREE.Mesh(keep(held.plates), lit(BRASS[0], 0x7a5a20)), belt);
  }
  const steel = lit(STEEL[0], STEEL[1]);
  // The crown's is an arm of steel, from the post of the chair that he sleeps in, and goes with his back.
  const steelArm = isCrown ? add(new THREE.Mesh(keep(new THREE.CylinderGeometry(metres(0.014), metres(0.014), 1, 8).translate(0, 0.5, 0)), lit(STEEL[0], STEEL[1])), flat) : undefined;
  const from = ARMS[isBell ? 'from a bar' : 'hung'];
  const post = new THREE.Vector3(from[0], from[1] - HOOK_UP, from[2] - OUT.hook);
  const ringCalm = new THREE.Color(ofRing[1]);
  const amber = new THREE.Color(0xff8a20);
  const loop = lit(ofRing[0], ofRing[1]);
  const ring = add(new THREE.Group(), flat);
  const round = add(new THREE.Mesh(keep(new THREE.TorusGeometry(1, 0.13, 8, 30)), loop), ring);
  const keys = add(new THREE.Group(), flat);
  const bow = keep(new THREE.TorusGeometry(metres(0.016), metres(0.004), 6, 14).translate(0, metres(-0.016), 0));
  const shank = keep(new THREE.CylinderGeometry(metres(0.0045), metres(0.0045), metres(0.075), 6).translate(0, metres(-0.068), 0));
  const bit = keep(new THREE.BoxGeometry(metres(0.022), metres(0.02), metres(0.005)).translate(metres(0.013), metres(-0.092), 0));
  // The crown hangs from the ring by its cross, on a short link.
  const gold: THREE.MeshStandardMaterial[] = [];
  if (isCrown && library) {
    const head = isBell ? hangingBell(0) : hangingCrown(library, 0);
    head.traverse((one) => {
      if (!(one instanceof THREE.Mesh)) return;
      keep(one.geometry as THREE.BufferGeometry);
      const own = keep(lightByCarried((one.material as THREE.MeshStandardMaterial).clone(), carried));
      // Its gold gives light of its own, as the ring does, or it is black in a room by one torch.
      if (own.metalness > 0.3) gold.push(Object.assign(own, { emissive: new THREE.Color(BRASS[1]) }));
      one.material = own;
      one.frustumCulled = false;
    });
    keys.add(head);
  }
  const swung = (isCrown ? [] : [-1, 0, 1]).map((side) => {
    const key = add(new THREE.Group(), keys);
    for (const part of [bow, shank, bit]) add(new THREE.Mesh(part, steel), key);
    key.position.z = side * metres(0.008);
    return { key, side };
  });
  // Fox's paw in plain shapes: a pad, three toes over the ring, and his arm out of the picture, in the leather sleeve and bracer
  // that he wears (`art/storybook/fox_rogue.py`).
  const paw = add(new THREE.Group(), flat);
  // By the ring, from the side that it has come from: what is ahead on the wire is not to be behind it.
  if (isCrown) paw.rotation.z = -0.8;
  const theirs = PAWS[table.who ?? 'fox'];
  const [fur, leather, plate, worn] = [lit(...theirs.paw), lit(...theirs.sleeve), lit(0x3d2925, 0x140c0a), lit(0x8d6b4d, 0x2c1f14)];
  add(new THREE.Mesh(keep(new THREE.SphereGeometry(metres(0.04), 12, 9).scale(1.1, 0.9, 0.8)), fur), paw);
  for (const k of [-1, 0, 1]) add(new THREE.Mesh(keep(new THREE.SphereGeometry(metres(0.016), 8, 6).scale(1, 1.4, 1).translate(k * metres(0.024), metres(0.036), metres(0.004))), fur), paw);
  const [long, wrist, elbow] = [metres(isCrown ? 1.6 : 0.6), metres(0.03), metres(isCrown ? 0.075 : 0.06)];
  const arm = add(new THREE.Group(), paw);
  arm.rotation.x = isCrown ? 0.25 : 0.75;
  /** A piece round it, from so far down it to so far, standing out from it by so much at each end. */
  const cased = (from: number, to: number, out: readonly [number, number], material: THREE.Material) => {
    const thick = (at: number) => wrist + (elbow - wrist) * (at / long);
    add(new THREE.Mesh(keep(new THREE.CylinderGeometry(thick(from) + metres(out[0]), thick(to) + metres(out[1]), to - from, 14).translate(0, -(from + to) / 2, 0)), material), arm);
  };
  cased(0, metres(0.05), [0, 0], fur);
  cased(metres(0.045), long, [0.004, 0.004], leather);
  cased(metres(0.055), metres(0.24), [0.008, 0.016], plate);
  for (const [at, out] of [[0.052, 0.01], [0.236, 0.018]] as const) cased(metres(at), metres(at + 0.008), [out, out], worn);
  for (const at of [0.1, 0.17]) cased(metres(at), metres(at + 0.018), [0.0125, 0.0135], leather);

  const halo = add(new THREE.Mesh(keep(new THREE.RingGeometry(0.98, 1.06, 40)), keep(new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }))), flat);
  halo.renderOrder = 6;

  // All of it is over whatever of the sleeping cousin is nearer, such as the end of his brush, which hid the crown itself.
  if (isCrown) for (const one of made) if (one instanceof THREE.Material) Object.assign(one, { polygonOffset: true, polygonOffsetUnits: -OVER });

  // The ghost that shows how it is done, over all else.
  const ghost = add(new THREE.Mesh(round.geometry, keep(new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }))), flat);
  ghost.renderOrder = 7;

  let time = 0;
  let turn = 0;
  let sway = 0;
  let last: Flat = run.ring;
  return {
    draw(now, seconds) {
      // He is gone as it ends, and his hook and its wire with him: they hung in the air of the room for a stranger.
      own.visible = now.result === undefined;
      time += seconds;
      // Once it is over the hook, the ring and the paw are put away: Fox has the keys. His table stays.
      flat.visible = now.result === undefined;
      if (!flat.visible) return;
      // The hook, as his breath has it.
      const [a, b] = [now.placed({ x: 0, y: 0 }), now.placed({ x: 1, y: 0 })];
      const slant = Math.atan2(b.y - a.y, b.x - a.x);
      const tremble = now.heave === 0 && now.nears > 0 ? Math.sin(time * 60) * metres(0.0012) * now.nears : 0;
      for (const one of edge ? [wire, edge] : [wire]) {
        one.position.set(a.x, a.y + tremble, 0);
        one.rotation.z = slant;
      }
      const end = now.placed(now.wire.points.at(-1)!);
      knob.position.set(end.x, end.y + tremble, 0);
      const root = now.placed(now.wire.points[0]);
      belt.position.set(root.x, root.y, 0);
      if (steelArm) {
        const along = new THREE.Vector3(root.x, root.y, 0).sub(post);
        steelArm.position.copy(post);
        steelArm.scale.y = along.length();
        steelArm.quaternion.setFromUnitVectors(UP, along.normalize());
      }
      loop.emissive.copy(ringCalm).lerp(amber, Math.max(0, (now.tight - 0.55) / 0.45));
      hook.emissive.copy(calm).lerp(red, now.isTouching ? 1 : now.nears);

      // Free, it comes away to Fox, with all its keys.
      const since = sinceFree(now);
      // The crown is only drawn clear, and kept still while he stirs; then it comes up into the light.
      const comes = since === undefined ? 0 : isCrown ? 0.18 * Math.min(1, since / 0.3) + 0.82 * Math.max(0, Math.min(1, (since - STIRS) / 0.9)) : Math.min(1, since / 0.9);
      for (const own of gold) own.emissiveIntensity = GOLD.hangs + (GOLD.held - GOLD.hangs) * comes;
      const eased = comes * comes * (3 - 2 * comes);
      const middle = { x: now.ring.x * (1 - eased) + eased * metres(0.05) + Math.sin(comes * Math.PI) * metres(0.06), y: now.ring.y * (1 - eased) + eased * metres(isCrown ? 0.21 : 0.12) };
      const nearer = eased * metres(0.3);
      const { way } = onWire(now.wire, now.far);
      const wants = Math.atan2(way.y, way.x);
      turn += Math.atan2(Math.sin(wants - turn), Math.cos(wants - turn)) * Math.min(1, seconds * 14);
      ring.position.set(middle.x, middle.y, nearer);
      // The wire goes through it: seen a little from the side, so that it is a ring and not a line.
      ring.rotation.set(0, 0, turn);
      round.rotation.y = 0.78;
      round.scale.setScalar(now.gap + thick * 0.5 + 0.13 * now.gap);
      const shown = showing(now);
      ghost.visible = shown !== undefined && shown.there > 0;
      if (shown) {
        ghost.position.set(shown.ring.x, shown.ring.y, 0);
        ghost.rotation.y = 0.78;
        ghost.scale.copy(round.scale);
        ghost.material.opacity = 0.85 * shown.there;
      }
      sway += ((last.x - middle.x) * 14 - sway) * Math.min(1, seconds * 8);
      last = middle;
      keys.position.set(middle.x, middle.y - now.gap - thick, nearer);
      if (isCrown) keys.rotation.z = Math.max(-0.4, Math.min(0.4, sway * 0.5)) + 0.02 * Math.sin(time * 2);
      for (const { key, side } of swung) key.rotation.z = side * 0.32 + Math.max(-0.6, Math.min(0.6, sway)) + (0.03 + 0.25 * eased) * Math.sin(time * (2 + 14 * eased) + side);

      const away = now.isHeld || now.isFree ? 0 : 1;
      const by = isCrown ? { x: -now.gap - metres(0.042) - away * metres(0.03), y: -metres(0.045) - away * metres(0.02) } : { x: metres(0.015), y: -now.gap - metres(0.085) - away * metres(0.03) };
      paw.position.lerp(new THREE.Vector3(middle.x + by.x, middle.y + by.y, nearer + metres(0.05) + away * metres(0.05)), Math.min(1, seconds * 18 + (time < 0.1 ? 1 : 0)));

      const glad = now.happenings.filter(({ kind }) => kind === 'whisker' || kind === 'new dip').at(-1);
      const ago = glad ? now.time - glad.at : 9;
      halo.position.set(middle.x, middle.y, metres(0.01));
      halo.scale.setScalar(now.gap * (1.4 + ago * (glad?.kind === 'whisker' ? 6 : 3)));
      (halo.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - ago * (glad?.kind === 'whisker' ? 1.4 : 2.4));
    },
    dispose() {
      own.removeFromParent();
      for (const one of made) one.dispose();
    },
  };
}
