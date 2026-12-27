// The other three, where the flight passes them: the mouse in its chest on a cart at the gate, the bat on the battlements, and
// the dachshund digging at the foot of the wall. They are only for the flight, and each has a small lantern to be seen by.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { OpenCastle } from '../castle/createCastle';
import { animalNamed } from '../crew/crew';
import { createFigure } from '../crew/figure';
import type { Pose } from '../crew/motion';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { sitting, SITTERS, type Sitter } from './crewAtTable';
import type { Flight, Spot } from './flight';

export interface Waiting {
  /** Each with the material it is lit by, for the castle to light as it lights the player. */
  readonly figures: readonly { readonly object: THREE.Object3D; readonly material: THREE.MeshLambertMaterial }[];
  advance(time: number): void;
  dispose(): void;
}

/** Where the flight looks for places, across and up its picture, as tangents from the middle. */
const ACROSS = Array.from({ length: 15 }, (_, i) => (i - 7) * 0.09);
const DOWN = [-0.05, -0.12, -0.19, -0.26, -0.33, -0.4];
/** How far from the camera something this small is seen well, in grid units. */
const [NEAREST, FURTHEST] = [5.5, 17];

/** The nearest level place that the flight sees well between two times and that is `fit`, or nothing. */
export function placeSeen(level: Level, flight: Flight, from: number, to: number, fit: (at: Spot) => boolean): Spot | undefined {
  let [best, least]: [Spot | undefined, number] = [undefined, Infinity];
  for (let time = from; time <= to; time += 0.5) {
    const { x, y, z, yaw, pitch } = flight.at(time);
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    for (const right of ACROSS) {
      for (const up of DOWN) {
        const long = Math.hypot(1, right, up);
        const [ahead, rise] = [cp - up * sp, sp + up * cp];
        const way = [(-sy * ahead + cy * right) / long, rise / long, (-cy * ahead - sy * right) / long] as const;
        const hit = level.cast?.(x, y, z, ...way, FURTHEST);
        if (!hit || hit.ny < 0.85 || hit.distance < NEAREST) continue;
        const at = { x: x + way[0] * hit.distance, y: y + way[1] * hit.distance, z: z + way[2] * hit.distance };
        const worse = hit.distance + Math.abs(right) * 6 + Math.abs(up + 0.2) * 8;
        if (worse < least && fit(at)) [best, least] = [at, worse];
      }
    }
  }
  return best;
}

function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  loose.deleteAttribute('uv');
  const { r, g, b } = new THREE.Color(colour);
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}
const [WOOD, DARK, IRON, EARTH] = [0x7a5433, 0x4a301c, 0x3b3b3e, 0x4b3826];
const box = (wide: number, high: number, deep: number, x: number, y: number, z: number) => new THREE.BoxGeometry(wide, high, deep).translate(x, y, z);

/** A handcart with an open chest on it, in metres, its shafts towards +z. */
function cart(): THREE.BufferGeometry {
  const wheel = (x: number) => [tinted(new THREE.TorusGeometry(0.42, 0.045, 5, 18).rotateY(Math.PI / 2).translate(x, 0.45, 0), DARK), ...[0, 1, 2].map((k) => tinted(box(0.03, 0.8, 0.05, 0, 0, 0).rotateX((k * Math.PI) / 3).translate(x, 0.45, 0), WOOD))];
  return mergeGeometries([
    ...wheel(-0.62), ...wheel(0.62),
    tinted(box(1.08, 0.07, 1.7, 0, 0.55, 0), WOOD), tinted(box(1.3, 0.06, 0.06, 0, 0.45, 0), IRON),
    ...[-0.42, 0.42].map((x) => tinted(box(0.06, 0.06, 1.3, x, 0.55, 1.4), WOOD)),
    // The chest: four sides, a floor, bands, and its lid thrown back.
    ...[-0.46, 0.46].map((x) => tinted(box(0.05, 0.5, 0.7, x, 0.84, -0.2), DARK)), ...[-0.55, 0.15].map((z) => tinted(box(0.94, 0.5, 0.05, 0, 0.84, z), DARK)),
    ...[-0.3, 0.3].map((x) => tinted(box(0.06, 0.52, 0.76, x, 0.84, -0.2), IRON)),
    tinted(new THREE.CylinderGeometry(0.36, 0.36, 0.94, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-1.9).translate(0, 1.18, -0.78), DARK),
  ])!;
}

