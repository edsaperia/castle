// The shapes of Dog's barge (docs/BARGE.md): the jars she breaks and their bits, the busts that stop her,
// the barricade over the way out and its planks, and what shows where she would go. Each is one shape with its colours in
// its corners, standing on the origin.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, tinted } from './pushThings';

/** Glazed blue and cream, to stand out from warm tiles. */
const GLAZE = 0x3b7296;
const PALE_GLAZE = 0xf2e8d2;
const DARK_GLAZE = 0x22455d;
const MARBLE = 0xebe6da;
const MARBLE_SHADE = 0xb9b1a2;
const LAUREL = 0xc79a3c;
const TIMBER = 0x7b5233;
const BAR = 0x4b3524;
const IRON = 0x3d3b39;
const GOLD = 0xf3d27a;

const lathe = (points: readonly (readonly [number, number])[], colour: number, round = 14) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round), colour);

/** A big-bellied jar with a pale band, `size` across its square: plainly crockery, and plainly in the way. */
export function jarShape(size: number): THREE.BufferGeometry {
  const s = (x: number, y: number) => [x * size, y * size] as const;
  return joined([
    lathe([s(0, 0), s(0.17, 0), s(0.2, 0.05), s(0.31, 0.24)], GLAZE),
    lathe([s(0.31, 0.24), s(0.345, 0.36), s(0.33, 0.46)], PALE_GLAZE),
    lathe([s(0.33, 0.46), s(0.27, 0.58), s(0.17, 0.67), s(0.155, 0.73)], GLAZE),
    lathe([s(0.155, 0.73), s(0.22, 0.79), s(0.2, 0.81), s(0.13, 0.76), s(0.12, 0.6)], DARK_GLAZE),
    lathe([s(0.13, 0.7), s(0, 0.7)], 0x1c120c),
  ]);
}

/** A curved bit of a jar, about its own middle. */
export function shardShape(size: number): THREE.BufferGeometry {
  const own = new THREE.SphereGeometry(size * 0.3, 3, 2, 0, 0.8, 1, 0.75);
  return joined([tinted(own.clone(), GLAZE), tinted(own.clone().scale(-0.96, 0.96, 0.96).rotateY(Math.PI), PALE_GLAZE)]).center();
}

/** A marble bust on a heavy plinth, on its square: the kind of thing that no dog moves. */
export function plinthShape(size: number): THREE.BufferGeometry {
  const box = (y: number, w: number, h: number, colour: number) => tinted(new THREE.BoxGeometry(w * size, h * size, w * size).translate(0, y * size, 0), colour);
  const s = (x: number, y: number) => [x * size, y * size] as const;
  return joined([
    box(0.05, 0.72, 0.1, MARBLE_SHADE), box(0.13, 0.62, 0.06, MARBLE), box(0.4, 0.52, 0.48, MARBLE), box(0.67, 0.62, 0.07, MARBLE_SHADE),
    lathe([s(0, 0.7), s(0.12, 0.7), s(0.1, 0.76), s(0.25, 0.84), s(0.27, 0.92), s(0.09, 1), s(0.09, 1.04)], MARBLE),
    tinted(new THREE.SphereGeometry(0.14 * size, 14, 10).scale(1, 1.2, 1.05).translate(0, 1.17 * size, 0), MARBLE),
    tinted(new THREE.ConeGeometry(0.035 * size, 0.09 * size, 6).rotateX(-0.4).translate(0, 1.16 * size, -0.15 * size), MARBLE_SHADE),
    tinted(new THREE.TorusGeometry(0.135 * size, 0.022 * size, 5, 16).rotateX(Math.PI / 2).translate(0, 1.24 * size, 0), LAUREL),
  ]);
}

/** A barricade across the way out, `size` wide, facing z: planks between two posts. Its bars are `barShape`. */
export function barricadeShape(size: number): THREE.BufferGeometry {
  const high = size * 1.05;
  const post = size * 0.12;
  return joined([
    ...[-1, 1].map((side) => tinted(new THREE.BoxGeometry(post, high * 1.08, post * 1.4).translate(side * (size - post) / 2, high * 0.54, 0), BAR)),
    ...[-1.5, -0.5, 0.5, 1.5].map((k) => tinted(new THREE.BoxGeometry(size * 0.185, high * (0.96 + 0.03 * Math.sin(k * 5)), size * 0.06).translate(k * size * 0.193, high * 0.49, 0), TIMBER)),
  ]);
}

/** One bar across it, about its own middle: a thick timber with an iron end each side. */
export const barShape = (size: number): THREE.BufferGeometry => joined([
  tinted(new THREE.BoxGeometry(size * 1.04, size * 0.13, size * 0.1), 0xffffff),
  ...[-1, 1].map((side) => tinted(new THREE.BoxGeometry(size * 0.09, size * 0.17, size * 0.13).translate(side * size * 0.46, 0, 0), IRON)),
]);

/** A splintered plank, about its own middle. */
export const plankShape = (size: number): THREE.BufferGeometry => tinted(new THREE.BoxGeometry(size * 0.16, size * 0.5, size * 0.05), TIMBER);

/** A chevron on the floor pointing along -z, for the way she would go. */
export function chevronShape(size: number): THREE.BufferGeometry {
  return joined([-1, 1].map((side) => tinted(new THREE.PlaneGeometry(size * 0.34, size * 0.09).rotateX(-Math.PI / 2).rotateY(side * -0.7).translate(side * size * 0.12, 0, 0), GOLD)));
}

/** A round spot for one part of her force, about its own middle. */
export const pipShape = (size: number): THREE.BufferGeometry => tinted(new THREE.SphereGeometry(size * 0.1, 10, 7), 0xffffff);

/** A flat puff of dust. */
export const puffShape = (): THREE.BufferGeometry => new THREE.CircleGeometry(metres(0.32), 12);
