// The shapes of Dog's barge (docs/BARGE.md): the jars she breaks and their bits, the straw bales round the polished floor,
// the barricade over the way out and its planks, and what shows where she would go. Each is one shape with its colours in
// its corners, standing on the origin.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, tinted } from './pushThings';

const CLAY = 0xc4673a;
const PALE_CLAY = 0xe9d3ac;
const DARK_CLAY = 0x7d3a20;
const STRAW = 0xd8b25c;
const TWINE = 0x7a5a2c;
const TIMBER = 0x7b5233;
const BAR = 0x4b3524;
const IRON = 0x3d3b39;
const GOLD = 0xf3d27a;

const lathe = (points: readonly (readonly [number, number])[], colour: number, round = 14) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round), colour);

/** A big-bellied jar with a pale band, `size` across its square: plainly crockery, and plainly in the way. */
export function jarShape(size: number): THREE.BufferGeometry {
  const s = (x: number, y: number) => [x * size, y * size] as const;
  return joined([
    lathe([s(0, 0), s(0.17, 0), s(0.2, 0.05), s(0.31, 0.24)], CLAY),
    lathe([s(0.31, 0.24), s(0.345, 0.36), s(0.33, 0.46)], PALE_CLAY),
    lathe([s(0.33, 0.46), s(0.27, 0.58), s(0.17, 0.67), s(0.155, 0.73)], CLAY),
    lathe([s(0.155, 0.73), s(0.22, 0.79), s(0.2, 0.81), s(0.13, 0.76), s(0.12, 0.6)], DARK_CLAY),
    lathe([s(0.13, 0.7), s(0, 0.7)], 0x1c120c),
  ]);
}

/** A curved bit of a jar, about its own middle. */
export function shardShape(size: number): THREE.BufferGeometry {
  const own = new THREE.SphereGeometry(size * 0.3, 3, 2, 0, 0.8, 1, 0.75);
  return joined([tinted(own.clone(), CLAY), tinted(own.clone().scale(-0.96, 0.96, 0.96).rotateY(Math.PI), PALE_CLAY)]).center();
}

/** A straw bale along the edge of a square, `size` long, lying across the way out of it. */
export function baleShape(size: number): THREE.BufferGeometry {
  const [long, high, deep] = [size * 0.97, size * 0.3, size * 0.26];
  return joined([
    tinted(new THREE.BoxGeometry(long, high, deep).translate(0, high / 2, 0), STRAW),
    ...[-0.27, 0.27].map((k) => tinted(new THREE.BoxGeometry(size * 0.035, high * 1.03, deep * 1.04).translate(k * size, high / 2, 0), TWINE)),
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