/** A small lantern, lit, with a glow about it that needs no light to be seen. */
function lantern(): THREE.Object3D {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot((i % size) + 0.5 - size / 2, Math.floor(i / size) + 0.5 - size / 2) / (size / 2);
    pixels.set([255, 176, 84, 255 * Math.max(0, 1 - r) ** 2.2], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.scale.setScalar(4.2);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  return new THREE.Group().add(glow, flame);
}

/** `crew`: whose heist it is. Whoever is not in it is not there. */
export function createWaiting(castle: OpenCastle, flight: Flight, crew: readonly Sitter[] = SITTERS): Waiting {
  const figures: { object: THREE.Object3D; material: THREE.MeshLambertMaterial }[] = [];
  const moves: ((time: number) => void)[] = [];
  /** Things made in metres, put in the castle. */
  const put = (at: Spot, yaw: number, shape: THREE.BufferGeometry | undefined, light: THREE.Object3D) => {
    // Each a material of its own, for the castle changes how every one it is given is lit.
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const group = new THREE.Group().add(light);
    if (shape) group.add(new THREE.Mesh(shape, material));
    group.scale.setScalar(metres(1));
    group.position.set(at.x, at.y, at.z);
    group.rotation.y = yaw;
    figures.push({ object: group, material });
  };
  const animal = (name: string, at: Spot, facing: number, pose: (time: number) => Pose) => {
    const figure = createFigure(animalNamed(name));
    // Its lantern is no light of the castle's, so it glows a little itself.
    figure.material.emissive.setHex(0x3d230c);
    figure.place(at.x, at.y, at.z, facing, -100);
    figures.push({ object: figure.object, material: figure.material });
    moves.push((time) => figure.apply(pose(time)));
  };
  const lit = (x: number, y: number, z: number) => {
    const one = lantern();
    one.position.set(x, y, z);
    return one;
  };

  // The mouse, at the side of the road before the gate, up to its eyes in a chest.
  const { gate: { edge: [a, b] } } = castle.plan;
  const middle = { x: (a[0] + b[0]) / 2, z: -(a[1] + b[1]) / 2 };
  const far = Math.hypot(middle.x, middle.z) || 1;
  const out = { x: middle.x / far, z: middle.z / far };
  const by = { x: middle.x + out.x * 4 - out.z * 1.1, z: middle.z + out.z * 4 + out.x * 1.1 };
  const ground = castle.level.surfaceBelow(by.x, by.z, 6, -20);
  if (ground !== undefined && crew.includes('mouse')) {
    const yaw = Math.atan2(out.x, out.z);
    put({ ...by, y: ground }, yaw, cart(), lit(0.75, 1.0, 0.7));
    const back = metres(0.2);
    // It looks out, and ducks.
    animal('mouse', { x: by.x - Math.sin(yaw) * back, y: ground + metres(0.32), z: by.z - Math.cos(yaw) * back }, yaw + Math.PI, (time) => ({ ...sitting('mouse', animalNamed('mouse'), time), lean: 0, bob: -0.09 * Math.max(0, Math.sin(time * 0.9)) ** 6 }));
  }
  const { level } = castle;
  const seconds = flight.seconds;
  /** The yaw from one place towards another. */
  const towards = (one: Spot, other: { x: number; z: number }) => Math.atan2(one.x - other.x, one.z - other.z);
  const isFree = (at: Spot, high: number, wide: number) => !level.nearest(at.x, at.z, at.y + 0.1, at.y + high, wide);
  // The bat, on the battlements or a roof, wrapped in its wings.
  const perch = crew.includes('bat') && placeSeen(level, flight, seconds * 0.36, seconds * 0.6, (at) => at.y > 3 && isFree(at, 0.7, 0.12));
  if (perch) {
    animal('bat', perch, towards(perch, flight.at(seconds * 0.48)), (time) => ({ ...sitting('mouse', animalNamed('bat'), time), lean: 0.1, bob: 0, legs: [{ swing: 0.1, spread: 0.1, bend: 0.2 }, { swing: 0.1, spread: 0.1, bend: 0.2 }], cloak: 0.1 + 0.1 * Math.sin(time * 2) }));
    put(perch, 0, undefined, lit(0.45, 0.45, 0));
  }
  // The dachshund, digging at the foot of the wall.
  const dug = crew.includes('dachshund') && placeSeen(level, flight, seconds * 0.4, seconds * 0.72, (at) => at.y < 2 && at.y > -0.6 && isFree(at, 0.7, 0.4) && !isFree(at, 0.7, 2.2));
  if (dug) {
    const wall = level.nearest(dug.x, dug.z, dug.y + 0.1, dug.y + 0.8, 2.4);
    const facing = wall ? Math.atan2(-wall.dx, -wall.dz) : 0;
    const heap = tinted(new THREE.ConeGeometry(0.75, 0.55, 9).translate(0, 0.22, 1.05), EARTH);
    put(dug, facing, heap, lit(0.7, 0.2, -0.4));
    // Bent double, its paws going like a dog's, which it is.
    animal('dachshund', dug, facing, (time) => {
      const dig = Math.sin(time * 13);
      return {
        ...sitting('dachshund', animalNamed('dachshund'), time), lean: 1.15, head: { pitch: 0.3, yaw: 0, roll: 0 },
        legs: [{ swing: 0.5, spread: 0.2, bend: 0.8 }, { swing: 0.5, spread: 0.2, bend: 0.8 }],
        arms: [{ swing: 1.1 + 0.6 * dig, spread: 0.1, bend: 0.5 }, { swing: 1.1 - 0.6 * dig, spread: 0.1, bend: 0.5 }],
      };
    });
  }
  return {
    figures,
    advance(time) { for (const move of moves) move(time); },
    dispose() {
      for (const { object } of figures) {
        object.removeFromParent();
        object.traverse((one) => {
          if (!(one instanceof THREE.Mesh || one instanceof THREE.Sprite)) return;
          if (one instanceof THREE.Mesh) one.geometry.dispose();
          for (const material of [one.material].flat() as (THREE.Material & { map?: THREE.Texture | null })[]) {
            material.map?.dispose();
            material.dispose();
          }
        });
      }
    },
  };
}
