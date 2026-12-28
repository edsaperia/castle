// The drawing of the drop: the thing in the bat's feet, in the air and on the floor, the mark where it would come down, the
// light on whoever it is for, and the puff of flour. It reads the run, and changes nothing in it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lightByCarried } from '../../castle/carriedLight';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { DropRun } from './drop';
import { FLYING, MARK, ringOf, SLOWS } from './measures';
import type { ThingName } from './things';

export interface DropView { draw(run: DropRun, seconds: number): void; dispose(): void }

const m = metres;
const tinted = (geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry => {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  return loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
};
const joined = (parts: THREE.BufferGeometry[]) => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};
const [BRASS, HEMP, HAM, FAT, BONE, CLAY, LEAF, PETAL, SACK, STRING] = [0xd9a441, 0xb08a55, 0xa8483a, 0xe8c9a0, 0xf2ead8, 0xb5603a, 0x4f7d3a, 0xe0508a, 0xe9e0c8, 0x7a5a36];

/** Each a little larger than life, to be told from above. */
const SHAPES: Readonly<Record<ThingName, () => THREE.BufferGeometry>> = {
  // A ring with three keys on it.
  key: () => joined([tinted(new THREE.TorusGeometry(m(0.1), m(0.014), 6, 16), BRASS), ...[-0.5, 0, 0.5].flatMap((turn) => [
    tinted(new THREE.CylinderGeometry(m(0.013), m(0.013), m(0.2), 6).translate(0, -m(0.2), 0).rotateZ(turn), BRASS),
    tinted(new THREE.BoxGeometry(m(0.06), m(0.05), m(0.015)).translate(m(0.035), -m(0.28), 0).rotateZ(turn), BRASS),
  ])]),
  rope: () => joined([0, 1, 2].map((k) => tinted(new THREE.TorusGeometry(m(0.15 - 0.012 * k), m(0.028), 6, 16).rotateX(Math.PI / 2).translate(0, m(0.05 * (k - 1)), 0), HEMP))),
  ham: () => joined([
    tinted(new THREE.SphereGeometry(1, 12, 8).scale(m(0.17), m(0.21), m(0.14)), HAM), tinted(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, 1.1).scale(m(0.178), m(0.218), m(0.148)).rotateX(Math.PI), FAT),
    tinted(new THREE.CylinderGeometry(m(0.025), m(0.03), m(0.18), 7).translate(0, m(0.27), 0), BONE), ...[-1, 1].map((side) => tinted(new THREE.SphereGeometry(m(0.035), 7, 5).translate(side * m(0.025), m(0.36), 0), BONE)),
  ]),
  flowerpot: () => joined([
    tinted(new THREE.CylinderGeometry(m(0.13), m(0.09), m(0.2), 12), CLAY), tinted(new THREE.CylinderGeometry(m(0.145), m(0.145), m(0.045), 12).translate(0, m(0.1), 0), CLAY),
    ...[0, 1, 2].flatMap((k) => { const [x, z] = [Math.cos(k * 2.1) * 0.05, Math.sin(k * 2.1) * 0.05]; return [tinted(new THREE.CylinderGeometry(m(0.01), m(0.01), m(0.16), 5).translate(m(x), m(0.2), m(z)), LEAF), tinted(new THREE.SphereGeometry(m(0.05), 7, 5).translate(m(x * 1.5), m(0.3), m(z * 1.5)), PETAL)]; }),
  ]),
  flour: () => joined([tinted(new THREE.SphereGeometry(1, 11, 8).scale(m(0.16), m(0.19), m(0.14)), SACK), tinted(new THREE.TorusGeometry(m(0.05), m(0.015), 5, 10).rotateX(Math.PI / 2).translate(0, m(0.18), 0), STRING), tinted(new THREE.ConeGeometry(m(0.08), m(0.1), 8).rotateX(Math.PI).translate(0, m(0.23), 0), SACK)]),
};

