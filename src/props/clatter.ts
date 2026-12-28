// The pieces of what can fall on the ways of a heist (src/clatter/kinds.ts), each with its own middle at the origin and its
// colours in its corners, so that all of one shape are drawn at once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PieceShape } from '../clatter/kinds';
import { metres } from '../scale';

const m = metres;
const [STEEL, DARK_STEEL, IRON, GILT, BLUE, WHITE, WAX, WOOD, STONE, COPPER, LEATHER, RED, BRASS] = [0x8d949e, 0x50565e, 0x3b3b3e, 0xc4923a, 0x2f5fae, 0xf0ece0, 0xf3ead0, 0x6d4a2b, 0xd9d3c4, 0xb8693a, 0x54301f, 0x9e2b2b, 0xb98a3c];

/** A geometry in one colour, kept in its corners, so that many can be joined into one draw. The puzzles use it too (#267). */
export function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}
/** Tinted parts joined into one geometry, the parts let go. */
export const joined = (parts: THREE.BufferGeometry[]) => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};
/** Turned on a lathe, from its half widths at heights over its middle, in metres. */
const lathe = (points: readonly (readonly [number, number])[], colour: number, round = 12) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(m(x), m(y))), round), colour);
const rod = (from: readonly [number, number, number], to: readonly [number, number, number], thick: number, colour: number, round = 7) => {
  const [a, b] = [from, to].map(([x, y, z]) => new THREE.Vector3(m(x), m(y), m(z)));
  const way = b.clone().sub(a);
  return tinted(new THREE.CylinderGeometry(m(thick), m(thick), way.length(), round).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()), colour);
};
const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, colour: number) => tinted(new THREE.BoxGeometry(m(wide), m(high), m(deep)).translate(m(x), m(y), m(z)), colour);
const ball = (x: number, y: number, z: number, wide: number, high: number, deep: number, colour: number) => tinted(new THREE.SphereGeometry(1, 9, 6).scale(m(wide), m(high), m(deep)).translate(m(x), m(y), m(z)), colour);
const ring = (y: number, wide: number, thick: number, colour: number) => tinted(new THREE.TorusGeometry(m(wide), m(thick), 5, 16).rotateX(Math.PI / 2).translate(0, m(y), 0), colour);

const candleAt = () => joined([lathe([[0, -0.07], [0.022, -0.07], [0.022, 0.06], [0.012, 0.07], [0, 0.07]], WAX, 8), rod([0, 0.07, 0], [0, 0.085, 0], 0.003, IRON, 4)]);