/** A picture made of a strength for each place from the middle, 0 to 1. */
/** By how far from the middle: how white it is there, and how dark behind that, to be seen on a pale floor. */
export function rounds(at: (r: number) => number, dark: (r: number) => number = () => 0): THREE.DataTexture {
  const size = 96;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(((i % size) + 0.5) / (size / 2) - 1, (Math.floor(i / size) + 0.5) / (size / 2) - 1);
    const white = Math.min(1, Math.max(0, at(r)));
    const all = white + (1 - white) * Math.min(1, Math.max(0, dark(r)));
    const shade = Math.round(255 * (all > 0 && white < 1 && dark(r) > 0 ? white / all : 1));
    pixels.set([shade, shade, shade, Math.round(255 * all)], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
export const band = (r: number, at: number, wide: number) => Math.min(1, Math.max(0, 1 - Math.abs(r - at) / wide) * 1.8);

/** Where the edges of the mark and of the ring are seen, as shares of their pictures. */
const [MARK_EDGE, RING_EDGE] = [0.9, 0.95];

/** Colours of the mark, off and on whoever it is for, and of the light on them. */
export const [OFF, NEARLY, ON, FOR_FRIEND, FOR_GUARD] = [0xffffff, 0xffe04a, 0x3df06a, 0x86d8ff, 0xffb35c].map((hex) => new THREE.Color(hex));
/** White, warmer as it comes up to somebody, so that the moment can be told before it is there, and green on them. */
const colourOf = (colour: THREE.Color, { isOn, near }: NonNullable<DropRun['mark']>) => (isOn ? colour.copy(ON) : colour.copy(OFF).lerp(NEARLY, near));
/** They are drawn so much larger than they are, to be told from across a hall. */
const LARGER = 1.7;
/** And a little more on their way down, to be followed. */
const FALLING_LARGER = 2.2;
/** Over the floor by so much, to clear a rug. */
const OVER = metres(0.05);
const PUFFS = 14;
const PUFF_FOR = 1.1;

export function createDropView({ group, carried }: MinigameStage, { drop }: DropRun): DropView {
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a2118 }), carried);
  const shapes = new Map<ThingName, THREE.BufferGeometry>();
  const root = new THREE.Group();
  group.add(root);
  const shapeOf = (name: ThingName) => {
    let shape = shapes.get(name);
    if (!shape) shapes.set(name, shape = SHAPES[name]());
    return shape;
  };
  const heldMesh = new THREE.Mesh(shapeOf(drop.things[0].name), material);
  root.add(heldMesh);
  const lying: THREE.Mesh[] = [];
  const maps = [rounds((r) => Math.max(band(r, 0.8, 0.11), r < 0.2 ? 1 : 0), (r) => 0.6 * Math.max(band(r, 0.8, 0.2), r < 0.3 ? 1 : 0)), rounds((r) => Math.max(0, 1 - r) ** 1.4), rounds((r) => band(r, 0.87, 0.12) + Math.max(0, 1 - r) * 0.15, (r) => 0.6 * band(r, 0.86, 0.19))];
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const decal = (map: THREE.Texture, order: number) => {
    const own = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: order < 3, fog: false });
    const mesh = new THREE.Mesh(flat, own);
    mesh.renderOrder = order;
    root.add(mesh);
    return mesh;
  };
  const mark = decal(maps[0], 4);
  /** The fall, in dots from her feet to the mark. */
  const dots = Array.from({ length: 7 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps[1], transparent: true, depthWrite: false, fog: false }));
    sprite.scale.setScalar(metres(0.2));
    root.add(sprite);
    return sprite;
  });
  const wanted = [...(drop.friend ? [0] : []), ...drop.guards].map(() => decal(maps[2], 3));
  // By the friend, a lantern on the floor, with its light round them.
  const pool = decal(maps[1], 2);
  pool.material.blending = THREE.AdditiveBlending;
  pool.material.color.setRGB(1, 0.62, 0.26);
  const lantern = new THREE.Mesh(joined([
    tinted(new THREE.CylinderGeometry(m(0.09), m(0.11), m(0.04), 8).translate(0, m(0.02), 0), 0x3b2f22), tinted(new THREE.CylinderGeometry(m(0.07), m(0.08), m(0.2), 8).translate(0, m(0.14), 0), 0xffd27a),
    tinted(new THREE.ConeGeometry(m(0.1), m(0.09), 8).translate(0, m(0.28), 0), 0x3b2f22), tinted(new THREE.TorusGeometry(m(0.05), m(0.01), 5, 10).translate(0, m(0.36), 0), 0x3b2f22),
  ]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  root.add(lantern);
  pool.visible = lantern.visible = drop.friend !== undefined;
  if (drop.friend) {
    const { x, y, z, yaw } = drop.friend;
    pool.position.set(x, y + OVER * 0.5, z);
    pool.scale.setScalar(metres(2.3));
    // At their left hand, a little before them.
    lantern.position.set(x - Math.cos(yaw) * metres(0.6) - Math.sin(yaw) * metres(0.2), y, z + Math.sin(yaw) * metres(0.6) - Math.cos(yaw) * metres(0.2));
  }
  const puffs = Array.from({ length: PUFFS }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps[1], transparent: true, depthWrite: false, fog: false, color: 0xfff8ea }));
    sprite.visible = false;
    root.add(sprite);
    return sprite;
  });

  return {
    draw(run) {
      const { at, yaw, held, mark: falls, plain, loose, time, guards } = run;
      heldMesh.visible = held !== undefined;
      if (held) {
        heldMesh.geometry = shapeOf(held.name);
        heldMesh.position.set(at.x, at.y - FLYING.hangs, at.z);
        heldMesh.scale.setScalar(LARGER);
        heldMesh.rotation.set(0.25 * Math.sin(time * 3), yaw, 0.3 * Math.sin(time * 2.2));
      }
      while (lying.length < loose.length) {
        const mesh = new THREE.Mesh(shapeOf('ham'), material);
        lying.push(mesh);
        root.add(mesh);
      }
      lying.forEach((mesh, i) => {
        const one = loose[i];
        // In a friend's paws it is theirs, and put away.
        mesh.visible = one !== undefined && !one.isCaught;
        if (!mesh.visible) return;
        mesh.geometry = shapeOf(one.thing.name);
        mesh.scale.setScalar(one.isFalling ? FALLING_LARGER : LARGER);
        mesh.position.set(one.x, one.y + (one.isFalling ? 0 : one.thing.lies * (LARGER - 1)), one.z);
        mesh.rotation.set(one.isFalling ? one.turn : Math.PI / 2, one.turn, 0);
      });
      const isShown = falls !== undefined && plain > 0;
      pool.material.opacity = 0.36 + 0.03 * Math.sin(time * 9) * Math.sin(time * 3.1);
      mark.visible = isShown;
      dots.forEach((sprite, i) => {
        sprite.visible = isShown;
        if (!isShown) return;
        const { x, y, z } = falls.path[i + 1];
        sprite.position.set(x, y, z);
        const own = sprite.material as THREE.SpriteMaterial;
        colourOf(own.color, falls);
        own.opacity = plain * 0.85;
      });
      if (isShown) {
        mark.position.set(falls.x, falls.y + OVER, falls.z);
        mark.scale.setScalar((MARK / MARK_EDGE) * (falls.isOn ? 1.15 + 0.08 * Math.sin(time * 14) : 1));
        colourOf(mark.material.color, falls);
        mark.material.opacity = plain;
      }
      // A ring round each of those that this thing is for: for one who walks, where he will be when it lands.
      const rings = [...(drop.friend ? [{ at: drop.friend, isFor: held?.for === 'friend', size: run.reach.friend, colour: FOR_FRIEND }] : []), ...guards.map((guard) => ({ at: guard.will, isFor: held?.for === 'guard' && guard.downAt === undefined, size: run.reach.guard, colour: FOR_GUARD }))];
      rings.forEach(({ at: spot, isFor, size, colour }, i) => {
        const ring = wanted[i];
        ring.visible = isFor;
        ring.position.set(spot.x, spot.y + OVER * 0.7, spot.z);
        ring.scale.setScalar(ringOf(size) / RING_EDGE);
        // It lights up as the mark comes to it.
        const near = falls ? Math.max(0, 1 - Math.max(0, Math.hypot(falls.x - spot.x, falls.z - spot.z) - size) / SLOWS.within) : 0;
        ring.material.color.copy(colour).lerp(falls?.isOn && near === 1 ? ON : NEARLY, near);
        ring.material.opacity = near > 0 ? 1 : 0.8 + 0.15 * Math.sin(time * 4);
      });
      const burst = run.happenings.filter(({ kind, thing }) => (kind === 'knocked' || kind === 'missed') && thing?.name === 'flour').at(-1);
      const age = burst ? time - burst.at : 9;
      puffs.forEach((sprite, i) => {
        sprite.visible = age < PUFF_FOR;
        if (!sprite.visible) return;
        const angle = i * 2.4;
        const out = metres(0.25 + 1.1 * Math.sqrt(age) * (0.5 + 0.5 * ((i * 7) % 5) / 4));
        const { x, y, z } = burst!.where!;
        sprite.position.set(x + Math.cos(angle) * out, y + metres(burst!.kind === 'knocked' ? 1.6 : 0.2) + metres(0.5) * Math.sin(i) * age, z + Math.sin(angle) * out);
        sprite.scale.setScalar(metres(0.5 + 0.9 * age));
        (sprite.material as THREE.SpriteMaterial).opacity = 0.75 * (1 - age / PUFF_FOR);
      });
    },
    dispose() {
      root.removeFromParent();
      for (const shape of shapes.values()) shape.dispose();
      for (const map of maps) map.dispose();
      for (const mesh of [mark, pool, ...wanted]) mesh.material.dispose();
      lantern.geometry.dispose();
      lantern.material.dispose();
      for (const sprite of [...puffs, ...dots]) sprite.material.dispose();
      flat.dispose();
      material.dispose();
    },
  };
}