export const CLATTER_SHAPES: Readonly<Record<PieceShape, () => THREE.BufferGeometry>> = {
  // A stand of pale stone, as slim as will hold a vase.
  pedestal: () => joined([box(0, -0.43, 0, 0.36, 0.06, 0.36, STONE), lathe([[0, -0.4], [0.15, -0.4], [0.13, -0.34], [0.09, -0.3], [0.085, 0.33], [0.12, 0.38], [0.15, 0.41], [0, 0.41]], STONE, 10), box(0, 0.435, 0, 0.32, 0.05, 0.32, STONE)]),
  // White, with a blue belly and gilt lips.
  vase: () => joined([
    lathe([[0, -0.25], [0.09, -0.25], [0.075, -0.2], [0.1, -0.16]], WHITE, 14), lathe([[0.1, -0.16], [0.165, -0.04], [0.17, 0.03]], BLUE, 14), lathe([[0.17, 0.03], [0.15, 0.1], [0.075, 0.17], [0.065, 0.22], [0.1, 0.27], [0.085, 0.27], [0.05, 0.2]], WHITE, 14),
    ring(-0.16, 0.1, 0.008, GILT), ring(0.03, 0.171, 0.008, GILT), ring(0.27, 0.095, 0.009, GILT),
  ]),
  // What rolls on when the rest of it is in bits.
  'vase lid': () => joined([lathe([[0, 0.045], [0.05, 0.035], [0.075, 0.005], [0.075, -0.01], [0.04, -0.015], [0, -0.015]], WHITE, 12), ring(0, 0.075, 0.006, GILT), ball(0, 0.06, 0, 0.02, 0.022, 0.02, GILT)]),
  // A curved bit of it.
  shard: () => { const own = new THREE.SphereGeometry(m(0.17), 3, 2, 0, 0.75, 1.1, 0.7); return joined([tinted(own.clone().translate(-m(0.12), 0, -m(0.05)).rotateZ(Math.PI / 2), BLUE), tinted(own.scale(-0.95, 0.95, 0.95).translate(m(0.115), 0, -m(0.05)).rotateZ(-Math.PI / 2), WHITE)]).center(); },
  'armour base': () => joined([box(0, 0, 0, 0.56, 0.09, 0.5, WOOD)]),
  greave: () => joined([ball(0, -0.37, -0.06, 0.055, 0.05, 0.12, STEEL), lathe([[0.05, -0.36], [0.06, -0.26], [0.072, -0.1], [0.058, 0.02]], STEEL, 9), ball(0, 0.04, -0.01, 0.07, 0.065, 0.075, DARK_STEEL), lathe([[0.062, 0.06], [0.088, 0.25], [0.09, 0.36], [0, 0.36]], STEEL, 9)]),
  // Its breast, belt and skirt of plates, with a red cloth down its front.
  breastplate: () => joined([
    lathe([[0, 0.27], [0.08, 0.26], [0.19, 0.17], [0.2, 0.02], [0.15, -0.19]], STEEL, 14), lathe([[0.155, -0.19], [0.165, -0.24]], LEATHER, 14), lathe([[0.165, -0.24], [0.225, -0.45], [0.2, -0.45]], STEEL, 14),
    ring(-0.215, 0.163, 0.012, GILT), box(0, -0.12, -0.205, 0.2, 0.52, 0.012, RED), box(0, -0.12, -0.212, 0.03, 0.4, 0.008, GILT),
  ]),
  arm: () => joined([ball(0, 0.22, 0, 0.1, 0.09, 0.1, STEEL), rod([0, 0.2, 0], [0, -0.04, 0], 0.055, STEEL), ball(0, -0.06, 0, 0.062, 0.06, 0.062, DARK_STEEL), rod([0, -0.06, 0], [0, -0.28, -0.03], 0.047, STEEL), ball(0, -0.31, -0.04, 0.05, 0.055, 0.05, STEEL)]),
  // A round helm with a pointed visor, a slit, and a plume that is the last thing to lie still.
  helmet: () => joined([
    lathe([[0.1, -0.16], [0.115, -0.05], [0.12, 0.03], [0.095, 0.12], [0.04, 0.165], [0, 0.17]], STEEL, 12), tinted(new THREE.ConeGeometry(m(0.1), m(0.12), 8).rotateX(-Math.PI / 2).translate(0, -m(0.03), -m(0.15)), STEEL),
    box(0, 0.035, -0.112, 0.17, 0.018, 0.03, IRON), ring(-0.15, 0.105, 0.01, GILT), ball(0, 0.2, 0.04, 0.025, 0.05, 0.1, RED), ball(0, 0.16, 0.13, 0.025, 0.09, 0.045, RED),
  ]),
  shield: () => joined([tinted(new THREE.CylinderGeometry(m(0.24), m(0.24), m(0.03), 18), RED), ring(0, 0.24, 0.018, STEEL), ball(0, 0.02, 0, 0.07, 0.04, 0.07, GILT)]),
  // Of brass, on three feet, with two arms.
  'tall candlestick': () => joined([
    rod([0, -0.62, 0], [0, 0.72, 0], 0.026, BRASS), ...[0, 1, 2].map((k) => rod([0, -0.55, 0], [Math.cos(k * 2.094) * 0.19, -0.7, Math.sin(k * 2.094) * 0.19], 0.022, BRASS)),
    ball(0, -0.25, 0, 0.055, 0.045, 0.055, GILT), ball(0, 0.35, 0, 0.05, 0.04, 0.05, GILT), rod([-0.16, 0.62, 0], [0, 0.45, 0], 0.017, BRASS), rod([0.16, 0.62, 0], [0, 0.45, 0], 0.017, BRASS),
    ...([[0, 0.73], [0.16, 0.65], [-0.16, 0.65]] as const).map(([x, y]) => tinted(new THREE.CylinderGeometry(m(0.062), m(0.03), m(0.035), 9).translate(m(x), m(y), 0), GILT)),
  ]),
  candle: candleAt,
  flame: () => joined([lathe([[0, -0.02], [0.013, 0.005], [0.011, 0.025], [0, 0.065]], 0xffd98a, 7), lathe([[0, -0.018], [0.006, 0.004], [0, 0.03]], 0xffffff, 6)]),
  stool: () => joined([tinted(new THREE.CylinderGeometry(m(0.2), m(0.2), m(0.05), 12).translate(0, m(0.215), 0), WOOD), ...[0, 1, 2].map((k) => rod([Math.cos(k * 2.094) * 0.12, 0.2, Math.sin(k * 2.094) * 0.12], [Math.cos(k * 2.094) * 0.19, -0.24, Math.sin(k * 2.094) * 0.19], 0.02, WOOD))]),
  pot: () => joined([lathe([[0, -0.13], [0.15, -0.13], [0.17, -0.09], [0.165, 0.11], [0.18, 0.13], [0.165, 0.13], [0.15, 0.1], [0.15, -0.1]], COPPER, 14), ...[-1, 1].map((side) => tinted(new THREE.TorusGeometry(m(0.045), m(0.01), 5, 8).translate(side * m(0.19), m(0.05), 0), IRON))]),
  pan: () => joined([lathe([[0, -0.045], [0.17, -0.045], [0.2, 0.04], [0.19, 0.045], [0.16, -0.03], [0, -0.03]], IRON, 14), rod([0.19, 0.03, 0], [0.42, 0.05, 0], 0.014, IRON, 5)]),
  lid: () => joined([lathe([[0, 0.03], [0.1, 0.02], [0.18, -0.005], [0.18, -0.015], [0, -0.015]], COPPER, 14), ball(0, 0.045, 0, 0.022, 0.02, 0.022, GILT)]),
};
